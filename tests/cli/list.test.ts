import * as os from "os";
import * as fs from "fs";
import * as path from "path";
import { describe, it, expect, beforeEach, afterEach } from "@jest/globals";
import { parseMarkdown, NoteURI, Notes } from "../../packages/core/src/index";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

let tmpDir: string;
let shadowDir: string;

beforeEach(() => {
	tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "notes-list-project-"));
	shadowDir = fs.mkdtempSync(path.join(os.tmpdir(), "notes-list-test-"));
});

afterEach(() => {
	fs.rmSync(tmpDir, { recursive: true, force: true });
	fs.rmSync(shadowDir, { recursive: true, force: true });
});

function writeNote(name: string, content: string): string {
	const filePath = path.join(shadowDir, name);
	fs.writeFileSync(filePath, content);
	return filePath;
}

// ---------------------------------------------------------------------------
// parseMarkdown — title extraction (equivalent to old extractTitle)
// ---------------------------------------------------------------------------

describe("parseMarkdown title extraction", () => {
	it("reads title from frontmatter", () => {
		const f = writeNote("a.md", "---\ntitle: My Note\ndate: 2026-01-01\n---\n\n# Other Heading\n");
		const resource = parseMarkdown(NoteURI.file(f), fs.readFileSync(f, "utf-8"));
		expect(resource.title).toBe("My Note");
	});

	it("falls back to first # heading when no frontmatter title", () => {
		const f = writeNote("b.md", "# Hello World\n\nSome content.");
		const resource = parseMarkdown(NoteURI.file(f), fs.readFileSync(f, "utf-8"));
		expect(resource.title).toBe("Hello World");
	});

	it("reads # heading when frontmatter has no title field", () => {
		const f = writeNote("c.md", "---\ndate: 2026-01-01\n---\n\n# Heading Title\n");
		const resource = parseMarkdown(NoteURI.file(f), fs.readFileSync(f, "utf-8"));
		expect(resource.title).toBe("Heading Title");
	});

	it("falls back to basename when neither frontmatter title nor # heading exists", () => {
		const f = writeNote("d.md", "Just some plain text.\n");
		const resource = parseMarkdown(NoteURI.file(f), fs.readFileSync(f, "utf-8"));
		expect(resource.title).toBe("d");
	});
});

// ---------------------------------------------------------------------------
// parseMarkdown — tag extraction (equivalent to old extractTags)
// ---------------------------------------------------------------------------

describe("parseMarkdown tag extraction", () => {
	it("parses comma-separated tags from frontmatter", () => {
		const f = writeNote("a.md", "---\ntitle: T\ntags: alpha, beta, gamma\n---\n");
		const resource = parseMarkdown(NoteURI.file(f), fs.readFileSync(f, "utf-8"));
		expect(resource.tags.map(t => t.label)).toEqual(["alpha", "beta", "gamma"]);
	});

	it("returns empty tags when tags field is absent", () => {
		const f = writeNote("c.md", "---\ntitle: T\ndate: 2026-01-01\n---\n");
		const resource = parseMarkdown(NoteURI.file(f), fs.readFileSync(f, "utf-8"));
		expect(resource.tags).toEqual([]);
	});

	it("returns empty tags when tags field is blank", () => {
		const f = writeNote("d.md", "---\ntitle: T\ntags: \n---\n");
		const resource = parseMarkdown(NoteURI.file(f), fs.readFileSync(f, "utf-8"));
		expect(resource.tags).toEqual([]);
	});

	it("returns empty tags when there is no frontmatter", () => {
		const f = writeNote("e.md", "# Just a heading\n");
		const resource = parseMarkdown(NoteURI.file(f), fs.readFileSync(f, "utf-8"));
		expect(resource.tags).toEqual([]);
	});
});

// ---------------------------------------------------------------------------
// Notes.listNotes (equivalent to old getNoteSummaries)
// ---------------------------------------------------------------------------

describe("Notes.listNotes", () => {
	function makeNotes(): Notes {
		return new Notes({ projectPath: tmpDir, shadowPath: shadowDir, enableCache: false });
	}

	it("returns rel and title for each file", () => {
		writeNote("a.md", "---\ntitle: Note A\n---\n");
		writeNote("b.md", "# Note B\n");
		const result = makeNotes().listNotes();
		expect(result.status).toBe("success");
		if (result.status !== "success") return;
		const byRel = Object.fromEntries(result.data.map(r => [r.rel, r.title]));
		expect(byRel["a.md"]).toBe("Note A");
		expect(byRel["b.md"]).toBe("Note B");
	});

	it("falls back to filename if no title or heading", () => {
		writeNote("c.md", "No title or heading");
		const result = makeNotes().listNotes();
		expect(result.status).toBe("success");
		if (result.status !== "success") return;
		expect(result.data[0].title).toBe("c");
	});

	it("filters by tag if tagFilter is provided", () => {
		writeNote("a.md", "---\ntitle: T\ntags: foo, bar\n---\n");
		writeNote("b.md", "---\ntitle: T\ntags: baz\n---\n");
		const result = makeNotes().listNotes({ tagFilter: "foo" });
		expect(result.status).toBe("success");
		if (result.status !== "success") return;
		expect(result.data).toHaveLength(1);
		expect(result.data[0].rel).toBe("a.md");
	});

	it("returns empty array if no files match tag", () => {
		writeNote("a.md", "---\ntitle: T\ntags: bar\n---\n");
		const result = makeNotes().listNotes({ tagFilter: "foo" });
		expect(result.status).toBe("success");
		if (result.status !== "success") return;
		expect(result.data).toEqual([]);
	});
});
