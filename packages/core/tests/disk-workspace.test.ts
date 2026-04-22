import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { DiskWorkspace } from "../src/model/disk-workspace";
import { NoteURI } from "../src/model/uri";

let tmpDir: string;

beforeEach(() => {
	tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "notes-disk-ws-"));
	fs.writeFileSync(path.join(tmpDir, "note-a.md"), `---\ntitle: Note A\ntags: foo\n---\nSee [[note-b]]`);
	fs.writeFileSync(path.join(tmpDir, "note-b.md"), `---\ntitle: Note B\ntags: bar\n---\nContent B`);
});

afterEach(() => {
	fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe("DiskWorkspace", () => {
	it("list() returns all notes as Resource objects", () => {
		const ws = new DiskWorkspace(tmpDir);
		const resources = ws.list();
		expect(resources).toHaveLength(2);
	});

	it("get() returns the resource for a given URI", () => {
		const ws = new DiskWorkspace(tmpDir);
		const uri = NoteURI.file(path.join(tmpDir, "note-a.md"));
		const resource = ws.get(uri);
		expect(resource).toBeDefined();
		expect(resource!.title).toBe("Note A");
	});

	it("find() finds a resource by title", () => {
		const ws = new DiskWorkspace(tmpDir);
		const resource = ws.find("Note B");
		expect(resource).toBeDefined();
		expect(resource!.title).toBe("Note B");
	});

	it("getPlaceholders() returns unresolved wikilink targets", () => {
		const ws = new DiskWorkspace(tmpDir);
		// note-a links to note-b (exists), should have no placeholders
		const placeholders = ws.getPlaceholders();
		expect(placeholders).not.toContain("note-b");
	});

	it("mutation methods are no-ops", () => {
		const ws = new DiskWorkspace(tmpDir);
		const resource = ws.list()[0];
		// set is a no-op
		ws.set(resource);
		// delete returns false
		expect(ws.delete(resource.uri)).toBe(false);
		// clear does nothing
		ws.clear();
		// list still returns all notes after mutations
		expect(ws.list()).toHaveLength(2);
	});

	it("subscribe() is a no-op and returns an unsubscribe function", () => {
		const ws = new DiskWorkspace(tmpDir);
		const unsub = ws.subscribe(() => {});
		expect(typeof unsub).toBe("function");
		expect(() => unsub()).not.toThrow();
	});
});
