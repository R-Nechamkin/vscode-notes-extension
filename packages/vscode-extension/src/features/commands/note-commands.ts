import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import dayjs from 'dayjs';
import { Workspace } from '../../core/model';
import { ShadowRepo } from '../../services/shadow-repo';
import type {
  CanvasDocument,
  CanvasTextNode,
  CanvasFileNode,
} from '../canvas/canvas-types';

export function activateCommands(
  context: vscode.ExtensionContext,
  getNotesRoot: () => string,
  workspace: Workspace,
  shadowRepo: ShadowRepo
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

  // Canvas Explode — write each text node as an individual .md file
  context.subscriptions.push(
    vscode.commands.registerCommand(
      'notes.canvasExplode',
      async (resourceUri?: vscode.Uri) => {
        const notesRoot = getNotesRoot();

        let canvasPath: string | undefined;
        if (resourceUri?.fsPath.endsWith('.canvas')) {
          canvasPath = resourceUri.fsPath;
        } else if (
          vscode.window.activeTextEditor?.document.uri.fsPath.endsWith(
            '.canvas'
          )
        ) {
          canvasPath = vscode.window.activeTextEditor.document.uri.fsPath;
        } else {
          const picked = await vscode.window.showOpenDialog({
            canSelectMany: false,
            defaultUri: vscode.Uri.file(notesRoot),
            filters: { Canvas: ['canvas'] },
            title: 'Select a canvas to explode',
          });
          if (!picked || picked.length === 0) return;
          canvasPath = picked[0].fsPath;
        }

        let canvas: CanvasDocument;
        try {
          canvas = JSON.parse(
            fs.readFileSync(canvasPath, 'utf-8')
          ) as CanvasDocument;
        } catch {
          vscode.window.showErrorMessage('Notes: Failed to parse canvas file.');
          return;
        }

        const textNodes = (canvas.nodes ?? []).filter(
          (n): n is CanvasTextNode => n.type === 'text'
        );

        if (textNodes.length === 0) {
          vscode.window.showInformationMessage(
            'Notes: No text nodes found in canvas to explode.'
          );
          return;
        }

        const destDir = path.join(
          notesRoot,
          path.basename(canvasPath, '.canvas')
        );
        fs.mkdirSync(destDir, { recursive: true });

        let created = 0;
        for (const node of textNodes) {
          const headingMatch = node.text.match(/^#\s+(.+)$/m);
          const firstLine = node.text.split('\n')[0].slice(0, 60).trim();
          const title = headingMatch ? headingMatch[1].trim() : firstLine;
          const slug =
            title
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-+|-+$/g, '') || node.id;
          const destPath = path.join(destDir, slug + '.md');
          if (!fs.existsSync(destPath)) {
            const date = dayjs().format('YYYY-MM-DD');
            const body = headingMatch
              ? node.text
              : `# ${title}\n\n${node.text}`;
            fs.writeFileSync(
              destPath,
              `---\ntitle: ${title}\ndate: ${date}\n---\n\n${body}`
            );
            created++;
          }
        }

        vscode.window.showInformationMessage(
          `Notes: Created ${created} note(s) in ${path.relative(notesRoot, destDir)}/`
        );
      }
    )
  );

  // Canvas Collect — gather selected notes into a new canvas
  context.subscriptions.push(
    vscode.commands.registerCommand('notes.canvasCollect', async () => {
      const notesRoot = getNotesRoot();
      const resources = workspace
        .list()
        .filter(r => r.uri.path.endsWith('.md'));

      if (resources.length === 0) {
        vscode.window.showInformationMessage('Notes: No notes indexed yet.');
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

      const selected = await vscode.window.showQuickPick(items, {
        placeHolder: 'Select notes to collect into a new canvas',
        canPickMany: true,
        matchOnDescription: true,
      });

      if (!selected || selected.length === 0) return;

      const canvasName = await vscode.window.showInputBox({
        prompt: 'Canvas name',
        placeHolder: 'my-collection',
      });
      if (!canvasName) return;

      const filename =
        canvasName.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.canvas';
      const canvasPath = path.join(notesRoot, filename);

      if (fs.existsSync(canvasPath)) {
        const overwrite = await vscode.window.showWarningMessage(
          `"${filename}" already exists. Overwrite?`,
          { modal: true },
          'Overwrite'
        );
        if (overwrite !== 'Overwrite') return;
      }

      const COL_COUNT = 3;
      const NODE_W = 300;
      const NODE_H = 200;
      const GAP = 40;

      const nodes: CanvasFileNode[] = selected.map((item, i) => ({
        id: `node-${i}`,
        type: 'file' as const,
        file: path.relative(notesRoot, item.filePath),
        x: (i % COL_COUNT) * (NODE_W + GAP),
        y: Math.floor(i / COL_COUNT) * (NODE_H + GAP),
        width: NODE_W,
        height: NODE_H,
      }));

      const canvasDoc: CanvasDocument = { nodes, edges: [] };
      fs.writeFileSync(canvasPath, JSON.stringify(canvasDoc, null, 2));

      const doc = await vscode.workspace.openTextDocument(canvasPath);
      await vscode.window.showTextDocument(doc);
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('notes.commit', async () => {
      if (!shadowRepo.isInitialized()) {
        vscode.window.showErrorMessage(
          'Notes: Not initialized. Run Notes: Initialize first.'
        );
        return;
      }

      const message = await vscode.window.showInputBox({
        prompt: 'Commit message (optional)',
        placeHolder: 'Leave blank for auto-generated message',
      });

      if (message === undefined) return;

      const committed = shadowRepo.autoCommit(message || undefined);

      if (committed) {
        vscode.window.showInformationMessage('Notes: Committed.');
      } else {
        vscode.window.showInformationMessage('Notes: Nothing to commit.');
      }
    })
  );

  // Delete Note
  context.subscriptions.push(
    vscode.commands.registerCommand(
      'notes.deleteNote',
      async (item?: { resourceUri?: vscode.Uri }) => {
        const notesRoot = getNotesRoot();
        let filePath: string | undefined;

        if (item?.resourceUri?.fsPath) {
          filePath = item.resourceUri.fsPath;
        } else {
          const resources = workspace
            .list()
            .filter(r => r.uri.path.endsWith('.md'));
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
            placeHolder: 'Select a note to delete',
            matchOnDescription: true,
          });
          if (!picked) return;
          filePath = picked.filePath;
        }

        const filename = path.basename(filePath);
        const confirm = await vscode.window.showWarningMessage(
          `Delete "${filename}"? This cannot be undone.`,
          { modal: true },
          'Delete'
        );
        if (confirm !== 'Delete') return;

        for (const tabGroup of vscode.window.tabGroups.all) {
          for (const tab of tabGroup.tabs) {
            const input = tab.input as { uri?: vscode.Uri } | undefined;
            if (input?.uri?.fsPath === filePath) {
              await vscode.window.tabGroups.close(tab);
            }
          }
        }

        fs.unlinkSync(filePath);
        vscode.window.showInformationMessage(`Deleted "${filename}".`);
      }
    )
  );
}
