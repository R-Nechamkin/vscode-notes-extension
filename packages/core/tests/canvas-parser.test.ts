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

	it("returns resource with wikilink embed from file node", () => {
		const canvas: CanvasDocument = {
			nodes: [{ id: "2", type: "file", file: "note.md", x: 0, y: 0, width: 100, height: 50 }],
		};
		const resource = parseCanvas(uri, canvas);
		expect(resource.links).toHaveLength(1);
		expect(resource.links[0].type).toBe("wikilink");
		expect(resource.links[0].isEmbed).toBe(true);
		expect(resource.links[0].target.title).toBe("note");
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
