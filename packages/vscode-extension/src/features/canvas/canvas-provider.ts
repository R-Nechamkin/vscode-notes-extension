import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";
import MarkdownIt from "markdown-it";
import { NoteURI, IVault, parseCanvas, WritableVault, parseWiklink } from "@notes/core";
import { buildCanvasWebviewHtml } from "./canvas-webview";

export class CanvasEditorProvider implements vscode.CustomTextEditorProvider {
	static readonly viewType = "notes.canvasEditor";

	private readonly md = (() => {
		const md = new MarkdownIt({ html: false, linkify: true, typographer: true });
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
						const open = new state.Token("html_inline", "", 0);
						open.content = `<span class="wikilink">${label}</span>`;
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
		return md;
	})();

	private stripFrontmatter(content: string): string {
		if (!content.startsWith("---")) return content;
		const end = content.indexOf("\n---", 3);
		if (end === -1) return content;
		return content.slice(end + 4).trimStart();
	}

	static register(context: vscode.ExtensionContext, workspace: WritableVault): vscode.Disposable {
		const provider = new CanvasEditorProvider(context, workspace);
		return vscode.window.registerCustomEditorProvider(CanvasEditorProvider.viewType, provider, {
			webviewOptions: { retainContextWhenHidden: true },
			supportsMultipleEditorsPerDocument: false,
		});
	}

	constructor(
		private readonly context: vscode.ExtensionContext,
		private readonly workspace: WritableVault
	) {}

	async resolveCustomTextEditor(
		document: vscode.TextDocument,
		webviewPanel: vscode.WebviewPanel,
		_token: vscode.CancellationToken
	): Promise<void> {
		webviewPanel.webview.options = {
			enableScripts: true,
			localResourceRoots: [vscode.Uri.joinPath(this.context.extensionUri, "media")],
		};
		webviewPanel.webview.html = buildCanvasWebviewHtml(webviewPanel.webview, this.context.extensionUri);

		let isUpdatingFromWebview = false;

		const sendToWebview = () => {
			const content = document.getText();
			const fileContents: Record<string, string> = {};
			const renderedContents: Record<string, string> = {};
			try {
				const canvasDoc = JSON.parse(content);
				const canvasDir = path.dirname(document.uri.fsPath);
				for (const node of canvasDoc.nodes ?? []) {
					if (node.type === "file" && node.file) {
						try {
							const absPath = path.resolve(canvasDir, node.file);
							const raw = fs.readFileSync(absPath, "utf8");
							fileContents[node.file] = raw;
							renderedContents[node.file] = this.md.render(this.stripFrontmatter(raw));
						} catch {
							// File missing or unreadable — skip silently
						}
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
					sendToWebview();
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
					sendToWebview();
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

				case "pickNote": {
					const notes = this.workspace.list().map(r => ({
						label: r.title,
						description: r.uri.path,
						detail: path.basename(r.uri.path),
					}));

					const picked = await vscode.window.showQuickPick(notes, {
						placeHolder: "Select a note to embed in the canvas",
						matchOnDescription: true,
					});

					if (picked) {
						const relPath = path.relative(path.dirname(document.uri.fsPath), picked.description);
						webviewPanel.webview.postMessage({
							type: "noteSelected",
							file: relPath,
							x: message.x ?? 0,
							y: message.y ?? 0,
						});
					}
					break;
				}
			}
		});
	}
}
