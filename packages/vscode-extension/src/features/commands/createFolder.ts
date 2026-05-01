import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";
import { Notes } from "@notes/core";
import dayjs from "dayjs";
import { showDocumentResult } from "./utils/showDocumentResult";

export async function createFolder(getNotes: () => Notes, item?: { resourceUri?: vscode.Uri; contextValue?: string }) {
	const notes = getNotes();
	let parentDir: string;

	if (item?.resourceUri?.fsPath) {
		const fsPath = item.resourceUri.fsPath;
		parentDir = item.contextValue === "folder" ? fsPath : path.dirname(fsPath);
	} else {
		parentDir = notes.root;
	}

	const folderName = await vscode.window.showInputBox({
		prompt: "Folder name",
		placeHolder: "my-folder",
	});
	if (!folderName) return;

	const slug = folderName
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");
	const folderPath = path.join(parentDir, slug);
	fs.mkdirSync(folderPath, { recursive: true });

	// Prompt for a first note — empty folders won't appear in the tree
	const noteTitle = await vscode.window.showInputBox({
		prompt: `Create a note inside "${slug}" (required for folder to appear in tree)`,
		placeHolder: "First note title",
	});
	if (!noteTitle) {
		vscode.window.showInformationMessage(
			`Folder "${slug}" created. Add a note inside it to see it in the sidebar.`
		);
		return;
	}
	const result = notes.createNote(noteTitle, { dir: folderPath });
	await showDocumentResult(result);
}
