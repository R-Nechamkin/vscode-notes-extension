import { Notes } from "@notes/core";
import * as fs from "fs";
import * as vscode from "vscode";

export async function createGlobalNote(getNotes: () => Notes) {
	const notes = getNotes();
	const title = await vscode.window.showInputBox({
		prompt: "Global note title (saved to default branch)",
		placeHolder: "My global note",
	});
	if (!title) return;

	const filePath = notes.createGlobalNote(title);

	if (vscode.workspace.getConfiguration("notes").get<boolean>("newNote.insertH1Title", false)) {
		const content = fs.readFileSync(filePath, "utf-8");
		if (content.trimEnd().endsWith("---")) {
			fs.writeFileSync(filePath, content + `\n# ${title}\n`, "utf-8");
		}
	}

	vscode.window.showInformationMessage(`Global note created: ${filePath}`);

	const doc = await vscode.workspace.openTextDocument(filePath);
	await vscode.window.showTextDocument(doc);
}
