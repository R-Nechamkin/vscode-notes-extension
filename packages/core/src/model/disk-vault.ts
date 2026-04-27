import * as fs from "fs";
import { IVault } from "../interfaces/IVault";
import { NoteURI } from "./uri";
import { FolderResource, FileResource } from "./resource";
import { Connection } from "./resource";
import { findNoteFiles } from "../find-note-files";
import { parseMarkdown } from "../parser/markdown-parser";
import { listByFolder } from "./listByFolder";

export class DiskVault implements IVault {
	constructor(private readonly notesRoot: string) {}

	// --- Mutations (no-ops) ---
	set(_resource: FileResource, _emitChange?: boolean): void {}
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
		const files = findNoteFiles(this.notesRoot, true);
		return files.map(filePath => {
			const content = fs.readFileSync(filePath, "utf-8");
			return parseMarkdown(NoteURI.file(filePath), content);
		});
	}

	listByFolder() {
		return listByFolder(this.list());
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

	getLinks(uri: NoteURI): Connection[] {
		const resource = this.get(uri);
		if (!resource) return [];
		const connections: Connection[] = [];
		for (const link of resource.links) {
			const target = this.find(link.target);
			if (target) connections.push({ source: uri, target: target.uri });
		}
		return connections;
	}

	getBacklinks(uri: NoteURI): Connection[] {
		const backlinks: Connection[] = [];
		for (const resource of this.list()) {
			for (const link of resource.links) {
				const target = this.find(link.target);
				if (target && target.uri.equals(uri)) {
					backlinks.push({ source: resource.uri, target: uri });
				}
			}
		}
		return backlinks;
	}

	getConnections(uri: NoteURI): Connection[] {
		return [...this.getLinks(uri), ...this.getBacklinks(uri)];
	}

	getOrphans(): FileResource[] {
		return this.list().filter(r => this.getBacklinks(r.uri).length === 0);
	}

	getPlaceholders(): { uri?: NoteURI; title?: string }[] {
		const seen = new Set<string>();
		const placeholders: { uri?: NoteURI; title?: string }[] = [];
		for (const resource of this.list()) {
			for (const link of resource.links) {
				const key = link.target.uri?.path || link.target.title;
				if (!key || seen.has(key)) continue;
				seen.add(key);
				if (!this.find(link.target)) placeholders.push(link.target);
			}
		}
		return placeholders;
	}
}
