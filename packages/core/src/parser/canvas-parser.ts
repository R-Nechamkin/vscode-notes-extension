import { NoteURI } from "../model/uri";
import { FileResource, ResourceLink } from "../model/resource";
import type { CanvasDocument } from "../model/canvas-types";

const WIKILINK_RE = /(!?)\[\[([^\]]+)\]\]/g;
const MARKDOWN_LINK_RE = /\[([^\]]*)\]\(([^)]+)\)/g;

/**
 * Parse a .canvas JSON document into a Resource so the vault graph
 * includes links embedded in canvas text nodes.
 */
export function parseCanvas(uri: NoteURI, canvas: CanvasDocument): FileResource {
	const links: ResourceLink[] = [];

	for (const node of canvas.nodes ?? []) {
		if (node.type === "text" && node.text) {
			extractLinks(node.text, links);
		} else if (node.type === "file" && node.file) {
			// Treat embedded file nodes as wikilink-style links
			const target = node.file.replace(/\.md$/, "");
			links.push({
				type: "wikilink",
				rawText: `![[${node.file}]]`,
				target,
				isEmbed: true,
			});
		}
	}

	const basename = uri.getBasename();
	const title = basename.replace(/\.canvas$/, "");

	return {
		type: "file",
		uri,
		title,
		links,
		tags: [],
		sections: [],
		properties: {},
	};
}

function extractLinks(text: string, out: ResourceLink[]): void {
	let match: RegExpExecArray | null;

	WIKILINK_RE.lastIndex = 0;
	while ((match = WIKILINK_RE.exec(text)) !== null) {
		const isEmbed = match[1] === "!";
		const inner = match[2];
		const pipeIdx = inner.indexOf("|");
		const target = pipeIdx >= 0 ? inner.slice(0, pipeIdx).trim() : inner.trim();
		const alias = pipeIdx >= 0 ? inner.slice(pipeIdx + 1).trim() : undefined;

		out.push({ type: "wikilink", rawText: match[0], target, isEmbed, alias });
	}

	MARKDOWN_LINK_RE.lastIndex = 0;
	while ((match = MARKDOWN_LINK_RE.exec(text)) !== null) {
		const href = match[2];
		if (href.startsWith("http://") || href.startsWith("https://")) continue;
		out.push({
			type: "markdown-link",
			rawText: match[0],
			target: href,
			isEmbed: false,
		});
	}
}
