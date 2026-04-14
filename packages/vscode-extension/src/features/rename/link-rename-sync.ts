import * as vscode from 'vscode';
import * as fs from 'fs';
import { Workspace } from '../../core/model/workspace';
import { NoteURI } from '../../core/model/uri';

/**
 * When a .md file inside the notes shadow repo is renamed via VS Code,
 * update all [[wikilinks]] in other notes that reference the old title or basename.
 */
export function activateLinkRenameSync(
	context: vscode.ExtensionContext,
	workspace: Workspace,
	getShadowPath: () => string
): void {
	context.subscriptions.push(
		vscode.workspace.onDidRenameFiles(async event => {
			const shadowPath = getShadowPath();

			for (const { oldUri, newUri } of event.files) {
				const oldPath = oldUri.fsPath;
				const newPath = newUri.fsPath;

				// Only handle .md renames inside the notes shadow repo
				if (!oldPath.startsWith(shadowPath)) continue;
				if (!oldPath.endsWith('.md')) continue;

				const oldBase = basename(oldPath);
				const newBase = basename(newPath);

				if (oldBase === newBase) continue;

				// Build the old lookup key — basename without extension
				const oldKey = oldBase.replace(/\.md$/, '');
				const newKey = newBase.replace(/\.md$/, '');

				// Also try the old title from the workspace
				const oldUri2 = NoteURI.file(oldPath);
				const oldResource = workspace.get(oldUri2);
				const oldTitle = oldResource?.title;

				const targets = new Set<string>([oldKey]);
				if (oldTitle && oldTitle !== oldKey) targets.add(oldTitle);

				// Find all notes that contain a wikilink pointing to old name
				const affectedResources = workspace.list().filter(r =>
					r.uri.path !== oldPath &&
					r.links.some(link => link.type === 'wikilink' && targets.has(link.target))
				);

				if (affectedResources.length === 0) continue;

				const answer = await vscode.window.showInformationMessage(
					`"${oldKey}" was renamed to "${newKey}". Update ${affectedResources.length} note(s) with wikilinks pointing to the old name?`,
					'Update Links',
					'Skip'
				);

				if (answer !== 'Update Links') continue;

				for (const resource of affectedResources) {
					let content = fs.readFileSync(resource.uri.path, 'utf-8');
					for (const target of targets) {
						// Replace [[oldKey]] and [[oldKey|alias]]
						const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
						content = content.replace(
							new RegExp(`\\[\\[${escaped}(\\|[^\\]]*)?\\]\\]`, 'g'),
							(_match, alias) => `[[${newKey}${alias ?? ''}]]`
						);
					}
					fs.writeFileSync(resource.uri.path, content);
				}

				vscode.window.showInformationMessage(
					`Updated wikilinks in ${affectedResources.length} note(s).`
				);
			}
		})
	);
}

function basename(filePath: string): string {
	return filePath.replace(/\\/g, '/').split('/').pop() ?? filePath;
}
