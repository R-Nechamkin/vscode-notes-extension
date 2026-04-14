import * as vscode from 'vscode';
import { Workspace } from './core/model/workspace';
import { ShadowRepo, resolveShadowPath } from './services/shadow-repo';
import { activateBranchWatcher } from './features/branch-watcher';
import { activateWorkspaceScanner } from './services/workspace-scanner';
import { activateCommands } from './features/commands/note-commands';
import { ConnectionsProvider } from './features/panels/connections-panel';

export function activate(context: vscode.ExtensionContext) {
  const config = vscode.workspace.getConfiguration('notes');
  const workspaceFolders = vscode.workspace.workspaceFolders;

  if (!workspaceFolders || workspaceFolders.length === 0) {
    return;
  }

  const projectPath = workspaceFolders[0].uri.fsPath;
  const configuredPath = config.get<string>('shadowRepo.path', '');
  const shadowPath = resolveShadowPath(projectPath, configuredPath || undefined);

  // Initialize shadow repo
  const shadowRepo = new ShadowRepo({
    projectPath,
    shadowPath,
    syncMode: 'branch-mirror',
  });

  // Initialize on first activation if not already set up
  if (!shadowRepo.isInitialized()) {
    const initAction = 'Initialize';
    vscode.window.showInformationMessage(
      `Notes: No notes repo found for "${projectPath}". Initialize one?`,
      initAction
    ).then(selection => {
      if (selection === initAction) {
        shadowRepo.init();
        shadowRepo.sync();
        vscode.window.showInformationMessage(`Notes: Initialized at ${shadowPath}`);
      }
    });
  } else {
    // Sync branch on activation
    shadowRepo.sync();
  }

  // Core workspace model
  const workspace = new Workspace();

  // Activate features
  context.subscriptions.push(
    activateBranchWatcher(context, shadowRepo)
  );

  if (shadowRepo.isInitialized()) {
    context.subscriptions.push(
      activateWorkspaceScanner(context, workspace, shadowPath)
    );
  }

  activateCommands(context, shadowPath);

  // Register tree views
  const connectionsProvider = new ConnectionsProvider(workspace);
  vscode.window.registerTreeDataProvider('notes.connections', connectionsProvider);
}

export function deactivate() {}
