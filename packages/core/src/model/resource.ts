import { NoteURI } from "./uri";

export interface ResourceLink {
	type: "wikilink" | "markdown-link";
	rawText: string;
	target: { uri?: NoteURI; title?: string };
	isEmbed: boolean;
	alias?: string;
}

export interface Tag {
	label: string;
}

export interface Section {
	label: string;
	level: number;
	range: { start: number; end: number };
}

export interface Resource {
	uri: NoteURI;
	title: string;
	type: "file" | "folder";
}

export interface FileResource extends Resource {
	type: "file";
	links: ResourceLink[];
	tags: Tag[];
	sections: Section[];
	properties: Record<string, unknown>;
}
export interface FolderResource extends Resource {
	type: "folder";
	children: TResource[];
}

export type TResource = FileResource | FolderResource;

export interface Connection {
	source: NoteURI;
	target: NoteURI;
}
