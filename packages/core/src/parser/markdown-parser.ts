import { NoteURI } from "../model/uri";
import { FileResource, ResourceLink, Tag, Section } from "../model/resource";

/**
 * Parse a markdown file into a Resource.
 * Extracts: title, frontmatter properties, wikilinks, tags, sections.
 * No VS Code dependencies.
 */
export function parseMarkdown(uri: NoteURI, content: string): FileResource {
	const { properties, body } = parseFrontmatter(content);
	const title = extractTitle(uri, properties, body);
	const links = extractLinks(uri, body);
	const tags = extractTags(properties, body);
	const sections = extractSections(body);

	return { uri, title, links, tags, sections, properties, type: "file" };
}

function parseFrontmatter(content: string): {
	properties: Record<string, unknown>;
	body: string;
} {
	const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
	if (!match) return { properties: {}, body: content };

	try {
		const lines = match[1].split("\n");
		const properties: Record<string, unknown> = {};
		for (const line of lines) {
			const colonIdx = line.indexOf(":");
			if (colonIdx > 0) {
				const key = line.slice(0, colonIdx).trim();
				const value = line.slice(colonIdx + 1).trim();
				properties[key] = value;
			}
		}
		return { properties, body: match[2] };
	} catch {
		return { properties: {}, body: content };
	}
}

function extractTitle(uri: NoteURI, properties: Record<string, unknown>, body: string): string {
	if (typeof properties.title === "string") return properties.title;

	const headingMatch = body.match(/^#\s+(.+)$/m);
	if (headingMatch) return headingMatch[1].trim();

	return uri.getBasename().replace(/\.[^.]+$/, "");
}

export function parseWiklink(wiklinkText: string) {
	const inner = wiklinkText.slice(2, -2);
	const pipeIdx = inner.indexOf("|");
	const target = pipeIdx >= 0 ? inner.slice(0, pipeIdx).trim() : inner.trim();
	const alias = pipeIdx >= 0 ? inner.slice(pipeIdx + 1).trim() : undefined;
	return { target, alias };
}

function extractLinks(uri: NoteURI, body: string): ResourceLink[] {
	const links: ResourceLink[] = [];

	// Wikilinks: [[target]], [[target|alias]], ![[embed]]
	const wikiRe = /(!?)\[\[([^\]]+)\]\]/g;
	let match;
	while ((match = wikiRe.exec(body)) !== null) {
		const isEmbed = match[1] === "!";
		const inner = match[2];
		const { target, alias } = parseWiklink(`[[${inner}]]`);

		links.push({
			type: "wikilink",
			rawText: match[0],
			target: { title: target },
			isEmbed,
			alias,
		});
	}

	// Markdown links: [text](target)
	const mdRe = /\[([^\]]*)\]\(([^)]+)\)/g;
	while ((match = mdRe.exec(body)) !== null) {
		links.push({
			type: "markdown-link",
			rawText: match[0],
			target: {
				uri: uri.resolve(match[2].trim()),
				title: match[1] || undefined,
			},
			isEmbed: false,
			alias: match[1] || undefined,
		});
	}

	return links;
}

function extractTags(properties: Record<string, unknown>, body: string): Tag[] {
	const tags: Tag[] = [];
	const seen = new Set<string>();

	// Frontmatter tags
	if (typeof properties.tags === "string") {
		for (const t of properties.tags.split(",")) {
			const label = t.trim();
			if (label && !seen.has(label)) {
				seen.add(label);
				tags.push({ label });
			}
		}
	}

	// Inline #tags (not inside code blocks or links)
	const tagRe = /(?:^|\s)#([a-zA-Z][\w/-]*)/g;
	let match;
	while ((match = tagRe.exec(body)) !== null) {
		const label = match[1];
		if (!seen.has(label)) {
			seen.add(label);
			tags.push({ label });
		}
	}

	return tags;
}

function extractSections(body: string): Section[] {
	const sections: Section[] = [];
	const lines = body.split("\n");

	for (let i = 0; i < lines.length; i++) {
		const match = lines[i].match(/^(#{1,6})\s+(.+)$/);
		if (match) {
			sections.push({
				label: match[2].trim(),
				level: match[1].length,
				range: { start: i, end: i },
			});
		}
	}

	return sections;
}
