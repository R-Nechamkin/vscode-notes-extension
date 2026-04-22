import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import dayjs from "dayjs";
import { getDailyNotePath, createDailyNote } from "../../src/note-utils/dailyNote";

let tmpDir: string;

beforeEach(() => {
	tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "notes-test-"));
});

afterEach(() => {
	fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe("getDailyNotePath", () => {
	it("returns expected path in default daily/ subdirectory", () => {
		const today = dayjs().format("YYYY-MM-DD");
		const result = getDailyNotePath(tmpDir);
		expect(result).toBe(path.join(tmpDir, "daily", `${today}.md`));
	});

	it("respects custom directory and filename format options", () => {
		const result = getDailyNotePath(tmpDir, { directory: "journal", filenameFormat: "YYYYMMDD" });
		const expected = dayjs().format("YYYYMMDD");
		expect(result).toBe(path.join(tmpDir, "journal", `${expected}.md`));
	});
});

describe("createDailyNote", () => {
	it("creates the daily note file at the expected path", () => {
		const filePath = createDailyNote(tmpDir);
		expect(fs.existsSync(filePath)).toBe(true);
	});

	it("writes frontmatter with tags: daily", () => {
		const filePath = createDailyNote(tmpDir);
		const content = fs.readFileSync(filePath, "utf-8");
		expect(content).toContain("tags: daily");
	});

	it("is idempotent — returns existing path without overwriting", () => {
		const first = createDailyNote(tmpDir);
		fs.writeFileSync(first, "custom content");
		const second = createDailyNote(tmpDir);
		expect(second).toBe(first);
		expect(fs.readFileSync(second, "utf-8")).toBe("custom content");
	});
});
