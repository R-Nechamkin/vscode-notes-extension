import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";
import { Notes, NoteURI } from "@notes/core";

export async function moveToGlobal(
	getNotes: () => Notes,
	item?: { resourceUri?: vscode.Uri },
	allSelectedItems?: Array<{ resourceUri?: vscode.Uri }>
) {
	const notes = getNotes();
	const destRoot = notes.globalNotesPath;

	const selectedPaths =
		allSelectedItems && allSelectedItems.length > 1
			? allSelectedItems.map(i => i.resourceUri?.fsPath).filter((p): p is string => !!p)
			: item?.resourceUri?.fsPath
				? [item.resourceUri.fsPath]
				: [];

	if (selectedPaths.length === 0) return;

	fs.mkdirSync(destRoot, { recursive: true });
	const moved: string[] = [];

	for (const srcPath of selectedPaths) {
		if (srcPath.startsWith(path.normalize(destRoot) + path.sep)) continue;

		const fileName = path.basename(srcPath);
		const destPath = path.join(destRoot, fileName);

		try {
			fs.copyFileSync(srcPath, destPath);
			fs.unlinkSync(srcPath);
			notes.vault.delete(NoteURI.file(srcPath));
			notes.globalVault?.loadFile(destPath);
			moved.push(fileName);
		} catch (err) {
			vscode.window.showErrorMessage(`Notes: Failed to move "${fileName}" to global: ${err}`);
		}
	}

	if (moved.length > 0) {
		const label = moved.length === 1 ? `"${moved[0]}"` : `${moved.length} notes`;
		vscode.window.showInformationMessage(`Notes: Moved ${label} to Global Notes.`);
	}
}
