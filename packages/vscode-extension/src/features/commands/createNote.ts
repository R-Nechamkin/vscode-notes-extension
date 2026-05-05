import { Notes, CreateNoteOptions } from "@notes/core";
import * as vscode from "vscode";
import { showDocumentResult } from "./utils/showDocumentResult";

const COMMON_EXTENSIONS = ["md", "txt", "canvas"];

async function promptForNoteType() {
	const picked = await vscode.window.showQuickPick(
		[...COMMON_EXTENSIONS.map(e => ({ label: e })), { label: "$(edit) Custom..." }],
		{ placeHolder: "Choose Note Type" }
	);

	if (picked) {
		if (picked.label === "$(edit) Custom...") {
			const custom = await vscode.window.showInputBox({ prompt: "Enter file extension (without dot)" });
			if (custom) {
				return custom.trim().replace(/^\./, "");
			}
		} else {
			return picked.label;
		}
	}
}

interface NoteOptions extends CreateNoteOptions {
	prompt?: string;
}

export async function createNote(getNotes: () => Notes, options: NoteOptions = {}) {
	const notes = getNotes();
	const title = await vscode.window.showInputBox({
		prompt: options.prompt || "Note title",
		placeHolder: "My new note",
	});
	if (!title) return { status: "error", data: { canceled: true }, message: "Note creation canceled" };

	const extension = options.extension ?? (await promptForNoteType());

	const result = notes.createNote(title, {
		insertH1Title: vscode.workspace.getConfiguration("notes").get<boolean>("newNote.insertH1Title", false),
		dir: options.dir,
		extension: extension || undefined,
		...options,
	});
	await showDocumentResult(result);
	return { ...result, status: "success", data: { ...result.data, canceled: false } };
}

export async function createGlobalNote(getNotes: () => Notes) {
	createNote(getNotes, { prompt: "Global note title (saved to default branch)", global: true });
}

export async function newCanvas(getNotes: () => Notes) {
	createNote(getNotes, { extension: "canvas", prompt: "Canvas title (saved to default branch)" });
}
