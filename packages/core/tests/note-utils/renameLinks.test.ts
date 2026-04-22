import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { renameLinks } from "../../src/note-utils/renameLinks";
import { DiskWorkspace } from "../../src/model/disk-workspace";

let tmpDir: string;

beforeEach(() => {
	tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "notes-test-"));
	fs.writeFileSync(path.join(tmpDir, "old-name.md"), "# Old Name");
	fs.writeFileSync(path.join(tmpDir, "a.md"), "See [[old-name]] and [[old-name|alias]].");
	fs.writeFileSync(path.join(tmpDir, "b.md"), "No links here.");
	fs.writeFileSync(path.join(tmpDir, "c.md"), "Also [[old-name]] here.");
});

afterEach(() => {
	fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe("renameLinks", () => {
	it("returns results only for files that contain the old wikilink", () => {
		const workspace = new DiskWorkspace(tmpDir);
		const results = renameLinks(workspace, path.join(tmpDir, "old-name.md"), "new-name");
		const filePaths = results.map(r => path.basename(r.filePath));
		expect(filePaths).toContain("a.md");
		expect(filePaths).toContain("c.md");
		expect(filePaths).not.toContain("b.md");
	});

	it("replaces [[old-name]] with [[new-name]] in content", () => {
		const workspace = new DiskWorkspace(tmpDir);
		const results = renameLinks(workspace, path.join(tmpDir, "old-name.md"), "new-name");
		const a = results.find(r => r.filePath.endsWith("a.md"))!;
		expect(a.newContent).toContain("[[new-name]]");
		expect(a.newContent).not.toContain("[[old-name]]");
	});

	it("preserves alias when replacing: [[old-name|alias]] → [[new-name|alias]]", () => {
		const workspace = new DiskWorkspace(tmpDir);
		const results = renameLinks(workspace, path.join(tmpDir, "old-name.md"), "new-name");
		const a = results.find(r => r.filePath.endsWith("a.md"))!;
		expect(a.newContent).toContain("[[new-name|alias]]");
	});

	it("does NOT write changes to disk", () => {
		const workspace = new DiskWorkspace(tmpDir);
		renameLinks(workspace, path.join(tmpDir, "old-name.md"), "new-name");
		const originalContent = fs.readFileSync(path.join(tmpDir, "a.md"), "utf-8");
		expect(originalContent).toContain("[[old-name]]");
	});
});
