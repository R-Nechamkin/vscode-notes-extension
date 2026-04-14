import * as vscode from 'vscode';
import { Workspace } from '../../core/model/workspace';
import { NoteURI } from '../../core/model/uri';

/**
 * Markdown preview enhancement: renders [[wikilinks]] as real links
 * in the VS Code markdown preview pane.
 */
export function activateMarkdownPreview(
	context: vscode.ExtensionContext,
	workspace: Workspace
): void {
	// Hover provider: show wikilink target title + first paragraph on hover
	context.subscriptions.push(
		vscode.languages.registerHoverProvider('markdown', {
			provideHover(document, position) {
				const range = document.getWordRangeAtPosition(position, /\[\[[^\]]+\]\]/);
				if (!range) return;

				const text = document.getText(range);
				const inner = text.slice(2, -2);
				const pipeIdx = inner.indexOf('|');
				const target = pipeIdx >= 0 ? inner.slice(0, pipeIdx).trim() : inner.trim();

				const resource = workspace.find(target);
				if (!resource) {
					return new vscode.Hover(
						new vscode.MarkdownString(`**[[${target}]]** — _note not found_`)
					);
				}

				const md = new vscode.MarkdownString();
				md.appendMarkdown(`**${resource.title}**`);
				if (resource.tags.length > 0) {
					md.appendMarkdown(`  \n${resource.tags.map(t => `\`#${t.label}\``).join(' ')}`);
				}
				if (resource.sections.length > 0) {
					md.appendMarkdown(`  \n_Sections: ${resource.sections.slice(0, 5).map(s => s.label).join(', ')}${resource.sections.length > 5 ? ', …' : ''}_`);
				}
				md.appendMarkdown(`  \n\n[Open note](${vscode.Uri.file(resource.uri.path)})`);
				return new vscode.Hover(md, range);
			}
		})
	);

	// Definition provider: Ctrl+Click / F12 on a [[wikilink]] navigates to the note
	context.subscriptions.push(
		vscode.languages.registerDefinitionProvider('markdown', {
			provideDefinition(document, position) {
				const range = document.getWordRangeAtPosition(position, /\[\[[^\]]+\]\]/);
				if (!range) return;

				const text = document.getText(range);
				const inner = text.slice(2, -2);
				const pipeIdx = inner.indexOf('|');
				const target = pipeIdx >= 0 ? inner.slice(0, pipeIdx).trim() : inner.trim();

				const resource = workspace.find(target);
				if (!resource) return;

				return new vscode.Location(
					vscode.Uri.file(resource.uri.path),
					new vscode.Position(0, 0)
				);
			}
		})
	);

	// Code lens: show backlink count above each heading in a note
	context.subscriptions.push(
		vscode.languages.registerCodeLensProvider('markdown', {
			provideCodeLenses(document) {
				const uri = NoteURI.file(document.uri.fsPath);
				const resource = workspace.get(uri);
				if (!resource) return [];

				const backlinks = workspace.getBacklinks(uri);
				if (backlinks.length === 0) return [];

				const lens = new vscode.CodeLens(new vscode.Range(0, 0, 0, 0), {
					title: `↙ ${backlinks.length} backlink${backlinks.length === 1 ? '' : 's'}`,
					command: 'notes.connections.focus',
					tooltip: 'Show backlinks in Connections panel',
				});
				return [lens];
			}
		})
	);
}
