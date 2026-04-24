import * as vscode from "vscode";
import * as path from "path";
import * as fs from "fs";
import { Notes } from "@notes/core";

export async function deleteNote(getNotes: () => Notes, item?: { resourceUri?: vscode.Uri }) {
	const notes = getNotes();
	let filePath: string | undefined;

	if (item?.resourceUri?.fsPath) {
		filePath = item.resourceUri.fsPath;
	} else {
		const items = notes.getNotesNicely();

		if (items.length === 0) {
			vscode.window.showInformationMessage("No notes indexed yet.");
			return;
		}

		const picked = await vscode.window.showQuickPick(items, {
			placeHolder: "Select a note to delete",
			matchOnDescription: true,
		});
		if (!picked) return;
		filePath = picked.filePath;
	}

	const filename = path.basename(filePath);
	const confirm = await vscode.window.showWarningMessage(
		`Delete "${filename}"? This cannot be undone.`,
		{ modal: true },
		"Delete"
	);
	if (confirm !== "Delete") return;

	for (const tabGroup of vscode.window.tabGroups.all) {
		for (const tab of tabGroup.tabs) {
			const input = tab.input as { uri?: vscode.Uri } | undefined;
			if (input?.uri?.fsPath === filePath) {
				await vscode.window.tabGroups.close(tab);
			}
		}
	}

	fs.unlinkSync(filePath);
	vscode.window.showInformationMessage(`Deleted "${filename}".`);
}
