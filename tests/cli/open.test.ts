import * as os from "os";
import * as fs from "fs";
import * as path from "path";
import { describe, it, expect, beforeEach, afterEach } from "@jest/globals";
import { splitCommand } from "../../packages/cli/src/services/openInEditor";
import { Notes } from "../../packages/core/src/index";

// ---------------------------------------------------------------------------
// splitCommand
// ---------------------------------------------------------------------------

describe("splitCommand", () => {
	it("splits a plain command with no args", () => {
		expect(splitCommand("vi")).toEqual(["vi"]);
	});

	it("splits a command with space-separated args", () => {
		expect(splitCommand("code --wait")).toEqual(["code", "--wait"]);
	});

	it("handles multiple spaces between tokens", () => {
		expect(splitCommand("code   --wait")).toEqual(["code", "--wait"]);
	});

	it("preserves content inside double quotes as one token", () => {
		expect(splitCommand('"/usr/bin/my editor" --wait')).toEqual(["/usr/bin/my editor", "--wait"]);
	});

	it("preserves content inside single quotes as one token", () => {
		expect(splitCommand("'/usr/bin/my editor' --wait")).toEqual(["/usr/bin/my editor", "--wait"]);
	});

	it("handles backslash escape outside quotes", () => {
		expect(splitCommand("my\\ editor --wait")).toEqual(["my editor", "--wait"]);
	});

	it("returns empty array for empty string", () => {
		expect(splitCommand("")).toEqual([]);
	});

	it("returns empty array for whitespace-only string", () => {
		expect(splitCommand("   ")).toEqual([]);
	});
});

// ---------------------------------------------------------------------------
// Notes.getBestMatch (integration, replaces old scoreMatch/getBestMatchFile)
// ---------------------------------------------------------------------------

let tmpDir: string;
let shadowDir: string;

beforeEach(() => {
	tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "notes-open-project-"));
	shadowDir = fs.mkdtempSync(path.join(os.tmpdir(), "notes-open-test-"));
});

afterEach(() => {
	fs.rmSync(tmpDir, { recursive: true, force: true });
	fs.rmSync(shadowDir, { recursive: true, force: true });
});

function makeNotes(): Notes {
	return new Notes({ projectPath: tmpDir, shadowPath: shadowDir, enableCache: false });
}

describe("Notes.getBestMatch", () => {
	it("returns exact basename match", () => {
		fs.writeFileSync(path.join(shadowDir, "my-note.md"), "# My Note");
		fs.writeFileSync(path.join(shadowDir, "another.md"), "# Another");
		expect(makeNotes().getBestMatch("my-note")).toMatch(/my-note\.md$/);
	});

	it("returns undefined when no notes exist", () => {
		expect(makeNotes().getBestMatch("anything")).toBeUndefined();
	});

	it("returns a match for partial basename", () => {
		fs.writeFileSync(path.join(shadowDir, "hello-world.md"), "# Hello World");
		const result = makeNotes().getBestMatch("hello");
		expect(result).toMatch(/hello-world\.md$/);
	});

	it("returns undefined when no note matches query", () => {
		fs.writeFileSync(path.join(shadowDir, "alpha.md"), "# Alpha");
		expect(makeNotes().getBestMatch("zzzzz")).toBeUndefined();
	});
});
