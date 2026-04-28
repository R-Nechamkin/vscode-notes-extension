import { Notes } from "@notes/core";
import * as vscode from "vscode";

export async function createGlobalNote(getNotes: () => Notes) {
	const notes = getNotes();
	const title = await vscode.window.showInputBox({
		prompt: "Global note title (saved to default branch)",
		placeHolder: "My global note",
	});
	if (!title) return;

	const filePath = notes.createGlobalNote(title);
	vscode.window.showInformationMessage(`Global note created: ${filePath}`);

	const doc = await vscode.workspace.openTextDocument(filePath);
	await vscode.window.showTextDocument(doc);
}
