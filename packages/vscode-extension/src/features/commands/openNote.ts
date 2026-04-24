import { Notes } from "@notes/core";
import * as vscode from "vscode";

// Open Note (quick-pick by title)
export async function openNote(getNotes: () => Notes) {
	const notes = getNotes();

	const items = notes.getNotesNicely();

	if (items.length === 0) {
		vscode.window.showInformationMessage("No notes indexed yet.");
		return;
	}

	const picked = await vscode.window.showQuickPick(items, {
		placeHolder: "Select a note to open",
		matchOnDescription: true,
	});

	if (!picked) return;

	const doc = await vscode.workspace.openTextDocument(picked.filePath);
	await vscode.window.showTextDocument(doc);
}
