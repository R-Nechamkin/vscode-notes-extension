import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";
import { Notes } from "@notes/core";
import { showDocumentResult } from "./utils/showDocumentResult";

export async function createNoteInFolder(
	getNotes: () => Notes,
	item?: { resourceUri?: vscode.Uri; contextValue?: string }
) {
	const notes = getNotes();
	let targetDir: string;

	if (item?.resourceUri?.fsPath) {
		const fsPath = item.resourceUri.fsPath;
		targetDir = item.contextValue === "folder" ? fsPath : path.dirname(fsPath);
	} else {
		targetDir = notes.root;
	}

	const title = await vscode.window.showInputBox({
		prompt: "Note title",
		placeHolder: "My new note",
	});
	if (!title) return;

	const result = notes.createNote(title, {
		dir: targetDir,
		insertH1Title: vscode.workspace.getConfiguration("notes").get<boolean>("newNote.insertH1Title", false),
	});
	await showDocumentResult(result);
}
