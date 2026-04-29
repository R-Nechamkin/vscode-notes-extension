import * as fs from "fs";
import { WritableVault } from "../interfaces/IVault";
import { NoteURI } from "./uri";
import { FileResource } from "./resource";
import { findNoteFiles } from "../find-note-files";
import { parseMarkdown } from "../parser/markdown-parser";

export class DiskVault extends WritableVault {
	// --- Mutations (no-ops) ---
	set(_resource: FileResource, _emitChange?: boolean): void {}
	loadFiles(): void {}
	loadFile(_filePath: string): void {}
	delete(_uri: NoteURI, _emitChange?: boolean): boolean {
		return false;
	}
	clear(_emitChange?: boolean): void {}
	refresh(): void {}
	subscribe(_listener: () => void): () => void {
		return () => {};
	}

	// --- Queries ---
	list(): FileResource[] {
		const files = findNoteFiles(this.root, this.extensionFilter);
		return files.map(filePath => {
			const content = fs.readFileSync(filePath, "utf-8");
			return parseMarkdown(NoteURI.file(filePath), content);
		});
	}

	get(uri: NoteURI): FileResource | undefined {
		if (!fs.existsSync(uri.path)) return undefined;
		const content = fs.readFileSync(uri.path, "utf-8");
		return parseMarkdown(uri, content);
	}

	find(target: { uri?: NoteURI; title?: string }): FileResource | undefined {
		for (const resource of this.list()) {
			if (target.uri && resource.uri.path === target.uri.path) return resource;
			if (target.title) {
				if (resource.title === target.title) return resource;
				const base = resource.uri.getBasename().replace(/\.[^.]+$/, "");
				if (base === target.title) return resource;
			}
		}
		return undefined;
	}
}
