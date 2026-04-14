import * as vscode from 'vscode';
import { Workspace } from '../../core/model/workspace';

/**
 * Provides wikilink completions when the user types [[ inside a markdown file.
 * Completes to [[NoteTitle]] for every indexed note.
 */
export class WikilinkCompletionProvider implements vscode.CompletionItemProvider {
	constructor(private workspace: Workspace) {}

	provideCompletionItems(
		document: vscode.TextDocument,
		position: vscode.Position
	): vscode.CompletionItem[] | undefined {
		const linePrefix = document.lineAt(position).text.slice(0, position.character);

		// Only trigger inside [[...
		const triggerIdx = linePrefix.lastIndexOf('[[');
		if (triggerIdx === -1) return;

		// Don't complete if already closed
		const afterTrigger = linePrefix.slice(triggerIdx + 2);
		if (afterTrigger.includes(']]')) return;

		const resources = this.workspace.list();
		return resources.map(r => {
			const basename = r.uri.getBasename().replace(/\.[^.]+$/, '');
			const item = new vscode.CompletionItem(r.title, vscode.CompletionItemKind.Reference);
			// Replace from [[ cursor to end of already-typed fragment
			const replaceRange = new vscode.Range(
				position.translate(0, -(afterTrigger.length)),
				position
			);
			item.insertText = basename + ']]';
			item.range = replaceRange;
			item.detail = r.uri.path;
			item.documentation = r.tags.length > 0
				? new vscode.MarkdownString(r.tags.map(t => `#${t.label}`).join(' '))
				: undefined;
			return item;
		});
	}
}
