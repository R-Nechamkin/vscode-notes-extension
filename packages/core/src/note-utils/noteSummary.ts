import * as fs from "fs";
import * as path from "path";
import { findMarkdownFiles } from "../find-markdown-files";
import { parseMarkdown } from "../parser/markdown-parser";
import { NoteURI } from "../model/uri";
import { ListNotesOptions, NoteSummary } from "../notes-types";

export function listNotes(shadowPath: string, options?: ListNotesOptions): NoteSummary[] {
	const files = findMarkdownFiles(shadowPath);
	const summaries: NoteSummary[] = [];

	for (const filePath of files) {
		const content = fs.readFileSync(filePath, "utf-8");
		const uri = NoteURI.file(filePath);
		const resource = parseMarkdown(uri, content);
		const tags = resource.tags.map(t => t.label);

		if (options?.tagFilter && !tags.includes(options.tagFilter)) {
			continue;
		}

		summaries.push({
			rel: path.relative(shadowPath, filePath),
			title: resource.title,
			tags,
		});
	}

	return summaries;
}
