import * as vscode from "vscode";
import * as path from "path";
import * as fs from "fs";
import { Notes } from "@notes/core";

export async function deleteNote(
	getNotes: () => Notes,
	item?: { resourceUri?: vscode.Uri },
	allSelectedItems?: Array<{ resourceUri?: vscode.Uri }>
) {
	const notes = getNotes();

	// Multi-select: collect all file paths from selected items
	const selectedPaths =
		allSelectedItems && allSelectedItems.length > 1
			? allSelectedItems.map(i => i.resourceUri?.fsPath).filter((p): p is string => !!p)
			: undefined;

	if (selectedPaths && selectedPaths.length > 1) {
		const confirm = await vscode.window.showWarningMessage(
			`Delete ${selectedPaths.length} notes? This cannot be undone.`,
			{ modal: true },
			"Delete"
		);
		if (confirm !== "Delete") return;

		for (const filePath of selectedPaths) {
			await closeTabsForFile(filePath);
			fs.unlinkSync(filePath);
		}
		vscode.window.showInformationMessage(`Deleted ${selectedPaths.length} notes.`);
		return;
	}

	// Single delete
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

	await closeTabsForFile(filePath);
	fs.unlinkSync(filePath);
	vscode.window.showInformationMessage(`Deleted "${filename}".`);
}

async function closeTabsForFile(filePath: string): Promise<void> {
	for (const tabGroup of vscode.window.tabGroups.all) {
		for (const tab of tabGroup.tabs) {
			const input = tab.input as { uri?: vscode.Uri } | undefined;
			if (input?.uri?.fsPath === filePath) {
				await vscode.window.tabGroups.close(tab);
			}
		}
	}
}
