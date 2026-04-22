import * as cp from "child_process";
import * as path from "path";
import { ShadowRepo } from "./shadow-repo";
import { Workspace } from "./model/workspace";
import { DiskWorkspace } from "./model/disk-workspace";
import { IWorkspace } from "./interfaces/IWorkspace";
import { IResponse } from "./interfaces/IResponse";
import { createNote } from "./note-utils/createNote";
import { createDailyNote, getDailyNotePath } from "./note-utils/dailyNote";
import { deleteNote } from "./note-utils/deleteNote";
import { getBestMatch } from "./note-utils/fuzzy-match";
import { listNotes } from "./note-utils/noteSummary";
import { renameLinks } from "./note-utils/renameLinks";
import { findMarkdownFiles } from "./find-markdown-files";
import { searchThroughFiles } from "./commands/searchThroughFiles";
import { importMarkdown } from "./commands/import-file";
import {
	NotesConfig,
	DailyNoteOptions,
	ListNotesOptions,
	NoteSummary,
	SearchOptions,
	SearchMatch,
	ImportNoteOptions,
	RenameResult,
	SyncResult,
} from "./notes-types";

export interface ImportNoteResult {
	ok: boolean;
	message: string;
	fileName?: string;
}

export class Notes {
	public readonly cache: IWorkspace;
	private readonly repo: ShadowRepo;
	private readonly shadowPath: string;

	constructor(private readonly config: NotesConfig) {
		this.repo = new ShadowRepo(config);
		this.shadowPath = config.shadowPath;
		this.cache = config.enableCache === false ? new DiskWorkspace(this.shadowPath) : new Workspace();
	}

	// --- Note file operations ---

	createNote(title: string): string {
		return createNote(this.shadowPath, title);
	}

	createDailyNote(options?: DailyNoteOptions): string {
		return createDailyNote(this.shadowPath, options);
	}

	getDailyNotePath(options?: DailyNoteOptions): string {
		return getDailyNotePath(this.shadowPath, options);
	}

	listNotes(options?: ListNotesOptions): IResponse<NoteSummary[]> {
		if (options?.branch !== undefined) {
			let output: string;
			try {
				output = cp.execFileSync("git", ["ls-tree", "-r", "--name-only", options.branch], {
					cwd: this.shadowPath,
					encoding: "utf-8",
					stdio: ["pipe", "pipe", "pipe"],
				});
			} catch {
				return { status: "error", message: `Branch "${options.branch}" not found in notes repo.` };
			}
			const summaries: NoteSummary[] = output
				.split("\n")
				.map(l => l.trim())
				.filter(l => l.endsWith(".md") && !l.startsWith("."))
				.map(rel => ({ rel, title: path.basename(rel, ".md"), tags: [] }));
			return { status: "success", message: "", data: summaries };
		}
		return { status: "success", message: "", data: listNotes(this.shadowPath, options) };
	}

	search(query: string, options?: SearchOptions): SearchMatch[] {
		const files = findMarkdownFiles(this.shadowPath);
		return searchThroughFiles(files, this.shadowPath, query, options?.tagFilter);
	}

	getBestMatch(query: string): string | undefined {
		return getBestMatch(this.shadowPath, query);
	}

	deleteNote(filePath: string): void {
		deleteNote(this.shadowPath, filePath);
	}

	async importNote(options: ImportNoteOptions): Promise<ImportNoteResult> {
		const result = await importMarkdown(options, this.shadowPath);
		return {
			ok: result.status === "success",
			message: result.message,
			fileName: result.status === "success" ? result.data.fileName : undefined,
		};
	}

	renameLinks(oldPath: string, newKey: string): RenameResult[] {
		return renameLinks(this.cache, oldPath, newKey);
	}

	// --- Git pass-throughs ---

	isInitialized(): boolean {
		return this.repo.isInitialized();
	}

	init(): void {
		this.repo.init();
	}

	autoCommit(message?: string): boolean {
		return this.repo.autoCommit(message);
	}

	sync(): SyncResult {
		return this.repo.sync();
	}

	listBranches(): string[] {
		return this.repo.listBranches();
	}

	gitPassthrough(command: string, args: string[]): number {
		return this.repo.gitPassthrough(command, args);
	}

	getProjectBranch(): string | null {
		return this.repo.getProjectBranch();
	}

	getShadowBranch(): string | null {
		return this.repo.getShadowBranch();
	}
}
