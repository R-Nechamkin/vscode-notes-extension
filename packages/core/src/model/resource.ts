import { NoteURI } from "./uri";

export interface ResourceLink {
	type: "wikilink" | "markdown-link";
	rawText: string;
	target: string;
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
	links: ResourceLink[];
	tags: Tag[];
	sections: Section[];
	properties: Record<string, unknown>;
}

export interface Connection {
	source: NoteURI;
	target: NoteURI;
}
