import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";
import { Notes, NoteURI } from "@notes/core";

export async function moveToBranch(
	getNotes: () => Notes,
	item?: { resourceUri?: vscode.Uri },
	allSelectedItems?: Array<{ resourceUri?: vscode.Uri }>
) {
	const notes = getNotes();
	const destRoot = notes.root;

	const selectedPaths =
		allSelectedItems && allSelectedItems.length > 1
			? allSelectedItems.map(i => i.resourceUri?.fsPath).filter((p): p is string => !!p)
			: item?.resourceUri?.fsPath
				? [item.resourceUri.fsPath]
				: [];

	if (selectedPaths.length === 0) return;

	const moved: string[] = [];

	for (const srcPath of selectedPaths) {
		if (srcPath.startsWith(path.normalize(destRoot) + path.sep)) continue;

		const fileName = path.basename(srcPath);
		const destPath = path.join(destRoot, fileName);

		try {
			fs.copyFileSync(srcPath, destPath);
			fs.unlinkSync(srcPath);
			notes.globalVault?.delete(NoteURI.file(srcPath));
			notes.vault.loadFile(destPath);
			moved.push(fileName);
		} catch (err) {
			vscode.window.showErrorMessage(`Notes: Failed to move "${fileName}" to branch notes: ${err}`);
		}
	}

	if (moved.length > 0) {
		const label = moved.length === 1 ? `"${moved[0]}"` : `${moved.length} notes`;
		vscode.window.showInformationMessage(`Notes: Moved ${label} to branch notes.`);
	}
}
