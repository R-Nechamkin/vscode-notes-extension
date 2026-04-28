import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";

export class GlobalNotesListProvider implements vscode.TreeDataProvider<vscode.TreeItem>, vscode.Disposable {
	private onDidChangeTreeDataEmitter = new vscode.EventEmitter<vscode.TreeItem | undefined>();
	readonly onDidChangeTreeData = this.onDidChangeTreeDataEmitter.event;
	private watcher: vscode.FileSystemWatcher | undefined;

	constructor(private readonly globalDir: string) {
		const pattern = new vscode.RelativePattern(vscode.Uri.file(globalDir), "**/*.{md,canvas}");
		this.watcher = vscode.workspace.createFileSystemWatcher(pattern);
		this.watcher.onDidCreate(() => this.refresh());
		this.watcher.onDidChange(() => this.refresh());
		this.watcher.onDidDelete(() => this.refresh());
	}

	refresh(): void {
		this.onDidChangeTreeDataEmitter.fire(undefined);
	}

	dispose(): void {
		this.watcher?.dispose();
		this.onDidChangeTreeDataEmitter.dispose();
	}

	getTreeItem(element: vscode.TreeItem): vscode.TreeItem {
		return element;
	}

	getChildren(element?: vscode.TreeItem): vscode.TreeItem[] {
		if (element) return [];

		if (!fs.existsSync(this.globalDir)) {
			const empty = new vscode.TreeItem("No global notes yet");
			empty.description = "(none)";
			return [empty];
		}

		const files = fs
			.readdirSync(this.globalDir)
			.filter(f => f.endsWith(".md") || f.endsWith(".canvas"))
			.sort();

		if (files.length === 0) {
			const empty = new vscode.TreeItem("No global notes yet");
			empty.description = "(none)";
			return [empty];
		}

		return files.map(f => makeGlobalNoteItem(path.join(this.globalDir, f)));
	}
}

export function makeGlobalNoteItem(filePath: string): vscode.TreeItem {
	const title = path.basename(filePath, path.extname(filePath));
	const item = new vscode.TreeItem(title, vscode.TreeItemCollapsibleState.None);
	item.iconPath = new vscode.ThemeIcon("note");
	item.contextValue = "note";
	item.resourceUri = vscode.Uri.file(filePath);
	item.description = path.basename(filePath);
	item.command = {
		command: "vscode.open",
		title: "Open Note",
		arguments: [vscode.Uri.file(filePath)],
	};
	return item;
}
