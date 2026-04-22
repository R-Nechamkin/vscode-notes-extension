import * as fs from "fs";
import { IWorkspace } from "../interfaces/IWorkspace";
import { NoteURI } from "./uri";
import { Resource } from "./resource";
import { Connection } from "./resource";
import { findMarkdownFiles } from "../find-markdown-files";
import { parseMarkdown } from "../parser/markdown-parser";

export class DiskWorkspace implements IWorkspace {
	constructor(private readonly notesRoot: string) {}

	// --- Mutations (no-ops) ---
	set(_resource: Resource, _emitChange?: boolean): void {}
	delete(_uri: NoteURI, _emitChange?: boolean): boolean {
		return false;
	}
	clear(_emitChange?: boolean): void {}
	refresh(): void {}
	subscribe(_listener: () => void): () => void {
		return () => {};
	}

	// --- Queries ---
	list(): Resource[] {
		const files = findMarkdownFiles(this.notesRoot);
		return files.map(filePath => {
			const content = fs.readFileSync(filePath, "utf-8");
			return parseMarkdown(NoteURI.file(filePath), content);
		});
	}

	get(uri: NoteURI): Resource | undefined {
		if (!fs.existsSync(uri.path)) return undefined;
		const content = fs.readFileSync(uri.path, "utf-8");
		return parseMarkdown(uri, content);
	}

	find(target: string): Resource | undefined {
		for (const resource of this.list()) {
			if (resource.uri.path === target) return resource;
			if (resource.title === target) return resource;
			const base = resource.uri.getBasename().replace(/\.[^.]+$/, "");
			if (base === target) return resource;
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

	getOrphans(): Resource[] {
		return this.list().filter(r => this.getBacklinks(r.uri).length === 0);
	}

	getPlaceholders(): string[] {
		const seen = new Set<string>();
		const placeholders: string[] = [];
		for (const resource of this.list()) {
			for (const link of resource.links) {
				if (link.type !== "wikilink") continue;
				if (seen.has(link.target)) continue;
				seen.add(link.target);
				if (!this.find(link.target)) placeholders.push(link.target);
			}
		}
		return placeholders;
	}
}
