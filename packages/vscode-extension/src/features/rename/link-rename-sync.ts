import * as vscode from "vscode";
import * as fs from "fs";
import { Notes } from "@notes/core";

/**
 * When a .md file inside the notes shadow repo is renamed via VS Code,
 * update all [[wikilinks]] in other notes that reference the old title or basename.
 */
export function activateLinkRenameSync(
	context: vscode.ExtensionContext,
	notes: Notes,
	getShadowPath: () => string
): void {
	context.subscriptions.push(
		vscode.workspace.onDidRenameFiles(async event => {
			const shadowPath = getShadowPath();

			for (const { oldUri, newUri } of event.files) {
				const oldPath = oldUri.fsPath;
				const newPath = newUri.fsPath;

				// Only handle .md renames inside the notes shadow repo
				if (!oldPath.startsWith(shadowPath) || !oldPath.endsWith(".md")) continue;

				const oldBase = basename(oldPath);
				const newBase = basename(newPath);

				if (oldBase === newBase) continue;

				const newKey = newBase.replace(/\.md$/, "");

				const results = notes.renameLinks(oldPath, newKey);

				if (results.length === 0) continue;

				const answer = await vscode.window.showInformationMessage(
					`"${oldBase}" was renamed to "${newKey}". Update ${results.length} note(s) with wikilinks pointing to the old name?`,
					"Update Links",
					"Skip"
				);

				if (answer !== "Update Links") continue;

				for (const { filePath, newContent } of results) {
					fs.writeFileSync(filePath, newContent);
				}

				vscode.window.showInformationMessage(`Updated wikilinks in ${results.length} note(s).`);
			}
		})
	);
}

function basename(filePath: string): string {
	return filePath.replace(/\\/g, "/").split("/").pop() ?? filePath;
}
