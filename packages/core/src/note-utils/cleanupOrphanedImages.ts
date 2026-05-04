import * as fs from "fs";
import * as path from "path";
import { findNoteFiles } from "../find-note-files";

const IMAGE_EXTENSIONS = /\.(png|jpg|jpeg|gif|webp|svg)$/i;

export interface CleanupOrphanedImagesResult {
	deleted: string[];
	kept: string[];
}

export function cleanupOrphanedImages(notesRoot: string, options?: { dryRun?: boolean }): CleanupOrphanedImagesResult {
	const imagesDir = path.join(notesRoot, "images");

	if (!fs.existsSync(imagesDir)) {
		return { deleted: [], kept: [] };
	}

	const imageFiles = fs.readdirSync(imagesDir).filter(f => IMAGE_EXTENSIONS.test(f));

	if (imageFiles.length === 0) {
		return { deleted: [], kept: [] };
	}

	// Scan all note files for references to each image filename
	const noteFiles = findNoteFiles(notesRoot);
	const referencedImages = new Set<string>();

	for (const noteFile of noteFiles) {
		const content = fs.readFileSync(noteFile, "utf-8");
		for (const imgFile of imageFiles) {
			if (content.includes(imgFile)) {
				referencedImages.add(imgFile);
			}
		}
	}

	const deleted: string[] = [];
	const kept: string[] = [];

	for (const imgFile of imageFiles) {
		if (referencedImages.has(imgFile)) {
			kept.push(imgFile);
		} else {
			if (!options?.dryRun) {
				fs.unlinkSync(path.join(imagesDir, imgFile));
			}
			deleted.push(imgFile);
		}
	}

	return { deleted, kept };
}
