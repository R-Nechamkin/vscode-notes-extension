import * as cp from "child_process";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { ShadowRepo } from "./shadow-repo";
import { CacheVault } from "./model/cache-vault";
import { DiskVault } from "./model/disk-vault";
import { ExtensionFilter, WritableVault } from "./interfaces/IVault";
import { IResponse } from "./interfaces/IResponse";
import { createNote } from "./note-utils/createNote";
import { getDailyNote } from "./note-utils/dailyNote";
import { deleteNote } from "./note-utils/deleteNote";
import { getBestMatch } from "./note-utils/fuzzy-match";
import { listNotes } from "./note-utils/noteSummary";
import { renameLinks } from "./note-utils/renameLinks";
import { findNoteFiles } from "./find-note-files";
import { searchThroughFiles } from "./commands/searchThroughFiles";
import { searchAllBranches } from "./commands/searchAllBranches";
import { importMarkdown } from "./commands/import-file";
import {
	NotesConfig,
	DailyNoteOptions,
	ListNotesOptions,
	NoteSummary,
	SearchOptions,
	SearchMatch,
	BranchSearchMatch,
	BranchSearchOptions,
	ImportNoteOptions,
	RenameResult,
	SyncResult,
	CreateNoteOptions,
} from "./notes-types";
import { isNotNull } from "./utils/isNotNull";
import { CombinedVault } from "./model/combined-vault";
import { createAssetLink } from "./note-utils/createAssetLink";
import { cleanupOrphanedImages, CleanupOrphanedImagesResult } from "./note-utils/cleanupOrphanedImages";
import { moveNoteFiles } from "./note-utils/moveNoteFiles";
import { NoteURI } from "./model/uri";

export interface ImportNoteResult {
	ok: boolean;
	message: string;
	fileName?: string;
}

function createVault(
	enableCache: boolean | undefined,
	diskRoot: string,
	extensionFilter: ExtensionFilter
): WritableVault {
	return enableCache || !diskRoot
		? new CacheVault(diskRoot, extensionFilter)
		: new DiskVault(diskRoot, extensionFilter);
}

export class Notes {
	/*The vaults exposes the notes kept by us */
	public readonly vault: WritableVault;
	public readonly globalVault: WritableVault | undefined;
	public readonly workspaceVault: WritableVault | undefined;
	public readonly combinedVault: CombinedVault;
	private readonly repo: ShadowRepo;

	public get root() {
		return this.config.shadowPath;
	}

	public get globalNotesPath() {
		return this.config.global?.path ?? path.join(os.homedir(), ".notes", "_global");
	}

	public get vaults() {
		return [this.vault, this.globalVault, this.workspaceVault].filter(isNotNull);
	}

	constructor(private readonly config: NotesConfig) {
		this.repo = new ShadowRepo(config);
		this.vault = createVault(config.enableCache, this.root, { allExtensions: true });

		this.globalVault =
			config.global && createVault(config.enableCache, config.global.path, { allExtensions: true });
		this.workspaceVault = config.workspace && createVault(config.enableCache, config.workspace.path, {});

		this.combinedVault = new CombinedVault(this.vaults);
	}

	isNotesFile(filePath: string): boolean {
		const rel = path.relative(this.root, filePath);
		if (!rel.startsWith("..") && !path.isAbsolute(rel)) {
			return true;
		}

		const ext = path.extname(filePath).toLowerCase();
		const isValidExt = ext === ".md" || ext === ".canvas";

		return isValidExt;
	}

	// --- Note file operations ---

	createNote(title: string, options?: CreateNoteOptions) {
		if (options?.global) {
			options.dir = this.globalNotesPath;
		}
		const result = createNote(this.root, title, options ?? {});

		if (result.status === "success") {
			this.getVaultForNote(result.data.filePath)?.loadFile(result.data.filePath);
		}
		return result;
	}

	getDailyNote(options?: DailyNoteOptions): string {
		return getDailyNote(this.root, options);
	}

	addImage(notePath: string, imageData: Buffer): string {
		const { markdown, filePath } = createAssetLink(notePath, this.root, imageData, { suffix: "png" });
		this.getVaultForNote(filePath)?.loadFile(filePath);
		return markdown;
	}

	cleanupOrphanedImages(dryRun = false): CleanupOrphanedImagesResult {
		return cleanupOrphanedImages(this.root, { dryRun });
	}

	getVaultForNote(filePath: string): WritableVault | undefined {
		return this.vaults.find(vault => {
			const rel = path.relative(path.resolve(vault.root), path.resolve(filePath));
			return !rel.startsWith("..") && !path.isAbsolute(rel);
		});
	}

	listNotes(options?: ListNotesOptions): IResponse<NoteSummary[]> {
		if (options?.branch !== undefined) {
			let output: string;
			try {
				output = cp.execFileSync("git", ["ls-tree", "-r", "--name-only", options.branch], {
					cwd: this.root,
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
		return { status: "success", message: "", data: listNotes(this.root, options) };
	}

	getNotesNicely() {
		const items = [...this.vault.list(), ...(this.globalVault?.list() ?? [])];
		const notesRoot = this.root;

		return items
			.slice()
			.sort((a, b) => a.title.localeCompare(b.title))
			.map(r => ({
				label: r.title,
				description: path.relative(notesRoot, r.uri.path),
				filePath: r.uri.path,
			}));
	}

	moveFilesToGlobal(filePaths: string[]): IResponse<string[], string[]> {
		fs.mkdirSync(this.globalNotesPath, { recursive: true });
		const destVault = this.config.global ? this.globalVault! : this.vault;

		return moveNoteFiles(filePaths, this.globalNotesPath, this.vault, destVault, "Global Notes");
	}

	moveFilesToBranch(filePaths: string[]): IResponse<string[], string[]> {
		const srcVault = this.config.global ? this.globalVault! : this.vault;
		return moveNoteFiles(filePaths, this.root, srcVault, this.vault, "branch notes");
	}

	search(query: string, options?: SearchOptions): SearchMatch[] {
		const files = findNoteFiles(this.root);
		return searchThroughFiles(files, this.root, query, options?.tagFilter);
	}

	searchAllBranches(query: string, options?: BranchSearchOptions): BranchSearchMatch[] {
		return searchAllBranches(this, query, options);
	}

	getBestMatch(query: string): string | undefined {
		return getBestMatch(this.root, query);
	}

	deleteNote(filePath: string) {
		const result = deleteNote(this.root, filePath);

		this.getVaultForNote(filePath)?.delete(NoteURI.file(filePath));

		return result;
	}

	async importNote(options: ImportNoteOptions) {
		return importMarkdown(options, this.root);
	}

	renameLinks(oldPath: string, newKey: string): RenameResult[] {
		return renameLinks(this.vault, oldPath, newKey);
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
