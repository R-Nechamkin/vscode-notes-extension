import * as vscode from "vscode";
import * as fs from "fs";
import { IVault, NoteURI, parseMarkdown, parseCanvas, findNoteFiles, Notes } from "@notes/core";

function shouldScanFullWorkspace() {
	const config = vscode.workspace.getConfiguration("notes");
	const panelScope = config.get<string>("panels.scope", "notes");
	return panelScope === "workspace";
}

/**
 * Scans the workspace for markdown files and builds the notes Vault model.
 * Watches for file changes to keep the model up to date.
 */
export function activateWorkspaceScanner(notes: Notes, projectPath: string): vscode.Disposable {
	const disposables: vscode.Disposable[] = [];

	const { vault } = notes;

	const files = findNoteFiles(notes.root, true);
	for (const file of files) {
		loadFile(file, vault, false);
	}

	const notesRepoPattern = new vscode.RelativePattern(notes.root, "**/*");
	const notesWatcher = vscode.workspace.createFileSystemWatcher(notesRepoPattern);
	configureWatcher(notes, notesWatcher);
	disposables.push(notesWatcher);

	if (shouldScanFullWorkspace()) {
		const files = findNoteFiles(projectPath, false);
		for (const file of files) {
			loadFile(file, vault, false);
		}

		const pattern = new vscode.RelativePattern(projectPath, "**/*.{md,canvas}");
		const watcher = vscode.workspace.createFileSystemWatcher(pattern);
		configureWatcher(notes, watcher);
		disposables.push(watcher);
	}

	notes.vault.refresh();

	return vscode.Disposable.from(...disposables);
}

function configureWatcher(notes: Notes, watcher: vscode.FileSystemWatcher) {
	const { vault } = notes;
	watcher.onDidCreate(uri => {
		loadFile(uri.fsPath, vault);
	});
	watcher.onDidChange(uri => {
		loadFile(uri.fsPath, vault);
	});
	watcher.onDidDelete(uri => {
		vault.delete(NoteURI.file(uri.fsPath));
	});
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
