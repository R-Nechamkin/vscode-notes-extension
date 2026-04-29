import * as fs from "fs";
import { WritableVault } from "../interfaces/IVault";
import { NoteURI } from "../model/uri";
import { RenameResult } from "../notes-types";

export function renameLinks(workspace: WritableVault, oldPath: string, newKey: string): RenameResult[] {
	const oldKey = basename(oldPath);

	// Also try the old title from the workspace
	const oldResource = workspace.get(NoteURI.file(oldPath));
	const oldTitle = oldResource?.title;

	const targets = new Set<string>([oldKey]);
	if (oldTitle && oldTitle !== oldKey) targets.add(oldTitle);

	// Find all notes with a link pointing to any of the target keys
	const affectedResources = workspace
		.list()
		.filter(
			r => r.uri.path !== oldPath && r.links.some(link => link.target.title && targets.has(link.target.title))
		);

	const results: RenameResult[] = [];

	for (const resource of affectedResources) {
		let content = fs.readFileSync(resource.uri.path, "utf-8");
		for (const target of targets) {
			const escaped = escapeRegex(target);
			content = content.replace(
				new RegExp(`\\[\\[${escaped}(\\|[^\\]]*)?\\]\\]`, "g"),
				(_match, alias) => `[[${newKey}${alias ?? ""}]]`
			);
		}
		results.push({ filePath: resource.uri.path, newContent: content });
	}

	return results;
}

function basename(filePath: string): string {
	return filePath.replace(/\\/g, "/").split("/").pop()?.replace(/\.md$/, "") ?? filePath;
}

function escapeRegex(s: string): string {
	return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
