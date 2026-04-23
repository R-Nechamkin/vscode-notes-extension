import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { Notes } from "../src/notes";
import { DiskVault } from "../src/model/disk-vault";
import { DiskWorkspace } from "../src/index";
import { CacheVault } from "../src/model/cache-vault";

let tmpDir: string;
let shadowDir: string;

function makeNotes(enableCache?: boolean): Notes {
	return new Notes({
		projectPath: tmpDir,
		shadowPath: shadowDir,
		...(enableCache !== undefined ? { enableCache } : {}),
	});
}

beforeEach(() => {
	tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "notes-proj-"));
	shadowDir = fs.mkdtempSync(path.join(os.tmpdir(), "notes-shadow-"));
});

afterEach(() => {
	fs.rmSync(tmpDir, { recursive: true, force: true });
	fs.rmSync(shadowDir, { recursive: true, force: true });
});

describe("Notes constructor", () => {
	it("cache defaults to Workspace when enableCache is omitted", () => {
		const notes = makeNotes();
		expect(notes.vault).toBeInstanceOf(DiskWorkspace);
	});

	it("cache is CacheVault when enableCache is true", () => {
		const notes = makeNotes(true);
		expect(notes.vault).toBeInstanceOf(CacheVault);
	});

	it("cache is DiskVault when enableCache is false", () => {
		const notes = makeNotes(false);
		expect(notes.vault).toBeInstanceOf(DiskVault);
	});
});

describe("Notes.createNote", () => {
	it("creates a note file in shadowPath and returns its path", () => {
		const notes = makeNotes(false);
		const filePath = notes.createNote("My Title");
		expect(fs.existsSync(filePath)).toBe(true);
		expect(filePath).toMatch(/my-title\.md$/);
	});

	it("is idempotent", () => {
		const notes = makeNotes(false);
		const first = notes.createNote("Same");
		const second = notes.createNote("Same");
		expect(first).toBe(second);
	});
});

describe("Notes.createDailyNote", () => {
	it("creates a daily note and returns its path", () => {
		const notes = makeNotes(false);
		const filePath = notes.createDailyNote();
		expect(fs.existsSync(filePath)).toBe(true);
	});

	it("is idempotent", () => {
		const notes = makeNotes(false);
		const first = notes.createDailyNote();
		const second = notes.createDailyNote();
		expect(first).toBe(second);
	});
});

describe("Notes.getDailyNotePath", () => {
	it("returns expected path without creating file", () => {
		const notes = makeNotes(false);
		const filePath = notes.getDailyNotePath();
		expect(filePath).toContain("daily");
		expect(fs.existsSync(filePath)).toBe(false);
	});
});

describe("Notes.listNotes", () => {
	it("returns summaries for all notes", () => {
		const notes = makeNotes(false);
		notes.createNote("Alpha");
		notes.createNote("Beta");
		const result = notes.listNotes();
		expect(result.status).toBe("success");
		if (result.status !== "success") return;
		expect(result.data).toHaveLength(2);
	});

	it("filters by tag", () => {
		fs.writeFileSync(path.join(shadowDir, "tagged.md"), `---\ntitle: Tagged\ntags: special\n---\n`);
		fs.writeFileSync(path.join(shadowDir, "plain.md"), `---\ntitle: Plain\ntags:\n---\n`);
		const notes = makeNotes(false);
		const result = notes.listNotes({ tagFilter: "special" });
		expect(result.status).toBe("success");
		if (result.status !== "success") return;
		expect(result.data).toHaveLength(1);
		expect(result.data[0].title).toBe("Tagged");
	});
});

describe("Notes.search", () => {
	it("returns matches across note files", () => {
		fs.writeFileSync(
			path.join(shadowDir, "searchable.md"),
			`---\ntitle: Searchable\n---\nhello world content here`
		);
		const notes = makeNotes(false);
		const results = notes.search("hello world");
		expect(results.length).toBeGreaterThan(0);
		expect(results[0].content).toContain("hello world");
	});
});

describe("Notes.getBestMatch", () => {
	it("returns the highest-scoring file path", () => {
		notes_createNoteFiles(["alpha", "beta-query", "gamma"]);
		const notes = makeNotes(false);
		const result = notes.getBestMatch("beta-query");
		expect(result).toMatch(/beta-query\.md$/);
	});

	it("returns undefined when no notes exist", () => {
		const notes = makeNotes(false);
		expect(notes.getBestMatch("anything")).toBeUndefined();
	});
});

