import { Notes } from "@notes/core";
import * as path from "path";
import * as vscode from "vscode";

// Open Note (quick-pick by title)
export async function openNote(getNotes: () => Notes) {
	const { root: notesRoot, vault } = getNotes();
	const resources = vault.list();
	if (resources.length === 0) {
		vscode.window.showInformationMessage("No notes indexed yet.");
		return;
	}

	const items = resources
		.slice()
		.sort((a, b) => a.title.localeCompare(b.title))
		.map(r => ({
			label: r.title,
			description: path.relative(notesRoot, r.uri.path),
			filePath: r.uri.path,
		}));

	const picked = await vscode.window.showQuickPick(items, {
		placeHolder: "Select a note to open",
		matchOnDescription: true,
	});

	if (!picked) return;

	const doc = await vscode.workspace.openTextDocument(picked.filePath);
	await vscode.window.showTextDocument(doc);
}
