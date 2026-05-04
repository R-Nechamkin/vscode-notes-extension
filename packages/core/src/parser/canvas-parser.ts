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
			extractLinksFromText(node.text, links, uri);
		} else if (node.type === "file" && node.file) {
			// Treat embedded file nodes as wikilink-style links.
			// node.file is vault-root-relative, so resolve it against the canvas URI.
			links.push({
				type: "wikilink",
				rawText: `![[${node.file}]]`,
				target: { uri: uri.resolve(node.file) },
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

function extractLinksFromText(text: string, out: ResourceLink[], uri: NoteURI): void {
	let match: RegExpExecArray | null;

	WIKILINK_RE.lastIndex = 0;
	while ((match = WIKILINK_RE.exec(text)) !== null) {
		const isEmbed = match[1] === "!";
		const inner = match[2];
		const pipeIdx = inner.indexOf("|");
		const targetTitle = pipeIdx >= 0 ? inner.slice(0, pipeIdx).trim() : inner.trim();
		const alias = pipeIdx >= 0 ? inner.slice(pipeIdx + 1).trim() : undefined;

		out.push({
			type: "wikilink",
			rawText: match[0],
			target: { title: targetTitle },
			isEmbed,
			alias,
		});
	}

	MARKDOWN_LINK_RE.lastIndex = 0;
	while ((match = MARKDOWN_LINK_RE.exec(text)) !== null) {
		const href = match[2];
		if (href.startsWith("http://") || href.startsWith("https://")) continue;
		out.push({
			type: "markdown-link",
			rawText: match[0],
			target: { uri: uri.resolve(href), title: match[1] || undefined },
			isEmbed: false,
		});
	}
}
