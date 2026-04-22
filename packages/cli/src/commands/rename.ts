import * as fs from "fs";
import * as path from "path";
import { makeNotes, getShadowPath } from "../services/notes-factory";

export function renameCommand(args: string[]): void {
	const [oldKey, newKey] = args;
	if (!oldKey || !newKey) {
		console.error("Usage: notes rename <old-key> <new-key>");
		process.exit(1);
	}

	const shadowPath = getShadowPath();
	const oldPath = path.join(shadowPath, `${oldKey}.md`);
	const newPath = path.join(shadowPath, `${newKey}.md`);

	if (!fs.existsSync(oldPath)) {
		console.error(`Error: Note not found: ${oldPath}`);
		process.exit(1);
	}

	if (fs.existsSync(newPath)) {
		console.error(`Error: A note named "${newKey}" already exists.`);
		process.exit(1);
	}

	const notes = makeNotes();

	// Update wikilinks before renaming so title lookup still works
	const results = notes.renameLinks(oldPath, newKey);
	for (const { filePath, newContent } of results) {
		fs.writeFileSync(filePath, newContent);
	}

	fs.renameSync(oldPath, newPath);

	console.log(`Renamed: ${oldKey} → ${newKey}`);
	if (results.length > 0) {
		console.log(`Updated wikilinks in ${results.length} note(s).`);
	}
}
