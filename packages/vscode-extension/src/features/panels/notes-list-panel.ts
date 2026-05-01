import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";
import { WritableVault, TResource, FileResource } from "@notes/core";

const NOTES_FILE_MIME = "application/vnd.notes.notes-file";

const SECONDARY_FOLDER_KIND = "secondaryFolder" as const;

interface SecondaryVaultOptions {
	vault: WritableVault;
	label: string;
}

interface NotesListPanelOptions {
	secondary?: SecondaryVaultOptions;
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

	readonly dropMimeTypes = [NOTES_FILE_MIME];
	readonly dragMimeTypes = [NOTES_FILE_MIME];

	private readonly unsubscribePrimary: () => void;
	private readonly secondary: Secondary | undefined;

	constructor(
		private readonly vault: WritableVault,
		options?: NotesListPanelOptions
	) {
		this.unsubscribePrimary = vault.subscribe(() => this.refresh());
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
		return element;
	}

	getChildren(element?: NotesItem): NotesItem[] {
		if (element) {
			if (element.kind === SECONDARY_FOLDER_KIND) {
				return vaultRoots(this.secondary!.vault);
			}
			if (element.resource?.type === "folder") {
				return element.resource.children.map(child => createNotesItem(child));
			}
			return [];
		}

		const items: NotesItem[] = vaultRoots(this.vault);

		if (this.secondary) {
			items.push(
				new NotesItem(this.secondary.label, vscode.TreeItemCollapsibleState.Collapsed, SECONDARY_FOLDER_KIND)
			);
		}

		return items;
	}

	handleDrag(source: NotesItem[], dataTransfer: vscode.DataTransfer, _token: vscode.CancellationToken): void {
		const filePaths = source
			.filter(item => item.kind === "note" && item.resource)
			.map(item => (item.resource as FileResource).uri.path);
		if (filePaths.length === 0) return;
		dataTransfer.set(NOTES_FILE_MIME, new vscode.DataTransferItem(filePaths));
	}

	async handleDrop(
		_target: NotesItem | undefined,
		dataTransfer: vscode.DataTransfer,
		_token: vscode.CancellationToken
	): Promise<void> {
		const transferItem = dataTransfer.get(NOTES_FILE_MIME);
		if (!transferItem) return;

		let filePaths: string[];
		try {
			const raw = await transferItem.asString();
			filePaths = JSON.parse(raw);
		} catch {
			return;
		}
		if (!Array.isArray(filePaths) || filePaths.length === 0) return;

		const destRoot = this.vault.root;
		fs.mkdirSync(destRoot, { recursive: true });
		const moved: string[] = [];

		for (const srcPath of filePaths) {
			// Skip if already in this vault
			if (srcPath.startsWith(path.normalize(destRoot) + path.sep) || srcPath === destRoot) continue;

			const fileName = path.basename(srcPath);
			const destPath = path.join(destRoot, fileName);

			try {
				fs.copyFileSync(srcPath, destPath);
				fs.unlinkSync(srcPath);
				moved.push(fileName);
			} catch (err) {
				vscode.window.showErrorMessage(`Notes: Failed to move "${fileName}": ${err}`);
			}
		}

		if (moved.length > 0) {
			const label = moved.length === 1 ? `"${moved[0]}"` : `${moved.length} notes`;
			vscode.window.showInformationMessage(`Notes: Moved ${label} to vault.`);
		}
	}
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
