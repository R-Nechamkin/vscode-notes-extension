import * as path from "path";
import * as vscode from "vscode";
import { Notes } from "@notes/core";
import { createNote } from "./createNote";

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

	createNote(getNotes, { dir: targetDir });
}
