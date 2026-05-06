import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";
import MarkdownIt from "markdown-it";
import { NoteURI, IVault, parseCanvas, WritableVault, parseWiklink, Notes } from "@notes/core";
import { buildCanvasWebviewHtml } from "./canvas-webview";
import { renderCode, langFromPath, extFromLang, getHighlighter } from "./code-highlighter";

export class CanvasEditorProvider implements vscode.CustomTextEditorProvider {
	static readonly viewType = "notes.canvasEditor";

	private readonly md = (() => {
		const md = new MarkdownIt({
			html: false,
			linkify: true,
			typographer: true,
			highlight: (code, lang) => this._highlight(code, lang) ?? "",
		});
		// Render [[target]] and [[target|alias]] wikilinks as styled spans
		md.core.ruler.push("wikilinks", state => {
			const wikilinkRe = /(!?)\[\[([^\]]+)\]\]/g;
			for (const token of state.tokens) {
				if (token.type !== "inline" || !token.children) continue;
				const next: typeof token.children = [];
				for (const child of token.children) {
					if (child.type !== "text") {
						next.push(child);
						continue;
					}
					let last = 0;
					let m: RegExpExecArray | null;
					wikilinkRe.lastIndex = 0;
					while ((m = wikilinkRe.exec(child.content)) !== null) {
						if (m.index > last) {
							const t = new state.Token("text", "", 0);
							t.content = child.content.slice(last, m.index);
							next.push(t);
						}
						const inner = m[2];
						const { target, alias } = parseWiklink(`[[${inner}]]`);
						const label = alias ?? target;
						const escAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
						const open = new state.Token("html_inline", "", 0);
						open.content = `<span class="note-link wikilink" data-href="${escAttr(target)}">${label}</span>`;
						next.push(open);
						last = m.index + m[0].length;
					}
					if (last < child.content.length) {
						const t = new state.Token("text", "", 0);
						t.content = child.content.slice(last);
						next.push(t);
					}
				}
				token.children = next;
			}
		});
		// Render standard markdown links as non-navigating spans so the webview doesn't intercept them
		const escAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
		md.renderer.rules.link_open = (tokens, idx) => {
			const href = tokens[idx].attrGet("href") ?? "";
			return `<span class="note-link md-link" data-href="${escAttr(href)}">`;
		};
		md.renderer.rules.link_close = () => "</span>";
		return md;
	})();

	// Set by sendToWebview before rendering; sync bridge to the async shiki instance.
	private _highlight: (code: string, lang: string) => string | null = () => null;

	private renderMd(raw: string, noteDir: string, webview: vscode.Webview): string {
		const escAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
		this.md.renderer.rules.image = (tokens, idx) => {
			const token = tokens[idx];
			const src = token.attrGet("src") ?? "";
			const alt = token.content ?? "";
			let imgSrc = src;
			if (src && !src.startsWith("http://") && !src.startsWith("https://") && !src.startsWith("data:")) {
				const absPath = path.resolve(noteDir, src);
				imgSrc = webview.asWebviewUri(vscode.Uri.file(absPath)).toString();
			}
			return `<img src="${escAttr(imgSrc)}" alt="${escAttr(alt)}" class="md-image">`;
		};
		return this.md.render(this.stripFrontmatter(raw));
	}

	private stripFrontmatter(content: string): string {
		if (!content.startsWith("---")) return content;
		const end = content.indexOf("\n---", 3);
		if (end === -1) return content;
		return content.slice(end + 4).trimStart();
	}

	static register(context: vscode.ExtensionContext, notes: Notes): vscode.Disposable {
		const provider = new CanvasEditorProvider(context, notes);
		return vscode.window.registerCustomEditorProvider(CanvasEditorProvider.viewType, provider, {
			webviewOptions: { retainContextWhenHidden: true },
			supportsMultipleEditorsPerDocument: false,
		});
	}

	constructor(
		private readonly context: vscode.ExtensionContext,
		private readonly notes: Notes
	) {}

	private get workspace(): WritableVault {
		return this.notes.vault;
	}

	async resolveCustomTextEditor(
		document: vscode.TextDocument,
		webviewPanel: vscode.WebviewPanel,
		_token: vscode.CancellationToken
	): Promise<void> {
		webviewPanel.webview.options = {
			enableScripts: true,
			localResourceRoots: [
				vscode.Uri.joinPath(this.context.extensionUri, "media"),
				vscode.Uri.file(this.workspace.root),
			],
		};
		webviewPanel.webview.html = buildCanvasWebviewHtml(webviewPanel.webview, this.context.extensionUri);

		let isUpdatingFromWebview = false;

		const sendToWebview = async () => {
			const content = document.getText();
			const fileContents: Record<string, string> = {};
			const renderedContents: Record<string, string> = {};
			const renderedCodeContents: Record<string, string> = {};
			const renderedTextContents: Record<string, string> = {};
			try {
				// Pre-resolve the highlighter so renderMd's highlight callback is sync
				const h = await getHighlighter();
				this._highlight = (code, lang) => {
					try {
						return h.codeToHtml(code, {
							lang: lang || "text",
							themes: { light: "light-plus", dark: "dark-plus" },
						});
					} catch {
						return null;
					}
				};
				const canvasDoc = JSON.parse(content);
				const canvasDir = path.dirname(document.uri.fsPath);
				for (const node of canvasDoc.nodes ?? []) {
					if (node.type === "file" && node.file) {
						try {
							const absPath = path.resolve(canvasDir, node.file);
							const raw = fs.readFileSync(absPath, "utf8");
							fileContents[node.file] = raw;
							const ext = path.extname(absPath).slice(1).toLowerCase();
							if (ext === "md" || ext === "markdown") {
								renderedContents[node.file] = this.renderMd(
									raw,
									path.dirname(absPath),
									webviewPanel.webview
								);
							} else if (langFromPath(absPath)) {
								const codeHtml = await renderCode(raw, absPath);
								if (codeHtml) renderedCodeContents[node.file] = codeHtml;
							}
						} catch {
							// File missing or unreadable — skip silently
						}
					}
					if (node.type === "text" && node.language === "markdown" && node.id) {
						renderedTextContents[node.id] = this.md.render(node.text || "");
					} else if (
						node.type === "text" &&
						node.language &&
						node.language !== "text" &&
						node.language !== "markdown" &&
						node.id
					) {
						const codeHtml = this._highlight(node.text || "", node.language);
						if (codeHtml) renderedTextContents[node.id] = codeHtml;
					}
				}
			} catch {
				// Canvas JSON not parseable — send without fileContents
			}
			webviewPanel.webview.postMessage({
				type: "init",
				content,
				fileContents,
				renderedContents,
				renderedCodeContents,
				renderedTextContents,
			});
		};

		const changeSubscription = vscode.workspace.onDidChangeTextDocument(e => {
			if (e.document.uri.toString() === document.uri.toString() && !isUpdatingFromWebview) {
				sendToWebview();
			}
		});

		webviewPanel.onDidDispose(() => {
			changeSubscription.dispose();
		});

		webviewPanel.webview.onDidReceiveMessage(async message => {
			switch (message.type) {
				case "ready":
					await sendToWebview();
					break;

				case "update": {
					isUpdatingFromWebview = true;
					try {
						const edit = new vscode.WorkspaceEdit();
						edit.replace(document.uri, new vscode.Range(0, 0, document.lineCount, 0), message.content);
						await vscode.workspace.applyEdit(edit);

						try {
							const canvasDoc = JSON.parse(message.content);
							const resource = parseCanvas(NoteURI.file(document.uri.fsPath), canvasDoc);
							this.workspace.set(resource);
						} catch {
							// Ignore parse errors — canvas may be mid-edit
						}
					} finally {
						isUpdatingFromWebview = false;
					}
					await sendToWebview();
					break;
				}

				case "updateFileContent": {
					const absPath = path.resolve(path.dirname(document.uri.fsPath), message.file);
					fs.writeFile(absPath, message.content, "utf8", () => {});
					webviewPanel.webview.postMessage({
						type: "fileContentRendered",
						file: message.file,
						rendered: this.md.render(this.stripFrontmatter(message.content)),
					});
					break;
				}

				case "openNote": {
					const absPath = path.resolve(path.dirname(document.uri.fsPath), message.file);
					await vscode.window.showTextDocument(vscode.Uri.file(absPath), { preview: false });
					break;
				}

				case "openLink": {
					const canvasDir = path.dirname(document.uri.fsPath);
					// Resolve relative to the source note's directory when available, otherwise canvas dir
					const baseDir = message.noteFile
						? path.dirname(path.resolve(canvasDir, message.noteFile))
						: canvasDir;
					const href: string = message.href ?? "";
					const hrefBase = href.split("#")[0]; // strip anchor fragment
					if (!hrefBase) break;
					// Try as relative path (with or without .md extension)
					for (const candidate of [hrefBase, hrefBase + ".md"]) {
						const absPath = path.resolve(baseDir, candidate);
						if (fs.existsSync(absPath)) {
							await vscode.window.showTextDocument(vscode.Uri.file(absPath), { preview: false });
							return;
						}
					}
					// Fall back: search vault by title or basename
					const note = this.workspace.list().find(r => {
						const base = path.basename(r.uri.path, ".md");
						return r.title === hrefBase || base === hrefBase;
					});
					if (note) {
						await vscode.window.showTextDocument(vscode.Uri.file(note.uri.path), { preview: false });
					}
					break;
				}

				case "pickFile": {
					const allFiles = await vscode.workspace.findFiles("**/*");
					const canvasDir = path.dirname(document.uri.fsPath);
					const items = allFiles.map(uri => ({
						label: path.relative(this.workspace.root, uri.fsPath),
						uri,
					}));
					items.sort((a, b) => a.label.localeCompare(b.label));
					const picked = await vscode.window.showQuickPick(items, {
						placeHolder: "Select a file to embed in the canvas",
						matchOnDescription: true,
					});
					if (!picked) break;
					const relPath = path.relative(canvasDir, picked.uri.fsPath);
					webviewPanel.webview.postMessage({
						type: "noteSelected",
						file: relPath,
						x: message.x ?? 0,
						y: message.y ?? 0,
					});
					break;
				}

				case "pickNote": {
					const CREATE_NEW = "$(add) Create new note\u2026";
					const notes = this.workspace.list().map(r => ({
						label: r.title,
						description: r.uri.path,
						detail: path.basename(r.uri.path),
					}));

					const picked = await vscode.window.showQuickPick(
						[{ label: CREATE_NEW, description: "", detail: "" }, ...notes],
						{ placeHolder: "Select a note to embed in the canvas", matchOnDescription: true }
					);

					if (!picked) break;

					let filePath: string;
					if (picked.label === CREATE_NEW) {
						const title = await vscode.window.showInputBox({
							prompt: "Note title",
							placeHolder: "My new note",
						});
						if (!title) break;
						const canvasDir = path.dirname(document.uri.fsPath);
						const result = this.notes.createNote(title, { dir: canvasDir });
						if (result.status !== "success") {
							vscode.window.showErrorMessage(result.message ?? "Failed to create note");
							break;
						}
						filePath = result.data.filePath;
						// loadFile is handled by notes.createNote automatically
					} else {
						filePath = picked.description;
					}

					const relPath = path.relative(path.dirname(document.uri.fsPath), filePath);
					webviewPanel.webview.postMessage({
						type: "noteSelected",
						file: relPath,
						x: message.x ?? 0,
						y: message.y ?? 0,
					});
					break;
				}

				case "convertTextToNote": {
					const canvasDir = path.dirname(document.uri.fsPath);
					const nodeText: string = message.text || "";
					const firstLine = nodeText.split("\n")[0].slice(0, 60).trim() || "New Note";
					const title = await vscode.window.showInputBox({
						prompt: "Note title",
						value: firstLine,
					});
					if (!title) break;

					const nodeLanguage: string = message.language || "";
					const noteExtension = extFromLang(nodeLanguage) ?? "md";
					const result = this.notes.createNote(title, { dir: canvasDir, extension: noteExtension });
					if (result.status !== "success") {
						vscode.window.showErrorMessage(result.message ?? "Failed to create note");
						break;
					}

					if (nodeText) {
						const existing = fs.readFileSync(result.data.filePath, "utf8");
						fs.writeFileSync(result.data.filePath, existing + "\n" + nodeText, "utf8");
					}

					const relPath = path.relative(canvasDir, result.data.filePath);

					try {
						const canvasDoc = JSON.parse(document.getText());
						const nodeIdx = (canvasDoc.nodes ?? []).findIndex((n: { id: string }) => n.id === message.id);
						if (nodeIdx !== -1) {
							const textNode = canvasDoc.nodes[nodeIdx];
							canvasDoc.nodes[nodeIdx] = {
								id: textNode.id,
								type: "file",
								x: textNode.x,
								y: textNode.y,
								width: textNode.width,
								height: textNode.height,
								file: relPath,
							};
						}
						isUpdatingFromWebview = true;
						try {
							const edit = new vscode.WorkspaceEdit();
							edit.replace(
								document.uri,
								new vscode.Range(0, 0, document.lineCount, 0),
								JSON.stringify(canvasDoc, null, 2)
							);
							await vscode.workspace.applyEdit(edit);
							const resource = parseCanvas(NoteURI.file(document.uri.fsPath), canvasDoc);
							this.workspace.set(resource);
						} finally {
							isUpdatingFromWebview = false;
						}
					} catch {
						// Canvas JSON not parseable
					}
					await sendToWebview();
					break;
				}
			}
		});
	}
}
