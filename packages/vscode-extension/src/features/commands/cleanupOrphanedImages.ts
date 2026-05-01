import * as vscode from "vscode";
import { Notes } from "@notes/core";

export async function cleanupOrphanedImages(getNotes: () => Notes) {
	const notes = getNotes();

	// Dry run first to show the user what will be deleted
	const preview = notes.cleanupOrphanedImages(true);

	if (preview.deleted.length === 0) {
		vscode.window.showInformationMessage("Notes: No orphaned images found.");
		return;
	}

	const confirm = await vscode.window.showWarningMessage(
		`Found ${preview.deleted.length} orphaned image(s) in the images folder not referenced by any note. Delete them?`,
		{ modal: true },
		"Delete"
	);

	if (confirm !== "Delete") return;

	const result = notes.cleanupOrphanedImages(false);
	vscode.window.showInformationMessage(`Notes: Deleted ${result.deleted.length} orphaned image(s).`);
}
