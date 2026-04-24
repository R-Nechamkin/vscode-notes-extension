import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { createNote } from "../../src/note-utils/createNote";

let tmpDir: string;

beforeEach(() => {
	tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "notes-test-"));
});

afterEach(() => {
	fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe("createNote", () => {
	it("creates a .md file with slugified name from title", () => {
		const filePath = createNote(tmpDir, "My New Note").data?.filePath!;
		expect(filePath).toMatch(/my-new-note\.md$/);
		expect(fs.existsSync(filePath)).toBe(true);
	});

	it("writes frontmatter with title, date, and tags fields", () => {
		const filePath = createNote(tmpDir, "Test Note").data?.filePath!;
		const content = fs.readFileSync(filePath, "utf-8");
		expect(content).toContain("title: Test Note");
		expect(content).toMatch(/date: \d{4}-\d{2}-\d{2}/);
		expect(content).toContain("tags:");
	});

	it("is idempotent — returns existing path if file already exists", () => {
		const first = createNote(tmpDir, "Same Note").data?.filePath!;
		const second = createNote(tmpDir, "Same Note").data?.filePath!;
		expect(first).toBe(second);
		// file should not be modified
		const files = fs.readdirSync(tmpDir);
		expect(files).toHaveLength(1);
	});

	it("slugifies special characters and spaces", () => {
		const filePath = createNote(tmpDir, "Hello World! 2026").data?.filePath!;
		expect(path.basename(filePath)).toBe("hello-world-2026.md");
	});

	it("places the file directly in shadowPath", () => {
		const filePath = createNote(tmpDir, "Simple").data?.filePath!;
		expect(path.dirname(filePath)).toBe(tmpDir);
	});
});
