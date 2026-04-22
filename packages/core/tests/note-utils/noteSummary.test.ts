import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { listNotes } from "../../src/note-utils/noteSummary";

let tmpDir: string;

beforeEach(() => {
	tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "notes-test-"));
	fs.writeFileSync(path.join(tmpDir, "note-a.md"), `---\ntitle: Note A\ntags: foo, bar\n---\nContent A`);
	fs.writeFileSync(path.join(tmpDir, "note-b.md"), `---\ntitle: Note B\ntags: baz\n---\nContent B`);
	fs.writeFileSync(path.join(tmpDir, "note-c.md"), `# Note C\nNo tags here`);
});

afterEach(() => {
	fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe("listNotes", () => {
	it("returns a summary for each note", () => {
		const summaries = listNotes(tmpDir);
		expect(summaries).toHaveLength(3);
	});

	it("includes rel, title, and tags for each note", () => {
		const summaries = listNotes(tmpDir);
		const noteA = summaries.find(s => s.title === "Note A");
		expect(noteA).toBeDefined();
		expect(noteA!.tags).toContain("foo");
		expect(noteA!.tags).toContain("bar");
		expect(noteA!.rel).toMatch(/note-a\.md$/);
	});

	it("filters by tag when tagFilter is provided", () => {
		const summaries = listNotes(tmpDir, { tagFilter: "foo" });
		expect(summaries).toHaveLength(1);
		expect(summaries[0].title).toBe("Note A");
	});

	it("returns empty array when no notes match tag filter", () => {
		const summaries = listNotes(tmpDir, { tagFilter: "nonexistent" });
		expect(summaries).toHaveLength(0);
	});
});
