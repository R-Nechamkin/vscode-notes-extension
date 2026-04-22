import { NoteURI } from "../model/uri";
import { Resource } from "../model/resource";
import { Connection } from "../model/resource";

export interface IWorkspace {
	// Mutations
	set(resource: Resource, emitChange?: boolean): void;
	delete(uri: NoteURI, emitChange?: boolean): boolean;
	clear(emitChange?: boolean): void;
	refresh(): void;
	// Queries
	get(uri: NoteURI): Resource | undefined;
	find(target: string): Resource | undefined;
	list(): Resource[];
	getLinks(uri: NoteURI): Connection[];
	getBacklinks(uri: NoteURI): Connection[];
	getConnections(uri: NoteURI): Connection[];
	getOrphans(): Resource[];
	getPlaceholders(): string[];
	subscribe(listener: () => void): () => void;
}
