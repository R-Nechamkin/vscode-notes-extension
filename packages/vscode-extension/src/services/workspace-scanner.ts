import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { Workspace } from '../core/model/workspace';
import { NoteURI } from '../core/model/uri';
import { parseMarkdown } from '../core/services/markdown-parser';
import { parseCanvas } from '../features/canvas/canvas-parser';

/**
 * Scans the workspace for markdown files and builds the notes Workspace model.
 * Watches for file changes to keep the model up to date.
 */
export function activateWorkspaceScanner(
  workspace: Workspace,
  scanRoots: string[]
): vscode.Disposable {
  const disposables: vscode.Disposable[] = [];

  for (const scanRoot of scanRoots) {
    scanDirectory(scanRoot, workspace);

    const mdPattern = new vscode.RelativePattern(scanRoot, '**/*.md');
    const mdWatcher = vscode.workspace.createFileSystemWatcher(mdPattern);
    mdWatcher.onDidCreate(uri => {
      loadFile(uri.fsPath, workspace);
    });
    mdWatcher.onDidChange(uri => {
      loadFile(uri.fsPath, workspace);
    });
    mdWatcher.onDidDelete(uri => {
      workspace.delete(NoteURI.file(uri.fsPath));
    });
    disposables.push(mdWatcher);

    const canvasPattern = new vscode.RelativePattern(scanRoot, '**/*.canvas');
    const canvasWatcher =
      vscode.workspace.createFileSystemWatcher(canvasPattern);
    canvasWatcher.onDidCreate(uri => {
      loadFile(uri.fsPath, workspace);
    });
    canvasWatcher.onDidChange(uri => {
      loadFile(uri.fsPath, workspace);
    });
    canvasWatcher.onDidDelete(uri => {
      workspace.delete(NoteURI.file(uri.fsPath));
    });
    disposables.push(canvasWatcher);
  }

  workspace.refresh();

  return vscode.Disposable.from(...disposables);
}

function scanDirectory(dir: string, workspace: Workspace): void {
  if (!fs.existsSync(dir)) return;

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      scanDirectory(fullPath, workspace);
    } else if (entry.name.endsWith('.md') || entry.name.endsWith('.canvas')) {
      loadFile(fullPath, workspace, false);
    }
  }
}

function loadFile(
  filePath: string,
  workspace: Workspace,
  emitChange = true
): void {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const uri = NoteURI.file(filePath);
    if (filePath.endsWith('.canvas')) {
      const canvasDoc = JSON.parse(content);
      const resource = parseCanvas(uri, canvasDoc);
      workspace.set(resource, emitChange);
    } else {
      const resource = parseMarkdown(uri, content);
      workspace.set(resource, emitChange);
    }
  } catch {
    // Skip files that can't be read or parsed
  }
}
