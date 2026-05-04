import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";

/**
 * Watches the notes root for image files created outside the images/ folder
 * and automatically moves them into images/, updating any open editor references.
 */
export function activateImageAutoMove(notesRoot: string): vscode.Disposable {
	const pattern = new vscode.RelativePattern(notesRoot, "**/*.{png,jpg,jpeg,gif,webp,svg}");
	const watcher = vscode.workspace.createFileSystemWatcher(pattern);

	watcher.onDidCreate(uri => {
		const filePath = uri.fsPath;
		const imagesDir = path.join(notesRoot, "images");

		// Skip files already inside images/
		const normalizedImages = path.normalize(imagesDir);
		if (filePath.startsWith(normalizedImages + path.sep) || path.normalize(filePath) === normalizedImages) {
			return;
		}

		fs.mkdirSync(imagesDir, { recursive: true });

		const filename = path.basename(filePath);
		const destPath = uniqueDestPath(path.join(imagesDir, filename));

		try {
			fs.renameSync(filePath, destPath);
		} catch {
			// Cross-device move: fall back to copy + delete
			fs.copyFileSync(filePath, destPath);
			fs.unlinkSync(filePath);
		}

		updateOpenEditorReferences(filePath, destPath);
	});

	return watcher;
}

function uniqueDestPath(destPath: string): string {
	if (!fs.existsSync(destPath)) return destPath;
	const ext = path.extname(destPath);
	const base = path.basename(destPath, ext);
	const dir = path.dirname(destPath);
	let i = 1;
	while (true) {
		const candidate = path.join(dir, `${base}-${i}${ext}`);
		if (!fs.existsSync(candidate)) return candidate;
		i++;
	}
}

function updateOpenEditorReferences(oldPath: string, newPath: string): void {
	const oldFilename = path.basename(oldPath);

	for (const editor of vscode.window.visibleTextEditors) {
		const docPath = editor.document.uri.fsPath;
		if (!docPath.endsWith(".md")) continue;

		const docDir = path.dirname(docPath);
		const oldRel = path.relative(docDir, oldPath).split(path.sep).join("/");
		const newRel = path.relative(docDir, newPath).split(path.sep).join("/");

		const content = editor.document.getText();
		let updated = content;

		// Replace relative path references, e.g. ![](image.png) or ![](../image.png)
		updated = updated.split(`](${oldRel})`).join(`](${newRel})`);

		// Replace bare filename references if different from oldRel
		if (oldRel !== oldFilename) {
			updated = updated.split(`](${oldFilename})`).join(`](${newRel})`);
		}

		if (updated !== content) {
			const edit = new vscode.WorkspaceEdit();
			edit.replace(
				editor.document.uri,
				new vscode.Range(editor.document.positionAt(0), editor.document.positionAt(content.length)),
				updated
			);
			vscode.workspace.applyEdit(edit);
		}
	}
}
