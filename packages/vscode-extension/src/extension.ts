import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { Workspace } from './core/model/workspace';
import { ShadowRepo, resolveShadowPath } from './services/shadow-repo';
import { activateBranchWatcher } from './features/branch-watcher';
import { activateWorkspaceScanner } from './services/workspace-scanner';
import { activateCommands } from './features/commands/note-commands';
import { ConnectionsProvider } from './features/panels/connections-panel';
import { NotesListProvider } from './features/panels/notes-list-panel';
import { TagsProvider } from './features/panels/tags-panel';
import { CanvasEditorProvider } from './features/canvas/canvas-provider';

export function activate(context: vscode.ExtensionContext) {
  const config = vscode.workspace.getConfiguration('notes');
  const workspaceContext = resolveWorkspaceContext(config);

  if (!workspaceContext) {
    return;
  }

  const { projectPath, shadowPath } = workspaceContext;

  const workspace = new Workspace();
  const connectionsProvider = new ConnectionsProvider(workspace);
  const tagsProvider = new TagsProvider(workspace);
  const notesListProvider = new NotesListProvider(workspace);

  context.subscriptions.push(
    connectionsProvider,
    tagsProvider,
    notesListProvider,
    vscode.window.registerTreeDataProvider(
      'notes.connections',
      connectionsProvider
    ),
    vscode.window.registerTreeDataProvider('notes.tags', tagsProvider),
    vscode.window.registerTreeDataProvider('notes.notesList', notesListProvider)
  );

  const shadowRepo = new ShadowRepo({
    projectPath,
    shadowPath,
    syncMode: 'branch-mirror',
    defaultBranch: config.get<string>('shadowRepo.defaultBranch', 'main'),
  });

  let scannerDisposable: vscode.Disposable | undefined;

  const restartScanner = () => {
    scannerDisposable?.dispose();
    workspace.clear(false);
    scannerDisposable = activateWorkspaceScanner(
      workspace,
      getScannerRoots(projectPath, shadowPath)
    );
  };

  context.subscriptions.push({
    dispose: () => {
      scannerDisposable?.dispose();
    },
  });

  const initializeNotesWorkspace = () => {
    try {
      if (!shadowRepo.isInitialized()) {
        shadowRepo.init();
      }

      ensureShadowWorkspaceFolder(projectPath, shadowPath);
      restartScanner();
      shadowRepo.sync();
    } catch (error) {
      vscode.window.showErrorMessage(
        `Notes: ${getErrorMessage(error, 'failed to initialize the notes workspace')}`
      );
    }
  };

  if (!shadowRepo.isInitialized()) {
    const initAction = 'Initialize';
    vscode.window
      .showInformationMessage(
        `Notes: No notes repo found for "${projectPath}". Initialize one?`,
        initAction
      )
      .then(selection => {
        if (selection === initAction) {
          initializeNotesWorkspace();
          vscode.window.showInformationMessage(
            `Notes: Initialized at ${shadowPath}`
          );
        }
      });
  } else {
    initializeNotesWorkspace();
  }

  context.subscriptions.push(
    activateBranchWatcher(shadowRepo, projectPath, restartScanner)
  );

  context.subscriptions.push(
    vscode.workspace.onDidSaveTextDocument(doc => {
      if (!doc.uri.fsPath.startsWith(shadowPath)) return;
      if (!doc.uri.fsPath.endsWith('.md')) return;

      const currentConfig = vscode.workspace.getConfiguration('notes');
      if (!currentConfig.get<boolean>('shadowRepo.autoCommitOnSave', false))
        return;

      shadowRepo.autoCommit(`auto: save ${path.basename(doc.uri.fsPath)}`);
    })
  );

  activateCommands(context, shadowPath, workspace);
  context.subscriptions.push(CanvasEditorProvider.register(context, workspace));
}

export function deactivate() {}

interface NotesWorkspaceContext {
  projectPath: string;
  shadowPath: string;
}

function resolveWorkspaceContext(
  config: vscode.WorkspaceConfiguration
): NotesWorkspaceContext | null {
  const workspaceFolders = vscode.workspace.workspaceFolders;
  if (!workspaceFolders || workspaceFolders.length === 0) {
    return null;
  }

  const configuredShadowPath = config.get<string>('shadowRepo.path', '');
  const detectedShadowFolder = workspaceFolders.find(folder =>
    isShadowRepoRoot(folder.uri.fsPath)
  );

  if (detectedShadowFolder) {
    const shadowPath = detectedShadowFolder.uri.fsPath;
    const shadowConfig = readShadowRepoConfig(shadowPath);
    const projectPath = shadowConfig?.projectPath;

    if (projectPath) {
      return { projectPath, shadowPath };
    }
  }

  const projectFolder =
    workspaceFolders.find(folder => !isShadowRepoRoot(folder.uri.fsPath)) ??
    workspaceFolders[0];

  return {
    projectPath: projectFolder.uri.fsPath,
    shadowPath: resolveShadowPath(
      projectFolder.uri.fsPath,
      configuredShadowPath || undefined
    ),
  };
}

function readShadowRepoConfig(
  shadowPath: string
): { projectPath?: string } | null {
  const configPath = path.join(shadowPath, '.notes-config.json');
  if (!fs.existsSync(configPath)) {
    return null;
  }

  try {
    return JSON.parse(fs.readFileSync(configPath, 'utf-8')) as {
      projectPath?: string;
    };
  } catch {
    return null;
  }
}

function isShadowRepoRoot(folderPath: string): boolean {
  return fs.existsSync(path.join(folderPath, '.notes-config.json'));
}

function ensureShadowWorkspaceFolder(
  projectPath: string,
  shadowPath: string
): void {
  const workspaceFolders = vscode.workspace.workspaceFolders ?? [];
  if (workspaceFolders.some(folder => folder.uri.fsPath === shadowPath)) {
    return;
  }

  vscode.workspace.updateWorkspaceFolders(workspaceFolders.length, 0, {
    uri: vscode.Uri.file(shadowPath),
    name: `${path.basename(projectPath)} Notes`,
  });
}

function getScannerRoots(projectPath: string, shadowPath: string): string[] {
  const config = vscode.workspace.getConfiguration('notes');
  const panelScope = config.get<string>('panels.scope', 'notes');

  if (panelScope === 'workspace') {
    const workspaceRoots = (vscode.workspace.workspaceFolders ?? []).map(
      folder => folder.uri.fsPath
    );
    return Array.from(new Set([...workspaceRoots, projectPath, shadowPath]));
  }

  return [shadowPath];
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}
