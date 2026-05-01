import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";
import { WritableVault, TResource, FileResource, NoteURI, IVault } from "@notes/core";

const NOTES_FILE_MIME = "application/vnd.notes.notes-file";

const SECONDARY_FOLDER_KIND = "secondaryFolder" as const;

interface SecondaryVaultOptions {
	vault: WritableVault;
	label: string;
}

interface NotesListPanelOptions {
	secondary?: SecondaryVaultOptions;
	onImport?: (srcPath: string) => void;
}

interface Secondary {
	vault: WritableVault;
	label: string;
	unsubscribe: () => void;
}

export class NotesListPanel
	implements vscode.TreeDataProvider<NotesItem>, vscode.TreeDragAndDropController<NotesItem>, vscode.Disposable
{
	private readonly onDidChangeTreeDataEmitter = new vscode.EventEmitter<NotesItem | undefined>();
	readonly onDidChangeTreeData = this.onDidChangeTreeDataEmitter.event;

	readonly dropMimeTypes = [NOTES_FILE_MIME, "text/uri-list"];
	readonly dragMimeTypes = [NOTES_FILE_MIME];

	private readonly unsubscribePrimary: () => void;
	private readonly secondary: Secondary | undefined;
	private readonly onImport: ((srcPath: string) => void) | undefined;

	constructor(
		private readonly vault: WritableVault,
		options?: NotesListPanelOptions
	) {
		this.unsubscribePrimary = vault.subscribe(() => this.refresh());
		this.onImport = options?.onImport;
		if (options?.secondary) {
			this.secondary = {
				...options.secondary,
				unsubscribe: options.secondary.vault.subscribe(() => this.refresh()),
			};
		}
	}

	refresh(): void {
		this.onDidChangeTreeDataEmitter.fire(undefined);
	}

	dispose(): void {
		this.unsubscribePrimary();
		this.secondary?.unsubscribe();
		this.onDidChangeTreeDataEmitter.dispose();
	}

	getTreeItem(element: NotesItem): vscode.TreeItem {
		console.log(
			`[NotesListPanel] getTreeItem for element: ${element.label}, kind: ${element.kind}, contextValue: ${element.contextValue}`
		);
		return element;
	}

	getChildren(element?: NotesItem): NotesItem[] {
		console.log(`[NotesListPanel] getChildren for element: ${element ? element.label : "root"}`);
		if (element) {
			if (element.kind === SECONDARY_FOLDER_KIND) {
				const children = vaultRoots(this.secondary!.vault);
				console.log(`[NotesListPanel] getChildren (secondary) returned ${children.length} items`);
				return children;
			}
			if (element.resource?.type === "folder") {
				const children = element.resource.children.map(child => createNotesItem(child));
				console.log(`[NotesListPanel] getChildren (folder) returned ${children.length} items`);
				return children;
			}
			return [];
		}

		const items: NotesItem[] = vaultRoots(this.vault);
		console.log(`[NotesListPanel] getChildren (root) returned ${items.length} primary items`);

		if (this.secondary) {
			items.push(
				new NotesItem(this.secondary.label, vscode.TreeItemCollapsibleState.Collapsed, SECONDARY_FOLDER_KIND)
			);
			console.log(`[NotesListPanel] Added secondary vault item: ${this.secondary.label}`);
		}

		return items;
	}

	handleDrag(source: NotesItem[], dataTransfer: vscode.DataTransfer, _token: vscode.CancellationToken): void {
		const filePaths = source
			.filter(item => (item.kind === "note" || item.kind === "folder") && item.resource)
			.map(item => (item.resource as TResource).uri.path);
		if (filePaths.length === 0) return;

		dataTransfer.set(NOTES_FILE_MIME, new vscode.DataTransferItem(JSON.stringify(filePaths)));
		const uris = filePaths.map(p => vscode.Uri.file(p));
		dataTransfer.set("text/uri-list", new vscode.DataTransferItem(uris.join("\r\n")));
	}

	async handleDrop(
		target: NotesItem | undefined,
		dataTransfer: vscode.DataTransfer,
		_token: vscode.CancellationToken
	): Promise<void> {
		let filePaths: string[] | undefined;

		const customItem = dataTransfer.get(NOTES_FILE_MIME);
		if (customItem) {
			const value = customItem.value;
			if (Array.isArray(value)) {
				filePaths = value;
			} else {
				try {
					const strValue = await customItem.asString();
					if (strValue.trim() !== "") {
						filePaths = JSON.parse(strValue);
					}
				} catch (e) {
					// Fallback to text/uri-list
				}
			}
		}

		if (!filePaths || filePaths.length === 0) {
			const uriListItem = dataTransfer.get("text/uri-list");
			if (uriListItem) {
				try {
					const raw = await uriListItem.asString();
					filePaths = raw
						.split(/\r?\n/)
						.filter(line => line && !line.startsWith("#"))
						.map(line => vscode.Uri.parse(line.trim()).fsPath)
						.filter(Boolean);
				} catch (e) {
					// Fallthrough
				}
			}
		}

		if (!filePaths || filePaths.length === 0) {
			const allMimes = Array.from(dataTransfer).map(([mime]) => mime);
			vscode.window.showErrorMessage(`Notes: Could not find valid drop data. Mimes: ${allMimes.join(", ")}`);
			return;
		}

		// In merged mode, determine if the drop target belongs to the secondary vault
		const isSecondaryTarget =
			this.secondary !== undefined &&
			(target?.kind === SECONDARY_FOLDER_KIND ||
				(target?.resource !== undefined &&
					target.resource.uri.path.startsWith(path.normalize(this.secondary.vault.root) + path.sep)));

		const destVault = isSecondaryTarget ? this.secondary!.vault : this.vault;

		// Determine destination directory from the drop target
		let destRoot = destVault.root;
		if (target?.kind !== SECONDARY_FOLDER_KIND && target?.resource) {
			if (target.resource.type === "folder") {
				destRoot = target.resource.uri.path;
			} else if (target.resource.type === "file") {
				destRoot = path.dirname(target.resource.uri.path);
			}
		}

		fs.mkdirSync(destRoot, { recursive: true });
		const moved: string[] = [];

		for (const srcPath of filePaths) {
			// Skip if already in destination vault
			if (srcPath.startsWith(path.normalize(destVault.root) + path.sep) || srcPath === destVault.root) continue;

			const fileName = path.basename(srcPath);
			const destPath = path.join(destRoot, fileName);

			try {
				if (fs.statSync(srcPath).isDirectory()) {
					copyFolderRecursiveSync(srcPath, destPath);
					fs.rmSync(srcPath, { recursive: true, force: true });
				} else {
					fs.copyFileSync(srcPath, destPath);
					fs.unlinkSync(srcPath);
				}
				destVault.loadFile(destPath);
				if (isSecondaryTarget) {
					// Moving from primary to secondary: remove from primary vault index
					this.vault.delete(NoteURI.file(srcPath));
				} else {
					// Moving to primary vault: remove from secondary vault index via callback
					this.onImport?.(srcPath);
				}
				moved.push(fileName);
			} catch (err) {
				vscode.window.showErrorMessage(`Notes: Failed to move "${fileName}": ${err}`);
			}
		}

		if (moved.length > 0) {
			const label = moved.length === 1 ? `"${moved[0]}"` : `${moved.length} notes`;
			const destLabel = isSecondaryTarget ? "Global Notes" : "Branch Notes";
			vscode.window.showInformationMessage(`Notes: Moved ${label} to ${destLabel}.`);
		}
	}
}

