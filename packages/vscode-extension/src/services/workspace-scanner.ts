import * as vscode from "vscode";
import * as path from "path";
import * as fs from "fs";
import { IWorkspace as IVault, NoteURI, parseMarkdown, parseCanvas } from "@notes/core";

/**
 * Scans the workspace for markdown files and builds the notes Vault model.
 * Watches for file changes to keep the model up to date.
 */
export function activateWorkspaceScanner(vault: IVault, scanRoots: string[]): vscode.Disposable {
	const disposables: vscode.Disposable[] = [];

	for (const scanRoot of scanRoots) {
		scanDirectory(scanRoot, vault);

		const mdPattern = new vscode.RelativePattern(scanRoot, "**/*.md");
		const mdWatcher = vscode.workspace.createFileSystemWatcher(mdPattern);
		mdWatcher.onDidCreate(uri => {
			loadFile(uri.fsPath, vault);
		});
		mdWatcher.onDidChange(uri => {
			loadFile(uri.fsPath, vault);
		});
		mdWatcher.onDidDelete(uri => {
			vault.delete(NoteURI.file(uri.fsPath));
		});
		disposables.push(mdWatcher);

		const canvasPattern = new vscode.RelativePattern(scanRoot, "**/*.canvas");
		const canvasWatcher = vscode.workspace.createFileSystemWatcher(canvasPattern);
		canvasWatcher.onDidCreate(uri => {
			loadFile(uri.fsPath, vault);
		});
		canvasWatcher.onDidChange(uri => {
			loadFile(uri.fsPath, vault);
		});
		canvasWatcher.onDidDelete(uri => {
			vault.delete(NoteURI.file(uri.fsPath));
		});
		disposables.push(canvasWatcher);
	}

	vault.refresh();

	return vscode.Disposable.from(...disposables);
}

function scanDirectory(dir: string, vault: IVault): void {
	if (!fs.existsSync(dir)) return;

	const entries = fs.readdirSync(dir, { withFileTypes: true });
	for (const entry of entries) {
		const fullPath = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
			scanDirectory(fullPath, vault);
		} else if (entry.name.endsWith(".md") || entry.name.endsWith(".canvas")) {
			loadFile(fullPath, vault, false);
		}
	}
}

function loadFile(filePath: string, vault: IVault, emitChange = true): void {
	try {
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
