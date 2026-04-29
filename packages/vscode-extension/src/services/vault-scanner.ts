import * as fs from "fs";
import * as vscode from "vscode";
import { IVault, NoteURI, parseMarkdown, parseCanvas, findNoteFiles } from "@notes/core";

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

	constructor(vault: IVault, rootPath: string, glob?: string) {
		const resolvedGlob = glob ?? extensionFilterToGlob(vault.extensionFilter);
		const files = findNoteFiles(rootPath, vault.extensionFilter);
		for (const file of files) {
			loadFile(file, vault, false);
		}
		vault.refresh();

		const pattern = new vscode.RelativePattern(rootPath, resolvedGlob);
		this.watcher = vscode.workspace.createFileSystemWatcher(pattern);
		this.watcher.onDidCreate(uri => loadFile(uri.fsPath, vault));
		this.watcher.onDidChange(uri => loadFile(uri.fsPath, vault));
		this.watcher.onDidDelete(uri => vault.delete(NoteURI.file(uri.fsPath)));
	}

	dispose(): void {
		this.watcher.dispose();
	}
}

function loadFile(filePath: string, vault: IVault, emitChange = true): void {
	try {
		if (isHiddenFile(filePath)) {
			return;
		}
		const content = fs.readFileSync(filePath, "utf-8");
		const uri = NoteURI.file(filePath);
		if (filePath.endsWith(".canvas")) {
			const canvasDoc = JSON.parse(content);
			const resource = parseCanvas(uri, canvasDoc);
			vault.set(resource, emitChange);
		} else {
			const resource = parseMarkdown(uri, content);
			vault.set(resource, emitChange);
		}
	} catch {
		// Skip files that can't be read or parsed
	}
}

function isHiddenFile(filePath: string): boolean {
	return filePath.split("/").some(part => part.startsWith(".") && part !== ".notes");
}
