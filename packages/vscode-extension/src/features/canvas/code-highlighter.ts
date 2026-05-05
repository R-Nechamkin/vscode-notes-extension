import * as path from "path";
import { createHighlighter, type Highlighter } from "shiki";

const EXT_TO_LANG: Record<string, string> = {
	ts: "typescript",
	tsx: "tsx",
	js: "javascript",
	jsx: "jsx",
	py: "python",
	rs: "rust",
	go: "go",
	java: "java",
	cs: "csharp",
	cpp: "cpp",
	cc: "cpp",
	c: "c",
	h: "c",
	hpp: "cpp",
	css: "css",
	scss: "scss",
	less: "less",
	html: "html",
	xml: "xml",
	json: "json",
	jsonc: "jsonc",
	yaml: "yaml",
	yml: "yaml",
	toml: "toml",
	sh: "bash",
	bash: "bash",
	zsh: "bash",
	sql: "sql",
	rb: "ruby",
	php: "php",
	swift: "swift",
	kt: "kotlin",
	vue: "vue",
	svelte: "svelte",
};

let _highlighterPromise: Promise<Highlighter> | null = null;

export function getHighlighter(): Promise<Highlighter> {
	if (!_highlighterPromise) {
		const langs = [...new Set(Object.values(EXT_TO_LANG)), "markdown"] as Parameters<
			typeof createHighlighter
		>[0]["langs"];
		_highlighterPromise = createHighlighter({
			themes: ["dark-plus", "light-plus"],
			langs,
		});
	}
	return _highlighterPromise;
}

export function langFromPath(filePath: string): string | null {
	const ext = path.extname(filePath).slice(1).toLowerCase();
	return EXT_TO_LANG[ext] ?? null;
}

export async function renderCode(code: string, filePath: string): Promise<string | null> {
	const lang = langFromPath(filePath);
	if (!lang) return null;
	try {
		const h = await getHighlighter();
		return h.codeToHtml(code, {
			lang,
			themes: { light: "light-plus", dark: "dark-plus" },
		});
	} catch {
		return null;
	}
}
