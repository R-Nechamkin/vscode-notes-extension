import { ShadowRepoConfig } from "./shadow-repo";

export interface VaultDirectoryConfig {
	path: string;
}

export interface NotesConfig extends ShadowRepoConfig {
	enableCache?: boolean;
	global?: VaultDirectoryConfig;
	workspace?: VaultDirectoryConfig;
}

export interface CreateNoteOptions {
	dir?: string;
	extension?: string;
	global?: boolean;
	insertH1Title?: boolean;
}
export interface DailyNoteOptions {
	directory?: string;
	filenameFormat?: string;
}

export interface ListNotesOptions {
	tagFilter?: string;
	branch?: string;
	allExtensions?: boolean;
}

export interface NoteSummary {
	rel: string;
	title: string;
	tags: string[];
}

export interface SearchOptions {
	tagFilter?: string;
}

export interface SearchMatch {
	fileName: string;
	lineNumber: number;
	content: string;
}

export interface BranchSearchMatch extends SearchMatch {
	branch: string;
	matchStart?: number;
	matchEnd?: number;
}

export interface BranchSearchOptions {
	branches?: string[];
	isRegex?: boolean;
}

export interface ImportNoteOptions {
	sourcePath: string;
	onOverwrite?: () => Promise<boolean>;
}

export interface RenameResult {
	filePath: string;
	newContent: string;
}

export interface SyncResult {
	switched: boolean;
	from: string | null;
	to: string | null;
}

export interface GraphNode {
	id: string;
	label: string;
}

export interface GraphEdge {
	source: string;
	target: string;
}
