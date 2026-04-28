import { parseMarkdown } from "../src/parser/markdown-parser";
import { NoteURI } from "../src/model/uri";

const uri = NoteURI.file("/test/note.md");

describe("parseMarkdown", () => {
	it("parses full frontmatter with title and tags", () => {
		const content = `---
title: My Note
tags: foo, bar
---
Some body content.
`;
		const resource = parseMarkdown(uri, content);
		expect(resource.title).toBe("My Note");
		expect(resource.tags.map(t => t.label)).toContain("foo");
		expect(resource.tags.map(t => t.label)).toContain("bar");
		expect(resource.uri).toBe(uri);
	});

	it("extracts heading as title when no frontmatter", () => {
		const content = `# My Heading\n\nSome body content.`;
		const resource = parseMarkdown(uri, content);
		expect(resource.title).toBe("My Heading");
	});

	it("extracts wikilinks [[target]] and [[target|alias]]", () => {
		const content = `Some text with [[target-note]] and [[other|alias]].`;
		const resource = parseMarkdown(uri, content);

		const targets = resource.links.map(l => l.target.title);
		expect(targets).toContain("target-note");
		expect(targets).toContain("other");

		const aliasLink = resource.links.find(l => l.target.title === "other");
		expect(aliasLink?.alias).toBe("alias");
	});

	it("extracts inline #tag", () => {
		const content = `Some note with #mytag inline.`;
		const resource = parseMarkdown(uri, content);
		expect(resource.tags.map(t => t.label)).toContain("mytag");
	});

	it("extracts sections with level 2 heading", () => {
		const content = `# Title\n\n## Section Heading\n\nSome content.`;
		const resource = parseMarkdown(uri, content);
		const section = resource.sections.find(s => s.label === "Section Heading");
		expect(section).toBeDefined();
		expect(section?.level).toBe(2);
	});
});
