import { Notes } from "@notes/core";
import dayjs from "dayjs";
import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";

export async function createNote(getNotes: () => Notes) {
	const { root: notesRoot } = getNotes();
	const title = await vscode.window.showInputBox({
		prompt: "Note title",
		placeHolder: "My new note",
	});
	if (!title) return;

	const filename = title.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".md";
	const filePath = path.join(notesRoot, filename);

	if (fs.existsSync(filePath)) {
		vscode.window.showWarningMessage(`Note "${filename}" already exists`);
		const doc = await vscode.workspace.openTextDocument(filePath);
		await vscode.window.showTextDocument(doc);
		return;
	}

	const date = dayjs().format("YYYY-MM-DD");
	const content = `---\ntitle: ${title}\ndate: ${date}\ntags: \n---\n\n# ${title}\n\n`;

	fs.writeFileSync(filePath, content);
	const doc = await vscode.workspace.openTextDocument(filePath);
	await vscode.window.showTextDocument(doc);
}
