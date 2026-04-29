import { NoteURI } from "../model/uri";
import { FileResource, TResource } from "../model/resource";
import { Connection } from "../model/resource";
import { listByFolder } from "../model/listByFolder";

export interface ExtensionFilter {
	extensions?: readonly string[];
	allExtensions?: boolean;
	allowHiddenFiles?: boolean;
	ignorePatterns?: string[];
}

const DEFAULT_EXTENSION_FILTER: ExtensionFilter = {
	allExtensions: false,
	extensions: [".md", ".canvas", ".log"],
	allowHiddenFiles: false,
	ignorePatterns: ["node_modules"],
};

export abstract class IVault {
	readonly extensionFilter: ExtensionFilter;

	constructor(extensionFilter: ExtensionFilter = {}) {
		this.extensionFilter = { ...DEFAULT_EXTENSION_FILTER, ...extensionFilter };
	}

	abstract get(uri: NoteURI): FileResource | undefined;
	abstract find(target: { uri?: NoteURI; title?: string }): FileResource | undefined;
	abstract list(): FileResource[];

	listByFolder() {
		return listByFolder(this.list());
	}
	getLinks(uri: NoteURI): Connection[] {
		const resource = this.get(uri);
		if (!resource) return [];

		return resource?.links
			.map(link => {
				const target = this.find(link.target);
				return target ? { source: uri, target: target.uri } : null;
			})
			.filter((c): c is Connection => c !== null);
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

	abstract subscribe(listener: () => void): () => void;
}

export abstract class WritableVault extends IVault {
	constructor(
		public readonly root: string,
		extensionFilter: ExtensionFilter = {}
	) {
		super(extensionFilter);
	}

	// Mutations
	abstract set(resource: FileResource, emitChange?: boolean): void;
	abstract delete(uri: NoteURI, emitChange?: boolean): boolean;
	abstract clear(emitChange?: boolean): void;
	abstract loadFiles(): timing;
	abstract loadFile(filePath: string, checkHidden?: boolean, emitChange?: boolean): void;
	abstract refresh(): void;
}

type timing = Record<string, number> | void;
