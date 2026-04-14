import * as vscode from 'vscode';
import { Workspace } from '../../core/model/workspace';
import { NoteURI } from '../../core/model/uri';

/**
 * Workspace symbol provider — surfaces every note and section heading
 * in the "Go to Symbol in Workspace" picker (Ctrl+T / Cmd+T).
 */
export class NotesWorkspaceSymbolProvider implements vscode.WorkspaceSymbolProvider {
	constructor(private workspace: Workspace) {}

	provideWorkspaceSymbols(query: string): vscode.SymbolInformation[] {
		const lq = query.toLowerCase();
		const symbols: vscode.SymbolInformation[] = [];

		for (const resource of this.workspace.list()) {
			const titleMatch = !lq || resource.title.toLowerCase().includes(lq);

			if (titleMatch) {
				symbols.push(new vscode.SymbolInformation(
					resource.title,
					vscode.SymbolKind.File,
					'',
					new vscode.Location(
						vscode.Uri.file(resource.uri.path),
						new vscode.Position(0, 0)
					)
				));
			}

			for (const section of resource.sections) {
				if (!lq || section.label.toLowerCase().includes(lq) || titleMatch) {
					symbols.push(new vscode.SymbolInformation(
						section.label,
						vscode.SymbolKind.String,
						resource.title,
						new vscode.Location(
							vscode.Uri.file(resource.uri.path),
							new vscode.Position(section.range.start, 0)
						)
					));
				}
			}
		}

		return symbols;
	}
}

/**
 * Document symbol provider — surfaces headings inside the open note
 * in the breadcrumb and "Go to Symbol in File" picker (Ctrl+Shift+O).
 */
export class NotesDocumentSymbolProvider implements vscode.DocumentSymbolProvider {
	constructor(private workspace: Workspace) {}

	provideDocumentSymbols(document: vscode.TextDocument): vscode.DocumentSymbol[] {
		const resource = this.workspace.get(NoteURI.file(document.uri.fsPath));

		if (!resource) return [];

		const symbols: vscode.DocumentSymbol[] = [];
		const stack: vscode.DocumentSymbol[] = [];

		const stackLevels: number[] = [];

		for (const section of resource.sections) {
			const line = document.lineAt(Math.min(section.range.start, document.lineCount - 1));
			const range = line.range;
			const sym = new vscode.DocumentSymbol(
				section.label,
				'',
				vscode.SymbolKind.String,
				range,
				range
			);

			// Build hierarchy: pop stack entries whose level >= current
			while (stackLevels.length > 0 && stackLevels[stackLevels.length - 1] >= section.level) {
				stack.pop();
				stackLevels.pop();
			}

			if (stack.length > 0) {
				stack[stack.length - 1].children.push(sym);
			} else {
				symbols.push(sym);
			}

			stack.push(sym);
			stackLevels.push(section.level);
		}

		return symbols;
	}
}
