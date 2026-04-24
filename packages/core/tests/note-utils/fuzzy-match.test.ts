import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { scoreMatch, getBestMatch } from "../../src/note-utils/fuzzy-match";

let tmpDir: string;

beforeEach(() => {
	tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "notes-test-"));
});

afterEach(() => {
	fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe("scoreMatch", () => {
	it("returns higher score for exact filename match", () => {
		const exact = scoreMatch("/notes/my-note.md", "my-note");
		const partial = scoreMatch("/notes/other.md", "my-note");
		expect(exact).toBeGreaterThan(partial);
	});

	it("returns 0 for completely unrelated query", () => {
		const score = scoreMatch("/notes/abc.md", "xyz-completely-different");
		expect(score).toBe(0);
	});

	it("is case-insensitive", () => {
		const upper = scoreMatch("/notes/MyNote.md", "mynote");
		const lower = scoreMatch("/notes/mynote.md", "mynote");
		expect(upper).toBeGreaterThan(0);
		expect(lower).toBeGreaterThan(0);
	});
});

describe("getBestMatch", () => {
	it("returns the path with the highest score", () => {
		fs.writeFileSync(path.join(tmpDir, "alpha.md"), "");
		fs.writeFileSync(path.join(tmpDir, "beta-match.md"), "");
		fs.writeFileSync(path.join(tmpDir, "gamma.md"), "");
		const result = getBestMatch(tmpDir, "beta-match");
		expect(result).toMatch(/beta-match\.md$/);
	});

	it("returns undefined when no notes exist", () => {
		const result = getBestMatch(tmpDir, "anything");
		expect(result).toBeUndefined();
	});
});
