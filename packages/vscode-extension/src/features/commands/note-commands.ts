import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import dayjs from 'dayjs';

export function activateCommands(
  context: vscode.ExtensionContext,
  notesRoot: string
): void {
  // Create Note
  context.subscriptions.push(
    vscode.commands.registerCommand('notes.createNote', async () => {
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
      const config = vscode.workspace.getConfiguration('notes');
      const dailyDir = config.get<string>('dailyNote.directory', 'daily');
      const filenameFormat = config.get<string>('dailyNote.filenameFormat', 'YYYY-MM-DD');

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

  // Show Graph (placeholder)
  context.subscriptions.push(
    vscode.commands.registerCommand('notes.showGraph', () => {
      vscode.window.showInformationMessage('Notes: Graph view coming soon');
    })
  );
}
