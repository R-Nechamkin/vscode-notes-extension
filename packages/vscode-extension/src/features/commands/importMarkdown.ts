import * as vscode from "vscode";
import { Notes } from "@notes/core";

export async function importMarkdown(getNotes: () => Notes, resourceUri?: vscode.Uri) {
	const notes = getNotes();
	let sourceUri: vscode.Uri | undefined = resourceUri;

	if (!sourceUri) {
		const active = vscode.window.activeTextEditor;
		if (active && active.document.languageId === "markdown") {
			sourceUri = active.document.uri;
		}
	}

	if (!sourceUri) {
		const picked = await vscode.window.showOpenDialog({
			canSelectMany: false,
			filters: { Markdown: ["md"] },
			title: "Select a Markdown file to import into Notes",
		});
		if (!picked || picked.length === 0) return;
		sourceUri = picked[0];
	}

	const sourcePath = sourceUri.fsPath;

	const onOverwrite = async (): Promise<boolean> => {
		const overwrite = await vscode.window.showWarningMessage(
			"A note with the same name already exists. Overwrite?",
			{ modal: true },
			"Overwrite"
		);
		return overwrite === "Overwrite";
	};

	const result = await notes.importNote({ sourcePath, onOverwrite });

	if (result.status === "error") {
		vscode.window.showErrorMessage(result.message);
	} else {
		const doc = await vscode.workspace.openTextDocument(result.data.fileName);
		await vscode.window.showTextDocument(doc);
		vscode.window.showInformationMessage(result.message);
	}
}
