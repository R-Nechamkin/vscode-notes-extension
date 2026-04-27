import { NoteURI } from "../model/uri";
import { FolderResource, FileResource, TResource } from "../model/resource";
import { Connection } from "../model/resource";

export interface IVault {
	// Mutations
	set(resource: FileResource, emitChange?: boolean): void;
	delete(uri: NoteURI, emitChange?: boolean): boolean;
	clear(emitChange?: boolean): void;
	refresh(): void;
	// Queries
	get(uri: NoteURI): FileResource | undefined;
	find(target: { uri?: NoteURI; title?: string }): FileResource | undefined;
	list(): FileResource[];
	listByFolder(): TResource[];
	getLinks(uri: NoteURI): Connection[];
	getBacklinks(uri: NoteURI): Connection[];
	getConnections(uri: NoteURI): Connection[];
	getOrphans(): FileResource[];
	getPlaceholders(): { uri?: NoteURI; title?: string }[];
	subscribe(listener: () => void): () => void;
}
