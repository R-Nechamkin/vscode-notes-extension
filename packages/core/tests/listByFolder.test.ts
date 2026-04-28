import { listByFolder, getCommonDirectoryPrefix } from "../src/model/listByFolder";
import { NoteURI } from "../src/model/uri";
import { FileResource } from "../src/model/resource";

describe("listByFolder", () => {
	const createFile = (path: string): FileResource => ({
		uri: NoteURI.file(path),
		title: path.split("/").pop() || "",
		type: "file",
		links: [],
		tags: [],
		sections: [],
		properties: {},
	});

	it("should return an empty array for empty input", () => {
		expect(listByFolder([])).toEqual([]);
	});

	it("should group files in the same directory", () => {
		const files = [createFile("/a/b/1.md"), createFile("/a/b/2.md")];
		const result = listByFolder(files);
		expect(result).toHaveLength(2);
		expect(result[0].type).toBe("file");
		expect(result[1].type).toBe("file");
		expect(result.map(r => r.title)).toContain("1.md");
		expect(result.map(r => r.title)).toContain("2.md");
	});

	it("should handle nested directories", () => {
		const files = [createFile("/root/a/1.md"), createFile("/root/b/2.md")];
		// dirs: ["/root/a", "/root/b"]
		// getCommonDirectoryPrefix(["/root/a", "/root/b"]) -> "/root/" according to current prefix logic
		const result = listByFolder(files);
		expect(result).toHaveLength(2);
		expect(result.every(r => r.type === "folder")).toBe(true);
		expect(result.map(r => r.title)).toContain("a");
		expect(result.map(r => r.title)).toContain("b");
	});

	it("should handle common prefixes that aren't EXACTLY the same", () => {
		const files = [createFile("/notes/apple/1.md"), createFile("/notes/apps/2.md")];
		// dirs: ["/notes/apple", "/notes/apps"]
		// getCommonDirectoryPrefix -> "/notes"
		const result = listByFolder(files);
		expect(result).toHaveLength(2);
		expect(result.map(r => r.title)).toContain("apple");
		expect(result.map(r => r.title)).toContain("apps");
	});

	it("should handle root-level files correctly", () => {
		const files = [createFile("/root/1.md"), createFile("/root/2.md")];
		// dirs: ["/root"]
		// commonPrefix: "/root"
		// result should be the files themselves
		const result = listByFolder(files);
		expect(result).toHaveLength(2);
		expect(result.every(r => r.type === "file")).toBe(true);
	});

	it("should correctly nest folders", () => {
		const files = [createFile("/root/a/b/1.md")];
		const result = listByFolder(files);
		expect(result).toHaveLength(1);
		expect(result[0].title).toBe("1.md");
	});

	it("should handle multiple levels of nesting with branching", () => {
		const files = [createFile("/root/a/1.md"), createFile("/root/a/b/2.md")];
		const result = listByFolder(files);
		expect(result).toHaveLength(2);
		const folderB = result.find(r => r.type === "folder" && r.title === "b");
		const file1 = result.find(r => r.type === "file" && r.title === "1.md");
		expect(folderB).toBeDefined();
		expect(file1).toBeDefined();
		// @ts-ignore
		expect(folderB.children).toHaveLength(1);
		// @ts-ignore
		expect(folderB.children[0].title).toBe("2.md");
	});
});

describe("getCommonDirectoryPrefix", () => {
	it("returns empty string for empty array", () => {
		expect(getCommonDirectoryPrefix([])).toBe("");
	});

	it("returns the full path for a single directory", () => {
		expect(getCommonDirectoryPrefix(["/a/b/c"])).toBe("/a/b/c");
	});

	it("should find common prefix for multiple directories", () => {
		expect(getCommonDirectoryPrefix(["/a/b/c", "/a/b/d"])).toBe("/a/b");
	});

	it("should return '/' if no common prefix for absolute paths", () => {
		expect(getCommonDirectoryPrefix(["/a/b", "/c/d"])).toBe("/");
	});

	it("handles common prefix that is not a full directory name", () => {
		// Should return "/a" not "/a/foo"
		expect(getCommonDirectoryPrefix(["/a/foo1", "/a/foo2"])).toBe("/a");
	});

	it("handles nested directories", () => {
		expect(getCommonDirectoryPrefix(["/a/b/c/d", "/a/b/c"])).toBe("/a/b/c");
	});

	it("handles root directory", () => {
		expect(getCommonDirectoryPrefix(["/", "/a"])).toBe("/");
	});
});
