import * as path from "path";
import * as vscode from "vscode";
import { IVault, TResource, FolderResource, FileResource } from "@notes/core";

export class NotesListProvider implements vscode.TreeDataProvider<NotesListItem>, vscode.Disposable {
	private onDidChangeTreeDataEmitter = new vscode.EventEmitter<NotesListItem | undefined>();
	readonly onDidChangeTreeData = this.onDidChangeTreeDataEmitter.event;
	private disposeWorkspaceSubscription: () => void;

	constructor(private workspace: IVault) {
		this.disposeWorkspaceSubscription = this.workspace.subscribe(() => {
			this.refresh();
		});
	}

	refresh(): void {
		this.onDidChangeTreeDataEmitter.fire(undefined);
	}

	dispose(): void {
		this.disposeWorkspaceSubscription();
		this.onDidChangeTreeDataEmitter.dispose();
	}

	getTreeItem(element: NotesListItem): vscode.TreeItem {
		return element;
	}

	getChildren(element?: NotesListItem): NotesListItem[] {
		if (element) {
			if (element.data?.type === "folder") {
				return element.data.children.map(child => createNoteItem(child));
			}
			return [];
		}

		const roots = this.workspace.listByFolder();

		if (roots.length === 0) {
			return [new NotesListItem("No notes indexed yet", vscode.TreeItemCollapsibleState.None, "empty")];
		}

		return roots.map(root => createNoteItem(root));
	}
}

class NotesListItem extends vscode.TreeItem {
	constructor(
		label: string,
		collapsibleState: vscode.TreeItemCollapsibleState,
		public readonly kind: "note" | "folder" | "empty",
		public readonly data?: TResource
	) {
		super(label, collapsibleState);

		if (kind === "empty") {
			this.description = "(none)";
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