describe("Notes.deleteNote", () => {
	it("deletes a note inside shadowPath", () => {
		const notes = makeNotes(false);
		const filePath = notes.createNote("Delete Me");
		notes.deleteNote(filePath);
		expect(fs.existsSync(filePath)).toBe(false);
	});

	it("throws when path is outside shadowPath", () => {
		const notes = makeNotes(false);
		expect(() => notes.deleteNote("/tmp/outside.md")).toThrow();
	});
});

describe("Notes.importNote", () => {
	it("moves a .md file into shadowPath", async () => {
		const sourceDir = fs.mkdtempSync(path.join(os.tmpdir(), "import-src-"));
		const sourcePath = path.join(sourceDir, "imported.md");
		fs.writeFileSync(sourcePath, "# Imported");
		const notes = makeNotes(false);
		await notes.importNote({ sourcePath });
		expect(fs.existsSync(path.join(shadowDir, "imported.md"))).toBe(true);
		fs.rmSync(sourceDir, { recursive: true, force: true });
	});
});

describe("Notes.renameLinks", () => {
	it("returns updated content for files with matching wikilinks", () => {
		fs.writeFileSync(path.join(shadowDir, "old-key.md"), "# Old Key");
		fs.writeFileSync(path.join(shadowDir, "ref.md"), "See [[old-key]]");
		const notes = makeNotes(false);
		const results = notes.renameLinks(path.join(shadowDir, "old-key.md"), "new-key");
		expect(results).toHaveLength(1);
		expect(results[0].newContent).toContain("[[new-key]]");
	});
});

// Helper
function notes_createNoteFiles(names: string[]): void {
	for (const name of names) {
		fs.writeFileSync(path.join(shadowDir, `${name}.md`), `# ${name}`);
	}
}

// --- T032: Export contract + git pass-through tests ---

describe("@notes/core export contract", () => {
	it("exports Notes", async () => {
		const mod = await import("../src/index");
		expect(mod.Notes).toBeDefined();
	});

	it("exports DiskVault", async () => {
		const mod = await import("../src/index");
		expect(mod.DiskVault).toBeDefined();
	});

	it("exports buildGraphData", async () => {
		const mod = await import("../src/index");
		expect(mod.buildGraphData).toBeDefined();
	});

	it("does NOT export ShadowRepo", async () => {
		const mod = (await import("../src/index")) as Record<string, unknown>;
		expect(mod["ShadowRepo"]).toBeUndefined();
	});

	it("does NOT export resolveConfig", async () => {
		const mod = (await import("../src/index")) as Record<string, unknown>;
		expect(mod["resolveConfig"]).toBeUndefined();
	});

	it("does NOT export getShadowRepo", async () => {
		const mod = (await import("../src/index")) as Record<string, unknown>;
		expect(mod["getShadowRepo"]).toBeUndefined();
	});
});

describe("Notes git pass-through methods", () => {
	it("isInitialized returns false when shadow dir has no .git", () => {
		const notes = makeNotes(false);
		expect(notes.isInitialized()).toBe(false);
	});

	it("getProjectBranch returns null when projectPath has no .git", () => {
		const notes = makeNotes(false);
		expect(notes.getProjectBranch()).toBeNull();
	});

	it("getShadowBranch returns null when shadow repo not initialized", () => {
		const notes = makeNotes(false);
		expect(notes.getShadowBranch()).toBeNull();
	});

	it("listBranches returns empty array when not initialized", () => {
		const notes = makeNotes(false);
		expect(notes.listBranches()).toEqual([]);
	});

	it("sync returns switched=false when not initialized", () => {
		const notes = makeNotes(false);
		const result = notes.sync();
		expect(result.switched).toBe(false);
	});

	it("autoCommit returns false when not initialized", () => {
		const notes = makeNotes(false);
		expect(notes.autoCommit()).toBe(false);
	});

	it("init creates .git in shadowPath", () => {
		const notes = makeNotes(false);
		notes.init();
		expect(fs.existsSync(path.join(shadowDir, ".git"))).toBe(true);
	});
});
