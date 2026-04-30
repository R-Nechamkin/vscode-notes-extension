import { Notes } from "@notes/core";
import * as fs from "fs";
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

	const isNew = result.message.includes("created successfully");
	if (isNew && vscode.workspace.getConfiguration("notes").get<boolean>("newNote.insertH1Title", false)) {
		const content = fs.readFileSync(result.data.filePath, "utf-8");
		fs.writeFileSync(result.data.filePath, content + `\n# ${title}\n`, "utf-8");
	}

	vscode.window.showInformationMessage(result.message);

	const doc = await vscode.workspace.openTextDocument(result.data.filePath);
	await vscode.window.showTextDocument(doc);
}
