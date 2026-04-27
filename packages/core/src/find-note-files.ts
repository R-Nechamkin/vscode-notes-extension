import * as fs from "fs";
import * as path from "path";

interface IFindNoteFilesOptions {
	notesDir: string;
	allDirs?: string[];
	allExtensions?: boolean;
}

export function findNoteFiles(dir: string, allExtensions?: boolean): string[] {
	const results: string[] = [];

	const entryIsNoteFile = (entry: fs.Dirent): boolean => {
		if (!entry.isFile()) {
			return false;
		}
		const name = entry.name;

		return allExtensions || name.endsWith(".md") || name.endsWith(".canvas");
	};

	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		if (entry.name.startsWith(".")) continue;
		const fullPath = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			results.push(...findNoteFiles(fullPath, allExtensions));
		} else if (entryIsNoteFile(entry)) {
			results.push(fullPath);
		}
	}
	return results;
}
