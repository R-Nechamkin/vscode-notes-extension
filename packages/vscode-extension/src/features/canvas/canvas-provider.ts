import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";
import { NoteURI, IVault, parseCanvas, WritableVault } from "@notes/core";
import { buildCanvasWebviewHtml } from "./canvas-webview";

export class CanvasEditorProvider implements vscode.CustomTextEditorProvider {
	static readonly viewType = "notes.canvasEditor";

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
			try {
				const canvasDoc = JSON.parse(content);
				const canvasDir = path.dirname(document.uri.fsPath);
				for (const node of canvasDoc.nodes ?? []) {
					if (node.type === "file" && node.file) {
						try {
							const absPath = path.resolve(canvasDir, node.file);
							fileContents[node.file] = fs.readFileSync(absPath, "utf8");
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
					break;
				}

				case "updateFileContent": {
					const absPath = path.resolve(path.dirname(document.uri.fsPath), message.file);
					fs.writeFile(absPath, message.content, "utf8", () => {});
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
