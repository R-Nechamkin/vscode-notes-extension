import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import * as vscode from "vscode";
import { Notes } from "@notes/core";
import { activateBranchWatcher } from "./features/branch-watcher";
import { activateWorkspaceScanner } from "./services/workspace-scanner";
import { activateCommands } from "./features/note-commands";
import { ConnectionsProvider } from "./features/panels/connections-panel";
import { NotesListProvider } from "./features/panels/notes-list-panel";
import { TagsProvider } from "./features/panels/tags-panel";
import { OrphansProvider } from "./features/panels/orphans-panel";
import { CrossBranchSearchPanel } from "./features/panels/cross-branch-search-panel";
import { CanvasEditorProvider } from "./features/canvas/canvas-provider";
import { activateGraphPanel } from "./features/graph/graph-panel";
import { WikilinkCompletionProvider } from "./features/completion/wikilink-completion";
import { activateLinkRenameSync } from "./features/rename/link-rename-sync";
import { NotesWorkspaceSymbolProvider, NotesDocumentSymbolProvider } from "./features/symbols/notes-symbols";
import { activateMarkdownPreview } from "./features/preview/markdown-preview";

export function activate(context: vscode.ExtensionContext) {
	const config = vscode.workspace.getConfiguration("notes");
	let ctx = resolveWorkspaceContext(config);

	if (!ctx) {
		return;
	}

	const notes = new Notes({
		projectPath: ctx.projectPath,
		shadowPath: ctx.shadowPath,
		defaultBranch: config.get<string>("shadowRepo.defaultBranch", "main"),
		syncMode: "branch-mirror",
	});

	const vault = notes.vault;
	const connectionsProvider = new ConnectionsProvider(vault);
	const tagsProvider = new TagsProvider(vault);
	const notesListProvider = new NotesListProvider(vault);
	const orphansProvider = new OrphansProvider(vault);
	const crossBranchSearchPanel = new CrossBranchSearchPanel(() => notes);

	context.subscriptions.push(
		connectionsProvider,
		tagsProvider,
		notesListProvider,
		orphansProvider,
		crossBranchSearchPanel,
		vscode.window.registerTreeDataProvider("notes.connections", connectionsProvider),
		vscode.window.registerTreeDataProvider("notes.tags", tagsProvider),
		vscode.window.registerTreeDataProvider("notes.notesList", notesListProvider),
		vscode.window.registerTreeDataProvider("notes.orphans", orphansProvider),
		vscode.window.registerWebviewViewProvider(CrossBranchSearchPanel.viewId, crossBranchSearchPanel)
	);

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
		vault.clear(false);
		scannerDisposable = activateWorkspaceScanner(vault, getScannerRoots(ctx!.projectPath, ctx!.shadowPath));
	};

	const initializeNotesWorkspace = () => {
		try {
			notes.init();

			ensureShadowWorkspaceFolder(ctx!.projectPath, ctx!.shadowPath);
			restartScanner();
			notes.sync();
		} catch (error) {
			vscode.window.showErrorMessage(
				`Notes: ${getErrorMessage(error, "failed to initialize the notes workspace")}`
			);
		}
	};

	const startBranchWatcher = () => {
		branchWatcherDisposable?.dispose();
		branchWatcherDisposable = activateBranchWatcher(notes, ctx!.projectPath, restartScanner);
	};

	const initializeOrPrompt = () => {
		if (!notes.isInitialized()) {
			const initAction = "Initialize";
			vscode.window
				.showInformationMessage(
					`Notes: No notes repo found for "${ctx!.projectPath}". Initialize one?`,
					initAction
				)
				.then(selection => {
					if (selection === initAction) {
						initializeNotesWorkspace();
						startBranchWatcher();
						vscode.window.showInformationMessage(`Notes: Initialized at ${ctx!.shadowPath}`);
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
			if (!doc.uri.fsPath.endsWith(".md")) return;

			const currentConfig = vscode.workspace.getConfiguration("notes");
			if (!currentConfig.get<boolean>("shadowRepo.autoCommitOnSave", false)) return;

			notes.autoCommit(`auto: save ${path.basename(doc.uri.fsPath)}`);
		})
	);

	activateCommands(context, () => notes);
	context.subscriptions.push(CanvasEditorProvider.register(context, vault));

	// Graph panel (replaces the placeholder showGraph command registered inside activateCommands)
	activateGraphPanel(context, vault);

	// Wikilink completion
	context.subscriptions.push(
		vscode.languages.registerCompletionItemProvider(
			"markdown",
			new WikilinkCompletionProvider(vault),
			"[" // trigger on second [ after the first
		)
	);

	// Link rename sync
	activateLinkRenameSync(context, notes, () => ctx!.shadowPath);

	// Workspace + document symbol search
	context.subscriptions.push(
		vscode.languages.registerWorkspaceSymbolProvider(new NotesWorkspaceSymbolProvider(vault)),
		vscode.languages.registerDocumentSymbolProvider("markdown", new NotesDocumentSymbolProvider(vault))
	);

	// Markdown preview enhancements (hover, definition, code lens)
	activateMarkdownPreview(context, vault);

	// Focus connections panel command (used by code lens)
	context.subscriptions.push(
		vscode.commands.registerCommand("notes.connections.focus", () => {
			vscode.commands.executeCommand("workbench.view.extension.notes-explorer");
		})
	);
}

export function deactivate() {}

interface NotesVaultContext {
	projectPath: string;
	shadowPath: string;
}

function resolveWorkspaceContext(config: vscode.WorkspaceConfiguration): NotesVaultContext | null {
	const workspaceFolders = vscode.workspace.workspaceFolders;
	if (!workspaceFolders || workspaceFolders.length === 0) {
		return null;
	}

	const configuredShadowPath = config.get<string>("shadowRepo.path", "");
	const defaultProjectPath = path.join(os.homedir(), "web-dev/repos/website");
	const projectPath = config.get<string>("projectPath", "") || defaultProjectPath;

	return {
		projectPath,
		shadowPath: configuredShadowPath || defaultShadowPath(projectPath),
	};
}

function defaultShadowPath(projectPath: string): string {
	const projectName = path.basename(projectPath);
	const homeDir = process.env.HOME ?? process.env.USERPROFILE ?? "";
	return path.join(homeDir, ".notes", projectName);
}

function ensureShadowWorkspaceFolder(projectPath: string, shadowPath: string): void {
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
	const config = vscode.workspace.getConfiguration("notes");
	const panelScope = config.get<string>("panels.scope", "notes");

	if (panelScope === "workspace") {
		const workspaceRoots = (vscode.workspace.workspaceFolders ?? []).map(folder => folder.uri.fsPath);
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
