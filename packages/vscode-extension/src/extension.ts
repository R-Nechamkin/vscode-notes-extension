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
import { OrphansProvider } from './features/panels/orphans-panel';
import { CanvasEditorProvider } from './features/canvas/canvas-provider';
import { activateGraphPanel } from './features/graph/graph-panel';
import { WikilinkCompletionProvider } from './features/completion/wikilink-completion';
import { activateLinkRenameSync } from './features/rename/link-rename-sync';
import {
  NotesWorkspaceSymbolProvider,
  NotesDocumentSymbolProvider,
} from './features/symbols/notes-symbols';
import { activateMarkdownPreview } from './features/preview/markdown-preview';

// TODO: make this dynamic once multi-root workspace detection is reliable
const ACTIVE_PROJECT_PATH = '/home/rnechamk/web-dev/repos/website';

export function activate(context: vscode.ExtensionContext) {
  const config = vscode.workspace.getConfiguration('notes');
  let ctx = resolveWorkspaceContext(config);

  if (!ctx) {
    return;
  }

  const workspace = new Workspace();
  const connectionsProvider = new ConnectionsProvider(workspace);
  const tagsProvider = new TagsProvider(workspace);
  const notesListProvider = new NotesListProvider(workspace);
  const orphansProvider = new OrphansProvider(workspace);

  context.subscriptions.push(
    connectionsProvider,
    tagsProvider,
    notesListProvider,
    orphansProvider,
    vscode.window.registerTreeDataProvider(
      'notes.connections',
      connectionsProvider
    ),
    vscode.window.registerTreeDataProvider('notes.tags', tagsProvider),
    vscode.window.registerTreeDataProvider(
      'notes.notesList',
      notesListProvider
    ),
    vscode.window.registerTreeDataProvider('notes.orphans', orphansProvider)
  );

  let shadowRepo = new ShadowRepo({
    projectPath: ctx.projectPath,
    shadowPath: ctx.shadowPath,
    syncMode: 'branch-mirror',
    defaultBranch: config.get<string>('shadowRepo.defaultBranch', 'main'),
  });

  let scannerDisposable: vscode.Disposable | undefined;
  let branchWatcherDisposable: vscode.Disposable | undefined;

  context.subscriptions.push({
    dispose: () => {
      scannerDisposable?.dispose();
      branchWatcherDisposable?.dispose();
    },
  });

  const restartScanner = () => {
    scannerDisposable?.dispose();
    workspace.clear(false);
    scannerDisposable = activateWorkspaceScanner(
      workspace,
      getScannerRoots(ctx!.projectPath, ctx!.shadowPath)
    );
  };

  const initializeNotesWorkspace = () => {
    try {
      if (!shadowRepo.isInitialized()) {
        shadowRepo.init();
      }

      ensureShadowWorkspaceFolder(ctx!.projectPath, ctx!.shadowPath);
      restartScanner();
      shadowRepo.sync();
    } catch (error) {
      vscode.window.showErrorMessage(
        `Notes: ${getErrorMessage(error, 'failed to initialize the notes workspace')}`
      );
    }
  };

  const startBranchWatcher = () => {
    branchWatcherDisposable?.dispose();
    branchWatcherDisposable = activateBranchWatcher(
      shadowRepo,
      ctx!.projectPath,
      restartScanner
    );
  };

  const initializeOrPrompt = () => {
    if (!shadowRepo.isInitialized()) {
      const initAction = 'Initialize';
      vscode.window
        .showInformationMessage(
          `Notes: No notes repo found for "${ctx!.projectPath}". Initialize one?`,
          initAction
        )
        .then(selection => {
          if (selection === initAction) {
            initializeNotesWorkspace();
            startBranchWatcher();
            vscode.window.showInformationMessage(
              `Notes: Initialized at ${ctx!.shadowPath}`
            );
          }
        });
    } else {
      initializeNotesWorkspace();
      startBranchWatcher();
    }
  };

  initializeOrPrompt();

  context.subscriptions.push(
    vscode.workspace.onDidSaveTextDocument(doc => {
      if (!doc.uri.fsPath.startsWith(ctx!.shadowPath)) return;
      if (!doc.uri.fsPath.endsWith('.md')) return;

      const currentConfig = vscode.workspace.getConfiguration('notes');
      if (!currentConfig.get<boolean>('shadowRepo.autoCommitOnSave', false))
        return;

      shadowRepo.autoCommit(`auto: save ${path.basename(doc.uri.fsPath)}`);
    })
  );

  activateCommands(context, () => ctx!.shadowPath, workspace, shadowRepo);
  context.subscriptions.push(CanvasEditorProvider.register(context, workspace));

  // Graph panel (replaces the placeholder showGraph command registered inside activateCommands)
  activateGraphPanel(context, workspace);

  // Wikilink completion
  context.subscriptions.push(
    vscode.languages.registerCompletionItemProvider(
      'markdown',
      new WikilinkCompletionProvider(workspace),
      '[' // trigger on second [ after the first
    )
  );

  // Link rename sync
  activateLinkRenameSync(context, workspace, () => ctx!.shadowPath);

  // Workspace + document symbol search
  context.subscriptions.push(
    vscode.languages.registerWorkspaceSymbolProvider(
      new NotesWorkspaceSymbolProvider(workspace)
    ),
    vscode.languages.registerDocumentSymbolProvider(
      'markdown',
      new NotesDocumentSymbolProvider(workspace)
    )
  );

  // Markdown preview enhancements (hover, definition, code lens)
  activateMarkdownPreview(context, workspace);

  // Focus connections panel command (used by code lens)
  context.subscriptions.push(
    vscode.commands.registerCommand('notes.connections.focus', () => {
      vscode.commands.executeCommand('workbench.view.extension.notes-explorer');
    })
  );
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

  return {
    projectPath: ACTIVE_PROJECT_PATH,
    shadowPath: resolveShadowPath(
      ACTIVE_PROJECT_PATH,
      configuredShadowPath || undefined
    ),
  };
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
