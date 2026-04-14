import * as vscode from 'vscode';
import * as path from 'path';
import { ShadowRepo, resolveShadowPath } from '../services/shadow-repo';

/**
 * Watches the main project's .git/HEAD for branch changes
 * and triggers shadow repo sync automatically.
 */
export function activateBranchWatcher(
  context: vscode.ExtensionContext,
  shadowRepo: ShadowRepo
): vscode.Disposable {
  const disposables: vscode.Disposable[] = [];

  // Watch .git/HEAD for branch changes
  const workspaceFolders = vscode.workspace.workspaceFolders;
  if (!workspaceFolders) return vscode.Disposable.from();

  for (const folder of workspaceFolders) {
    const gitHeadPattern = new vscode.RelativePattern(folder, '.git/HEAD');
    const watcher = vscode.workspace.createFileSystemWatcher(gitHeadPattern);

    watcher.onDidChange(() => {
      const config = vscode.workspace.getConfiguration('notes');
      if (!config.get<boolean>('shadowRepo.autoSync', true)) return;

      const result = shadowRepo.sync();
      if (result.switched) {
        vscode.window.showInformationMessage(
          `Notes: switched to branch "${result.to}"`
        );
        updateStatusBar(statusBarItem, shadowRepo);
      }
    });

    disposables.push(watcher);
  }

  // Status bar item showing current notes branch
  const statusBarItem = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Left,
    50
  );
  statusBarItem.command = 'notes.syncBranch';
  updateStatusBar(statusBarItem, shadowRepo);
  statusBarItem.show();
  disposables.push(statusBarItem);

  // Register sync command
  const syncCmd = vscode.commands.registerCommand('notes.syncBranch', () => {
    const result = shadowRepo.sync();
    if (result.switched) {
      vscode.window.showInformationMessage(
        `Notes: switched from "${result.from}" to "${result.to}"`
      );
    } else {
      vscode.window.showInformationMessage(
        `Notes: already on branch "${result.to ?? 'unknown'}"`
      );
    }
    updateStatusBar(statusBarItem, shadowRepo);
  });
  disposables.push(syncCmd);

  return vscode.Disposable.from(...disposables);
}

function updateStatusBar(item: vscode.StatusBarItem, shadowRepo: ShadowRepo): void {
  const branch = shadowRepo.getShadowBranch();
  if (branch) {
    item.text = `$(notebook) ${branch}`;
    item.tooltip = `Notes branch: ${branch} (click to sync)`;
  } else {
    item.text = '$(notebook) Notes: not initialized';
    item.tooltip = 'Click to initialize notes';
  }
}
