import * as vscode from "vscode";
import { Notes } from "@notes/core";

export async function insertMarkdownLink(_getNotes: () => Notes) {
	const editor = vscode.window.activeTextEditor;
	if (!editor) return;

	const selectedText = editor.document.getText(editor.selection);

	// If text is selected, use it as the link label; cursor lands on URL position.
	// If nothing selected, first tabstop is label, second is URL.
	const snippet = selectedText
		? new vscode.SnippetString(`[${selectedText}]($1)`)
		: new vscode.SnippetString(`[$1]($2)`);

	await editor.insertSnippet(snippet, editor.selection);
}
