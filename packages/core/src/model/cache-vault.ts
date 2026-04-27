import { NoteURI } from "./uri";
import { FolderResource, FileResource } from "./resource";
import { Connection } from "./resource";
import { IVault } from "../interfaces/IVault";
import { listByFolder } from "./listByFolder";

type WorkspaceListener = () => void;

export class CacheVault implements IVault {
	private resources: Map<string, FileResource> = new Map();
	private listeners: Set<WorkspaceListener> = new Set();

	set(resource: FileResource, emitChange = true): void {
		this.resources.set(resource.uri.path, resource);
		if (emitChange) {
			this.notifyListeners();
		}
	}

	get(uri: NoteURI): FileResource | undefined {
		return this.resources.get(uri.path);
	}

	delete(uri: NoteURI, emitChange = true): boolean {
		const deleted = this.resources.delete(uri.path);
		if (deleted && emitChange) {
			this.notifyListeners();
		}
		return deleted;
	}

	clear(emitChange = true): void {
		this.resources.clear();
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

	listByFolder() {
		return listByFolder(this.list());
	}

	getConnections(uri: NoteURI): Connection[] {
		return [...this.getLinks(uri), ...this.getBacklinks(uri)];
	}

	getLinks(uri: NoteURI): Connection[] {
		const resource = this.get(uri);
		if (!resource) return [];

		return resource.links
			.map(link => {
				const target = this.find(link.target);
				if (!target) return null;
				return { source: uri, target: target.uri };
			})
			.filter((c): c is Connection => c !== null);
	}

	getBacklinks(uri: NoteURI): Connection[] {
		const backlinks: Connection[] = [];
		for (const resource of this.resources.values()) {
			for (const link of resource.links) {
				const target = this.find(link.target);
				if (target && target.uri.equals(uri)) {
					backlinks.push({ source: resource.uri, target: uri });
				}
			}
		}
		return backlinks;
	}

	getOrphans(): FileResource[] {
		return this.list().filter(resource => this.getBacklinks(resource.uri).length === 0);
	}

	getPlaceholders(): { uri?: NoteURI; title?: string }[] {
		const seen = new Set<string>();
		const placeholders: { uri?: NoteURI; title?: string }[] = [];
		for (const resource of this.resources.values()) {
			for (const link of resource.links) {
				const key = link.target.uri?.path || link.target.title;
				if (!key || seen.has(key)) continue;
				seen.add(key);
				if (!this.find(link.target)) {
					placeholders.push(link.target);
				}
			}
		}
		return placeholders;
	}

	private notifyListeners(): void {
		for (const listener of this.listeners) {
			listener();
		}
	}
}
