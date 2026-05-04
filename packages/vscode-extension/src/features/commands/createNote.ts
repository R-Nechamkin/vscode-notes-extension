import { Notes, CreateNoteOptions } from "@notes/core";
import * as vscode from "vscode";
import { showDocumentResult } from "./utils/showDocumentResult";

interface NoteOptions extends CreateNoteOptions {
	prompt?: string;
}

export async function createNote(getNotes: () => Notes, options: NoteOptions = {}) {
	const notes = getNotes();
	const title = await vscode.window.showInputBox({
		prompt: options.prompt || "Note title",
		placeHolder: "My new note",
	});
	if (!title) return;

	const result = notes.createNote(title, {
		insertH1Title: vscode.workspace.getConfiguration("notes").get<boolean>("newNote.insertH1Title", false),
		dir: options.dir,
	});
	await showDocumentResult(result);
}
export async function createGlobalNote(getNotes: () => Notes) {
	createNote(getNotes, { prompt: "Global note title (saved to default branch)", global: true });
}
