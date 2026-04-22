import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { deleteNote } from "../../src/note-utils/deleteNote";

let tmpDir: string;

beforeEach(() => {
	tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "notes-test-"));
});

afterEach(() => {
	fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe("deleteNote", () => {
	it("deletes a file inside shadowPath", () => {
		const filePath = path.join(tmpDir, "note.md");
		fs.writeFileSync(filePath, "# Note");
		deleteNote(tmpDir, filePath);
		expect(fs.existsSync(filePath)).toBe(false);
	});

	it("throws when file is outside shadowPath", () => {
		const outsidePath = path.join(os.tmpdir(), "outside.md");
		expect(() => deleteNote(tmpDir, outsidePath)).toThrow("outside notes directory");
	});

	it("throws when file does not exist", () => {
		const filePath = path.join(tmpDir, "nonexistent.md");
		expect(() => deleteNote(tmpDir, filePath)).toThrow();
	});
});
