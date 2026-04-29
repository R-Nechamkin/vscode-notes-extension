import * as fs from "fs";
import * as path from "path";
import { ExtensionFilter } from "./interfaces/IVault";

export function findNoteFiles(dir: string, filter?: ExtensionFilter): string[] {
	const results: string[] = [];

	const { allowHiddenFiles, ignorePatterns, allExtensions, extensions } = filter ?? {};

	const entryIsNoteFile = (entry: fs.Dirent): boolean => {
		if (!entry.isFile()) {
			return false;
		}
		const name = entry.name;
		if (allExtensions) return true;
		if (extensions) return extensions.some(ext => name.endsWith(ext));
		return name.endsWith(".md") || name.endsWith(".canvas");
	};

	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		if (entry.name.startsWith(".") && !allowHiddenFiles) continue;
		if (ignorePatterns?.some(pattern => entry.name.includes(pattern))) continue;

		const fullPath = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			results.push(...findNoteFiles(fullPath, filter));
		} else if (entryIsNoteFile(entry)) {
			results.push(fullPath);
		}
	}
	return results;
}

export function isHiddenFile(filePath: string): boolean {
	return filePath.split("/").some(part => part.startsWith(".") && part !== ".notes");
}
