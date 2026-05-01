import { Notes } from "@notes/core";
import * as fs from "fs";
import * as vscode from "vscode";
import { showDocumentResult } from "./utils/showDocumentResult";

export async function createGlobalNote(getNotes: () => Notes) {
	const notes = getNotes();
	const title = await vscode.window.showInputBox({
		prompt: "Global note title (saved to default branch)",
		placeHolder: "My global note",
	});
	if (!title) return;

	const result = notes.createGlobalNote(title, {
		insertH1Title: vscode.workspace.getConfiguration("notes").get<boolean>("newNote.insertH1Title", false),
	});
	await showDocumentResult(result);
}
