import { Notes } from "@notes/core";
import * as vscode from "vscode";

export async function createNote(getNotes: () => Notes) {
	const notes = getNotes();
	const title = await vscode.window.showInputBox({
		prompt: "Note title",
		placeHolder: "My new note",
	});
	if (!title) return;

	const result = notes.createNote(title);
	if (result.status === "error") {
		vscode.window.showErrorMessage(result.message);
		return;
	}

	vscode.window.showInformationMessage(result.message);

	const doc = await vscode.workspace.openTextDocument(result.data.filePath);
	await vscode.window.showTextDocument(doc);
}
