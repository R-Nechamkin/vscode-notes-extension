import * as fs from "fs";
import * as path from "path";
import { findMarkdownFiles } from "../find-markdown-files";

export function scoreMatch(filePath: string, query: string): number {
	const normalizedPath = filePath.toLowerCase();
	const normalizedQuery = query.toLowerCase();
	const basename = path.basename(normalizedPath, path.extname(normalizedPath));

	if (basename === normalizedQuery) return 100;
	if (basename.includes(normalizedQuery)) return 75;
	if (normalizedPath.includes(normalizedQuery)) return 50;

	// Character overlap scoring
	let overlap = 0;
	for (const char of normalizedQuery) {
		if (basename.includes(char)) overlap++;
	}
	if (normalizedQuery.length === 0) return 0;
	const ratio = overlap / normalizedQuery.length;
	return ratio > 0.5 ? Math.floor(ratio * 40) : 0;
}

export function getBestMatch(shadowPath: string, query: string): string | undefined {
	const files = findMarkdownFiles(shadowPath);
	if (files.length === 0) return undefined;

	let bestScore = 0;
	let bestFile: string | undefined;

	for (const file of files) {
		const score = scoreMatch(file, query);
		if (score > bestScore) {
			bestScore = score;
			bestFile = file;
		}
	}

	return bestScore > 0 ? bestFile : undefined;
}
