import * as path from "path";
import * as vscode from "vscode";
import { IVault, TResource, FileResource } from "@notes/core";

const SECONDARY_FOLDER_KIND = "secondaryFolder" as const;

interface SecondaryVaultOptions {
	vault: IVault;
	label: string;
}

interface NotesListPanelOptions {
	secondary?: SecondaryVaultOptions;
}

interface Secondary {
	vault: IVault;
	label: string;
	unsubscribe: () => void;
}

export class NotesListPanel implements vscode.TreeDataProvider<NotesItem>, vscode.Disposable {
	private readonly onDidChangeTreeDataEmitter = new vscode.EventEmitter<NotesItem | undefined>();
	readonly onDidChangeTreeData = this.onDidChangeTreeDataEmitter.event;

	private readonly unsubscribePrimary: () => void;
	private readonly secondary: Secondary | undefined;

	constructor(
		private readonly vault: IVault,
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
}

class NotesItem extends vscode.TreeItem {
	constructor(
		label: string,
		collapsibleState: vscode.TreeItemCollapsibleState,
		public readonly kind: "note" | "folder" | "empty" | typeof SECONDARY_FOLDER_KIND,
		public readonly resource?: TResource
	) {
		super(label, collapsibleState);

		if (kind === "empty") {
			this.description = "(none)";
			return;
		}

		if (kind === SECONDARY_FOLDER_KIND) {
			this.contextValue = "folder";
			this.iconPath = new vscode.ThemeIcon("globe");
			return;
		}

		this.contextValue = kind;
		this.iconPath = new vscode.ThemeIcon(kind);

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
