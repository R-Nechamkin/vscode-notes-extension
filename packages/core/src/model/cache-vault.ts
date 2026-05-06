import * as fs from "fs";

import { NoteURI } from "./uri";
import { Connection, FileResource } from "./resource";
import { WritableVault, ExtensionFilter } from "../interfaces/IVault";
import { parseCanvas } from "../parser/canvas-parser";
import { parseMarkdown } from "../parser/markdown-parser";
import { findNoteFiles, isHiddenFile } from "../find-note-files";

type WorkspaceListener = () => void;

export class CacheVault extends WritableVault {
	private resources: Map<string, FileResource> = new Map();
	private listeners: Set<WorkspaceListener> = new Set();
	private backlinkIndex: Map<string, Connection[]> = new Map();

	loadFiles() {
		const start = Date.now();
		const files = findNoteFiles(this.root, this.extensionFilter);
		const foundFiles = Date.now();

		for (const file of files) {
			this.loadFile(file, false, false);
		}
		this.resolveExternalLinks();
		this.rebuildBacklinkIndex();
		const parsedFiles = Date.now();
		this.refresh();
		const end = Date.now();

		return {
			found: foundFiles - start,
			parsed: parsedFiles - foundFiles,
			refreshed: end - parsedFiles,
			total: end - start,
			numFiles: files.length,
		};
	}

	loadFile(filePath: string, checkHidden = true, emitChange = true): void {
		try {
			if (checkHidden && isHiddenFile(filePath)) {
				return;
			}
			const content = fs.readFileSync(filePath, "utf-8");
			const uri = NoteURI.file(filePath);
			if (filePath.endsWith(".canvas")) {
				const canvasDoc = JSON.parse(content);
				const resource = parseCanvas(uri, canvasDoc);
				this.set(resource, emitChange);
			} else {
				const resource = parseMarkdown(uri, content);
				this.set(resource, emitChange);
			}
		} catch {
			// Skip files that can't be read or parsed
		}
	}

	set(resource: FileResource, emitChange = true): void {
		const old = this.resources.get(resource.uri.path);
		if (old) {
			this.removeFromBacklinkIndex(old);
		}
		this.resources.set(resource.uri.path, resource);
		if (emitChange) {
			// Full rebuild so that existing resources linking TO this new resource are indexed.
			this.resolveExternalLinks();
			this.rebuildBacklinkIndex();
			this.notifyListeners();
		} else {
			// Bulk load path: fast per-item forward indexing; caller is responsible for
			// calling rebuildBacklinkIndex() once all files are loaded.
			this.addToBacklinkIndex(resource);
		}
	}

	get(uri: NoteURI): FileResource | undefined {
		return this.resources.get(uri.path);
	}

	delete(uri: NoteURI, emitChange = true): boolean {
		const resource = this.resources.get(uri.path);
		if (resource) {
			this.removeFromBacklinkIndex(resource);
			this.backlinkIndex.delete(uri.path);
		}
		const deleted = this.resources.delete(uri.path);
		if (deleted && emitChange) {
			this.notifyListeners();
		}
		return deleted;
	}

	clear(emitChange = true): void {
		this.resources.clear();
		this.backlinkIndex = new Map();
		if (emitChange) {
			this.notifyListeners();
		}
	}

	refresh(): void {
		this.notifyListeners();
	}

	subscribe(listener: WorkspaceListener): () => void {
		this.listeners.add(listener);
		return () => {
			this.listeners.delete(listener);
		};
	}

	find(target: { uri?: NoteURI; title?: string }): FileResource | undefined {
		if (target.uri) {
			const exact = this.resources.get(target.uri.path);
			if (exact) return exact;
		}

		if (target.title) {
			const title = target.title;
			// Search by title
			for (const resource of this.resources.values()) {
				if (resource.title === title) return resource;
			}

			// Search by basename (without extension)
			for (const resource of this.resources.values()) {
				const base = resource.uri.getBasename().replace(/\.[^.]+$/, "");
				if (base === title) return resource;
			}
		}

		return undefined;
	}

	list(): FileResource[] {
		return Array.from(this.resources.values());
	}

	override getBacklinks(uri: NoteURI): Connection[] {
		return this.backlinkIndex.get(uri.path) ?? [];
	}

	private addToBacklinkIndex(resource: FileResource): void {
		for (const link of resource.links) {
			const target = this.find(link.target);
			if (!target) continue;
			const key = target.uri.path;
			let list = this.backlinkIndex.get(key);
			if (!list) {
				list = [];
				this.backlinkIndex.set(key, list);
			}
			list.push({ source: resource.uri, target: target.uri });
		}
	}

	private removeFromBacklinkIndex(resource: FileResource): void {
		for (const link of resource.links) {
			const target = this.find(link.target);
			if (!target) continue;
			const key = target.uri.path;
			const list = this.backlinkIndex.get(key);
			if (!list) continue;
			const filtered = list.filter(c => !c.source.equals(resource.uri));
			if (filtered.length === 0) {
				this.backlinkIndex.delete(key);
			} else {
				this.backlinkIndex.set(key, filtered);
			}
		}
	}

	private resolveExternalLinks(): void {
		const toAdd: NoteURI[] = [];
		for (const resource of this.resources.values()) {
			for (const link of resource.links) {
				if (!link.target.uri) continue;
				if (this.resources.has(link.target.uri.path)) continue;
				toAdd.push(link.target.uri);
			}
		}
		for (const uri of toAdd) {
			if (this.resources.has(uri.path)) continue;
			const basename = uri.getBasename();
			const title = basename.replace(/\.[^.]+$/, "") || basename;
			this.resources.set(uri.path, {
				type: "file",
				uri,
				title,
				links: [],
				tags: [],
				sections: [],
				properties: {},
			});
		}
	}

	private rebuildBacklinkIndex(): void {
		this.backlinkIndex = new Map();
		for (const resource of this.resources.values()) {
			this.addToBacklinkIndex(resource);
		}
	}

	private notifyListeners(): void {
		for (const listener of this.listeners) {
			listener();
		}
	}
}
