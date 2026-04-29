import * as fs from "fs";
import * as vscode from "vscode";
import { IVault, NoteURI, parseMarkdown, parseCanvas, findNoteFiles, WritableVault } from "@notes/core";

function extensionFilterToGlob({
	extensions,
	allExtensions,
}: {
	extensions?: readonly string[];
	allExtensions?: boolean;
}): string {
	if (allExtensions) return "**/*";
	const exts = extensions?.map(e => e.replace(/^\./, "")) ?? [];
	return exts.length === 1 ? `**/*.${exts[0]}` : `**/*.{${exts.join(",")}}`;
}

export class VaultScanner implements vscode.Disposable {
	private readonly watcher: vscode.FileSystemWatcher;

	constructor(vault: WritableVault, rootPath: string, glob?: string) {
		const resolvedGlob = glob ?? extensionFilterToGlob(vault.extensionFilter);
		vault.loadFiles();
		vault.refresh();

		const pattern = new vscode.RelativePattern(rootPath, resolvedGlob);
		this.watcher = vscode.workspace.createFileSystemWatcher(pattern);
		this.watcher.onDidCreate(uri => vault.loadFile(uri.fsPath));
		this.watcher.onDidChange(uri => vault.loadFile(uri.fsPath));
		this.watcher.onDidDelete(uri => vault.delete(NoteURI.file(uri.fsPath)));
	}

	dispose(): void {
		this.watcher.dispose();
	}
}
