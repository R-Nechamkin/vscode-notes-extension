import { parseCanvas } from "../src/parser/canvas-parser";
import { NoteURI } from "../src/model/uri";
import type { CanvasDocument } from "../src/model/canvas-types";

const uri = NoteURI.file("/test/diagram.canvas");

describe("parseCanvas", () => {
	it("returns resource with wikilink from text node", () => {
		const canvas: CanvasDocument = {
			nodes: [{ id: "1", type: "text", text: "See [[target]]", x: 0, y: 0, width: 100, height: 50 }],
		};
		const resource = parseCanvas(uri, canvas);
		const targets = resource.links.map(l => l.target.title);
		expect(targets).toContain("target");
	});

	it("returns resource with wikilink embed from file node (same directory)", () => {
		const canvas: CanvasDocument = {
			nodes: [{ id: "2", type: "file", file: "note.md", x: 0, y: 0, width: 100, height: 50 }],
		};
		const resource = parseCanvas(uri, canvas);
		expect(resource.links).toHaveLength(1);
		expect(resource.links[0].type).toBe("wikilink");
		expect(resource.links[0].isEmbed).toBe(true);
		expect(resource.links[0].target.uri?.path).toBe("/test/note.md");
	});

	it("resolves file node with subdirectory path to absolute URI", () => {
		const canvas: CanvasDocument = {
			nodes: [{ id: "3", type: "file", file: "subdir/my-note.md", x: 0, y: 0, width: 100, height: 50 }],
		};
		const resource = parseCanvas(uri, canvas);
		expect(resource.links).toHaveLength(1);
		expect(resource.links[0].target.uri?.path).toBe("/test/subdir/my-note.md");
	});

	it("resolves multiple file nodes independently", () => {
		const canvas: CanvasDocument = {
			nodes: [
				{ id: "4", type: "file", file: "diff/a.md", x: 0, y: 0, width: 100, height: 50 },
				{ id: "5", type: "file", file: "diff/b.md", x: 200, y: 0, width: 100, height: 50 },
			],
		};
		const resource = parseCanvas(uri, canvas);
		expect(resource.links).toHaveLength(2);
		expect(resource.links[0].target.uri?.path).toBe("/test/diff/a.md");
		expect(resource.links[1].target.uri?.path).toBe("/test/diff/b.md");
	});

	it("returns resource with no links for empty nodes array", () => {
		const canvas: CanvasDocument = { nodes: [] };
		const resource = parseCanvas(uri, canvas);
		expect(resource.links).toHaveLength(0);
	});

	it("derives title from URI basename without .canvas extension", () => {
		const resource = parseCanvas(uri, {});
		expect(resource.title).toBe("diagram");
	});
});
