import * as vscode from "vscode";
import * as path from "path";
import * as fs from "fs";
import { Notes } from "@notes/core";

export async function newCanvas(getNotes: () => Notes) {
	const { root: notesRoot } = getNotes();
	const name = await vscode.window.showInputBox({
		prompt: "Canvas name",
		placeHolder: "my-canvas",
	});
	if (!name) return;

	const filename = name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".canvas";
	const filePath = path.join(notesRoot, filename);

	if (fs.existsSync(filePath)) {
		const doc = await vscode.workspace.openTextDocument(filePath);
		await vscode.window.showTextDocument(doc);
		return;
	}

	const empty = JSON.stringify({ nodes: [], edges: [] }, null, 2);
	fs.writeFileSync(filePath, empty);

	const doc = await vscode.workspace.openTextDocument(filePath);
	await vscode.window.showTextDocument(doc);
}
