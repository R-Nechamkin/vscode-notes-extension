import * as fs from "fs";
import * as vscode from "vscode";

export function buildCanvasWebviewHtml(webview: vscode.Webview, extensionUri: vscode.Uri): string {
	const mediaUri = vscode.Uri.joinPath(extensionUri, "media");
	const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(mediaUri, "canvas.js"));
	const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(mediaUri, "canvas.css"));
	const mdStyleUri = webview.asWebviewUri(vscode.Uri.joinPath(mediaUri, "canvas-md.css"));
	const codeStyleUri = webview.asWebviewUri(vscode.Uri.joinPath(mediaUri, "canvas-code.css"));
	const html = fs.readFileSync(vscode.Uri.joinPath(mediaUri, "canvas.html").fsPath, "utf8");
	return html
		.replace(/\{\{cspSource\}\}/g, webview.cspSource)
		.replace(/\{\{styleUri\}\}/g, styleUri.toString())
		.replace(/\{\{mdStyleUri\}\}/g, mdStyleUri.toString())
		.replace(/\{\{codeStyleUri\}\}/g, codeStyleUri.toString())
		.replace(/\{\{scriptUri\}\}/g, scriptUri.toString());
}