function copyFolderRecursiveSync(source: string, target: string) {
	if (!fs.existsSync(target)) {
		fs.mkdirSync(target, { recursive: true });
	}

	const files = fs.readdirSync(source);
	files.forEach(file => {
		const curSource = path.join(source, file);
		const curTarget = path.join(target, file);
		if (fs.statSync(curSource).isDirectory()) {
			copyFolderRecursiveSync(curSource, curTarget);
		} else {
			fs.copyFileSync(curSource, curTarget);
		}
	});
}

class NotesItem extends vscode.TreeItem {
	constructor(
		label: string,
		collapsibleState: vscode.TreeItemCollapsibleState,
		public readonly kind: "note" | "folder" | "empty" | typeof SECONDARY_FOLDER_KIND,
		public readonly resource?: TResource
	) {
		super(label, collapsibleState);

		this.contextValue = `notes.${kind === SECONDARY_FOLDER_KIND ? "folder" : kind}`;
		this.iconPath = new vscode.ThemeIcon(kind);

		if (kind === "empty") {
			this.description = "(none)";
			return;
		}

		if (kind === SECONDARY_FOLDER_KIND) {
			this.iconPath = new vscode.ThemeIcon("globe");
			return;
		}

		if (kind === "folder" && resource) {
			this.resourceUri = vscode.Uri.file(resource.uri.path);
			return;
		}

		if (kind === "note" && resource) {
			const file = resource as FileResource;
			this.description = path.basename(file.uri.path);
			this.resourceUri = vscode.Uri.file(file.uri.path);
			this.command = {
				command: "vscode.open",
				title: "Open Note",
				arguments: [vscode.Uri.file(file.uri.path)],
			};
		}
	}
}

function vaultRoots(vault: IVault): NotesItem[] {
	const roots = vault.listByFolder();
	return roots.length === 0 ? [makeEmptyItem("No files found")] : roots.map(r => createNotesItem(r));
}

function createNotesItem(resource: TResource): NotesItem {
	if (resource.type === "folder") {
		return new NotesItem(
			resource.title,
			resource.children.length > 0
				? vscode.TreeItemCollapsibleState.Collapsed
				: vscode.TreeItemCollapsibleState.None,
			"folder",
			resource
		);
	}
	return new NotesItem(resource.title, vscode.TreeItemCollapsibleState.None, "note", resource);
}

function makeEmptyItem(label: string): NotesItem {
	return new NotesItem(label, vscode.TreeItemCollapsibleState.None, "empty");
}
