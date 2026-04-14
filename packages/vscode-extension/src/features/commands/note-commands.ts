import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import dayjs from 'dayjs';
import { Workspace } from '../../core/model';

export function activateCommands(
  context: vscode.ExtensionContext,
  getNotesRoot: () => string,
  workspace: Workspace
): void {
  // Open Note (quick-pick by title)
  context.subscriptions.push(
    vscode.commands.registerCommand('notes.openNote', async () => {
      const notesRoot = getNotesRoot();
      const resources = workspace.list();
      if (resources.length === 0) {
        vscode.window.showInformationMessage('No notes indexed yet.');
        return;
      }

      const items = resources
        .slice()
        .sort((a, b) => a.title.localeCompare(b.title))
        .map(r => ({
          label: r.title,
          description: path.relative(notesRoot, r.uri.path),
          filePath: r.uri.path,
        }));

      const picked = await vscode.window.showQuickPick(items, {
        placeHolder: 'Select a note to open',
        matchOnDescription: true,
      });

      if (!picked) return;

      const doc = await vscode.workspace.openTextDocument(picked.filePath);
      await vscode.window.showTextDocument(doc);
    })
  );

  // Create Note
  context.subscriptions.push(
    vscode.commands.registerCommand('notes.createNote', async () => {
      const notesRoot = getNotesRoot();
      const title = await vscode.window.showInputBox({
        prompt: 'Note title',
        placeHolder: 'My new note',
      });
      if (!title) return;

      const filename = title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.md';
      const filePath = path.join(notesRoot, filename);

      if (fs.existsSync(filePath)) {
        vscode.window.showWarningMessage(`Note "${filename}" already exists`);
        const doc = await vscode.workspace.openTextDocument(filePath);
        await vscode.window.showTextDocument(doc);
        return;
      }

      const date = dayjs().format('YYYY-MM-DD');
      const content = `---\ntitle: ${title}\ndate: ${date}\ntags: \n---\n\n# ${title}\n\n`;

      fs.writeFileSync(filePath, content);
      const doc = await vscode.workspace.openTextDocument(filePath);
      await vscode.window.showTextDocument(doc);
    })
  );

  // Open Daily Note
  context.subscriptions.push(
    vscode.commands.registerCommand('notes.openDailyNote', async () => {
      const notesRoot = getNotesRoot();
      const config = vscode.workspace.getConfiguration('notes');
      const dailyDir = config.get<string>('dailyNote.directory', 'daily');
      const filenameFormat = config.get<string>(
        'dailyNote.filenameFormat',
        'YYYY-MM-DD'
      );

      const dirPath = path.join(notesRoot, dailyDir);
      fs.mkdirSync(dirPath, { recursive: true });

      const filename = dayjs().format(filenameFormat) + '.md';
      const filePath = path.join(dirPath, filename);

      if (!fs.existsSync(filePath)) {
        const date = dayjs().format('YYYY-MM-DD');
        const title = dayjs().format('MMMM D, YYYY');
        const content = `---\ntitle: ${title}\ndate: ${date}\ntags: daily\n---\n\n# ${title}\n\n`;
        fs.writeFileSync(filePath, content);
      }

      const doc = await vscode.workspace.openTextDocument(filePath);
      await vscode.window.showTextDocument(doc);
    })
  );

  // Import Markdown File
  context.subscriptions.push(
    vscode.commands.registerCommand(
      'notes.importMarkdown',
      async (resourceUri?: vscode.Uri) => {
        const notesRoot = getNotesRoot();
        let sourceUri: vscode.Uri | undefined = resourceUri;

        if (!sourceUri) {
          const active = vscode.window.activeTextEditor;
          if (active && active.document.languageId === 'markdown') {
            sourceUri = active.document.uri;
          }
        }

        if (!sourceUri) {
          const picked = await vscode.window.showOpenDialog({
            canSelectMany: false,
            filters: { Markdown: ['md'] },
            title: 'Select a Markdown file to import into Notes',
          });
          if (!picked || picked.length === 0) return;
          sourceUri = picked[0];
        }

        const sourcePath = sourceUri.fsPath;
        if (!sourcePath.endsWith('.md')) {
          vscode.window.showErrorMessage(
            'Only .md files can be imported into notes.'
          );
          return;
        }

        const filename = path.basename(sourcePath);
        const destPath = path.join(notesRoot, filename);

        if (fs.existsSync(destPath)) {
          const overwrite = await vscode.window.showWarningMessage(
            `A note named "${filename}" already exists. Overwrite?`,
            { modal: true },
            'Overwrite'
          );
          if (overwrite !== 'Overwrite') return;
        }

        const content = fs.readFileSync(sourcePath, 'utf-8');
        fs.writeFileSync(destPath, content);
        fs.unlinkSync(sourcePath);

        const doc = await vscode.workspace.openTextDocument(destPath);
        await vscode.window.showTextDocument(doc);
        vscode.window.showInformationMessage(
          `Imported "${filename}" into notes.`
        );
      }
    )
  );

  // Show Graph (placeholder)
  context.subscriptions.push(
    vscode.commands.registerCommand('notes.showGraph', () => {
      vscode.window.showInformationMessage('Notes: Graph view coming soon');
    })
  );

  // New Canvas
  context.subscriptions.push(
    vscode.commands.registerCommand('notes.newCanvas', async () => {
      const notesRoot = getNotesRoot();
      const name = await vscode.window.showInputBox({
        prompt: 'Canvas name',
        placeHolder: 'my-canvas',
      });
      if (!name) return;

      const filename =
        name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.canvas';
      const filePath = path.join(notesRoot, filename);

      if (fs.existsSync(filePath)) {
        const doc = await vscode.workspace.openTextDocument(filePath);
        await vscode.window.showTextDocument(doc);
        return;
      }

      const empty = JSON.stringify({ nodes: [], edges: [] }, null, 2);
      fs.writeFileSync(filePath, empty);

      const doc = await vscode.workspace.openTextDocument(filePath);
      await vscode.window.showTextDocument(doc);
    })
  );
}
