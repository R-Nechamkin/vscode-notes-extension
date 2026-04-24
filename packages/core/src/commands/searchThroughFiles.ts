import path from "path";
import * as fs from "fs";
import { fileHasTag } from "../file-utils/fileHasTag";

export function searchThroughFiles(files: string[], basePath: string, query: string, tagFilter?: string) {
	let matches: Array<{
		fileName: string;
		lineNumber: number;
		content: string;
	}> = [];

	for (const file of files) {
		let content: string;
		try {
			content = fs.readFileSync(file, "utf-8");
		} catch {
			continue;
		}

		if (tagFilter !== undefined && !fileHasTag(content, tagFilter)) {
			continue;
		}

		const rel = path.relative(basePath, file);
		const lines = content.split("\n");

		for (let i = 0; i < lines.length; i++) {
			if (lines[i].toLowerCase().includes(query)) {
				matches.push({ fileName: rel, lineNumber: i + 1, content: lines[i] });
			}
		}
	}

	return matches;
}
