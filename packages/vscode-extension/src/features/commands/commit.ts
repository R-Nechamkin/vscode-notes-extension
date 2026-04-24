import * as vscode from "vscode";
import { Notes } from "@notes/core";

export async function commit(getNotes: () => Notes) {
	const notes = getNotes();
	if (!notes.isInitialized()) {
		vscode.window.showErrorMessage("Notes: Not initialized. Run Notes: Initialize first.");
		return;
	}

	const message = await vscode.window.showInputBox({
		prompt: "Commit message (optional)",
		placeHolder: "Leave blank for auto-generated message",
	});

	if (message === undefined) return;

	const committed = notes.autoCommit(message || undefined);

	if (committed) {
		vscode.window.showInformationMessage("Notes: Committed.");
	} else {
		vscode.window.showInformationMessage("Notes: Nothing to commit.");
	}
}
