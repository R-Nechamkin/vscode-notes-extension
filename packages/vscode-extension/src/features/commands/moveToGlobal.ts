import * as vscode from "vscode";
import { Notes } from "@notes/core";

export async function moveToGlobal(
	getNotes: () => Notes,
	item?: { resourceUri?: vscode.Uri },
	allSelectedItems?: Array<{ resourceUri?: vscode.Uri }>
) {
	const selectedPaths =
		allSelectedItems && allSelectedItems.length > 1
			? allSelectedItems.map(i => i.resourceUri?.fsPath).filter((p): p is string => !!p)
			: item?.resourceUri?.fsPath
				? [item.resourceUri.fsPath]
				: [];

	const notes = getNotes();
	const result = notes.moveFilesToGlobal(selectedPaths);

	if (result.status === "error") {
		result.message.forEach(msg => vscode.window.showErrorMessage(`Notes: ${msg}`));
	}

	vscode.window.showInformationMessage(`Notes: ${result.message}`);
}
