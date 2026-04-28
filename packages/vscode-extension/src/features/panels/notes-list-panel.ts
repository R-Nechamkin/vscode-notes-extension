import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";
import { IVault, TResource, FolderResource, FileResource } from "@notes/core";
import { makeGlobalNoteItem } from "./global-notes-panel";

export class NotesListProvider implements vscode.TreeDataProvider<NotesListItem>, vscode.Disposable {
	private onDidChangeTreeDataEmitter = new vscode.EventEmitter<NotesListItem | undefined>();
	readonly onDidChangeTreeData = this.onDidChangeTreeDataEmitter.event;
	private disposeWorkspaceSubscription: () => void;
	private globalWatcher: vscode.FileSystemWatcher | undefined;

	constructor(
		private workspace: IVault,
		private readonly globalDir?: string
	) {
		this.disposeWorkspaceSubscription = this.workspace.subscribe(() => {
			this.refresh();
		});
		if (globalDir) {
			const pattern = new vscode.RelativePattern(vscode.Uri.file(globalDir), "**/*.{md,canvas}");
			this.globalWatcher = vscode.workspace.createFileSystemWatcher(pattern);
			this.globalWatcher.onDidCreate(() => this.refresh());
			this.globalWatcher.onDidChange(() => this.refresh());
			this.globalWatcher.onDidDelete(() => this.refresh());
		}
	}

	refresh(): void {
		this.onDidChangeTreeDataEmitter.fire(undefined);
	}

	dispose(): void {
		this.disposeWorkspaceSubscription();
		this.onDidChangeTreeDataEmitter.dispose();
		this.globalWatcher?.dispose();
	}

	getTreeItem(element: NotesListItem): vscode.TreeItem {
		return element;
	}

	getChildren(element?: NotesListItem): NotesListItem[] {
		if (element) {
			if (element.kind === "globalFolder") {
				return getGlobalNoteItems(this.globalDir!);
			}
			if (element.data?.type === "folder") {
				return element.data.children.map(child => createNoteItem(child));
			}
			return [];
		}

		const roots = this.workspace.listByFolder();
		const items: NotesListItem[] =
			roots.length === 0
				? [new NotesListItem("No notes indexed yet", vscode.TreeItemCollapsibleState.None, "empty")]
				: roots.map(root => createNoteItem(root));

		if (this.globalDir) {
			items.push(new NotesListItem("Global Notes", vscode.TreeItemCollapsibleState.Collapsed, "globalFolder"));
		}

		return items;
	}
}

class NotesListItem extends vscode.TreeItem {
	constructor(
		label: string,
		collapsibleState: vscode.TreeItemCollapsibleState,
		public readonly kind: "note" | "folder" | "empty" | "globalFolder",
		public readonly data?: TResource
	) {
		super(label, collapsibleState);

		if (kind === "empty") {
			this.description = "(none)";
			return;
		}

		if (kind === "globalFolder") {
			this.contextValue = "folder";
			this.iconPath = new vscode.ThemeIcon("globe");
			return;
		}

		this.contextValue = kind;
		this.iconPath = new vscode.ThemeIcon(kind);

		if (kind === "folder" && data) {
			this.resourceUri = vscode.Uri.file(data.uri.path);
			return;
		}

		if (kind === "note" && data) {
			const resource = data as FileResource;
			this.description = path.basename(resource.uri.path);
			this.resourceUri = vscode.Uri.file(resource.uri.path);
			this.command = {
				command: "vscode.open",
				title: "Open Note",
				arguments: [vscode.Uri.file(resource.uri.path)],
			};
		}
	}
}

function createNoteItem(resource: TResource): NotesListItem {
	if (resource.type === "folder") {
		const hasChildren = resource.children.length > 0;
		return new NotesListItem(
			resource.title,
			hasChildren ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.None,
			"folder",
			resource
		);
	} else {
		return new NotesListItem(resource.title, vscode.TreeItemCollapsibleState.None, "note", resource);
	}
}

function getGlobalNoteItems(globalDir: string): NotesListItem[] {
	if (!fs.existsSync(globalDir)) {
		return [new NotesListItem("No global notes yet", vscode.TreeItemCollapsibleState.None, "empty")];
	}
	const files = fs
		.readdirSync(globalDir)
		.filter(f => f.endsWith(".md") || f.endsWith(".canvas"))
		.sort();
	if (files.length === 0) {
		return [new NotesListItem("No global notes yet", vscode.TreeItemCollapsibleState.None, "empty")];
	}
	// Wrap vscode.TreeItem instances as NotesListItem by casting — safe since getTreeItem returns as-is
	return files.map(f => makeGlobalNoteItem(path.join(globalDir, f)) as unknown as NotesListItem);
}
