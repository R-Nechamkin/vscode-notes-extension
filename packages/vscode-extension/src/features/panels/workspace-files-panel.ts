import * as path from "path";
import * as vscode from "vscode";
import { findNoteFiles } from "@notes/core";

export class WorkspaceFilesListProvider implements vscode.TreeDataProvider<WsItem>, vscode.Disposable {
	private onDidChangeTreeDataEmitter = new vscode.EventEmitter<WsItem | undefined>();
	readonly onDidChangeTreeData = this.onDidChangeTreeDataEmitter.event;
	private watcher: vscode.FileSystemWatcher | undefined;
	private cachedTree: WsItem[] | null = null;

	constructor(private readonly projectPath: string) {
		const pattern = new vscode.RelativePattern(vscode.Uri.file(projectPath), "**/*.{md,canvas}");
		this.watcher = vscode.workspace.createFileSystemWatcher(pattern);
		this.watcher.onDidCreate(() => this.refresh());
		this.watcher.onDidChange(() => this.refresh());
		this.watcher.onDidDelete(() => this.refresh());
	}

	refresh(): void {
		this.cachedTree = null;
		this.onDidChangeTreeDataEmitter.fire(undefined);
	}

	dispose(): void {
		this.watcher?.dispose();
		this.onDidChangeTreeDataEmitter.dispose();
	}

	getTreeItem(element: WsItem): vscode.TreeItem {
		return element;
	}

	getChildren(element?: WsItem): WsItem[] {
		if (element) return element.children ?? [];
		if (!this.cachedTree) {
			this.cachedTree = this.buildTree();
		}
		return this.cachedTree;
	}

	private buildTree(): WsItem[] {
		const files = findNoteFiles(this.projectPath, false);
		if (files.length === 0) {
			const empty = new WsItem("No markdown files found", "file");
			empty.description = "(none)";
			return [empty];
		}
		return buildFolderTree(this.projectPath, files);
	}
}

class WsItem extends vscode.TreeItem {
	constructor(
		label: string,
		public readonly kind: "file" | "folder",
		public readonly filePath?: string,
		public readonly children?: WsItem[]
	) {
		super(
			label,
			kind === "folder" ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.None
		);
		if (kind === "folder") {
			this.iconPath = new vscode.ThemeIcon("folder");
			this.contextValue = "folder";
		} else if (filePath) {
			this.iconPath = new vscode.ThemeIcon("note");
			this.contextValue = "note";
			this.description = path.basename(filePath);
			this.resourceUri = vscode.Uri.file(filePath);
			this.command = {
				command: "vscode.open",
				title: "Open File",
				arguments: [vscode.Uri.file(filePath)],
			};
		}
	}
}

interface DirNode {
	files: string[];
	dirs: Map<string, DirNode>;
}

function buildFolderTree(projectPath: string, files: string[]): WsItem[] {
	const root: DirNode = { files: [], dirs: new Map() };

	for (const file of files) {
		const rel = path.relative(projectPath, file);
		const parts = rel.split(path.sep);
		let node = root;
		for (let i = 0; i < parts.length - 1; i++) {
			if (!node.dirs.has(parts[i])) {
				node.dirs.set(parts[i], { files: [], dirs: new Map() });
			}
			node = node.dirs.get(parts[i])!;
		}
		node.files.push(file);
	}

	return nodeToItems(root);
}

function nodeToItems(node: DirNode): WsItem[] {
	const items: WsItem[] = [];
	for (const [name, child] of [...node.dirs.entries()].sort(([a], [b]) => a.localeCompare(b))) {
		items.push(new WsItem(name, "folder", undefined, nodeToItems(child)));
	}
	for (const file of [...node.files].sort((a, b) => path.basename(a).localeCompare(path.basename(b)))) {
		const label = path.basename(file, path.extname(file));
		items.push(new WsItem(label, "file", file));
	}
	return items;
}
