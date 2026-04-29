import { NoteURI } from "./uri";
import { FolderResource, FileResource } from "./resource";
import { Connection } from "./resource";
import { IVault, ExtensionFilter } from "../interfaces/IVault";
import { listByFolder } from "./listByFolder";

type WorkspaceListener = () => void;

export class CacheVault extends IVault {
	private resources: Map<string, FileResource> = new Map();
	private listeners: Set<WorkspaceListener> = new Set();

	constructor(extensionFilter?: ExtensionFilter) {
		super(extensionFilter);
	}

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

	private notifyListeners(): void {
		for (const listener of this.listeners) {
			listener();
		}
	}
}
