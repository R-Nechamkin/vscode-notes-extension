import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import * as vscode from "vscode";
import { Notes, NoteURI } from "@notes/core";
import { activateBranchWatcher } from "./features/branch-watcher";
import { VaultScanner } from "./services/vault-scanner";
import { activateCommands } from "./features/note-commands";
import { ConnectionsProvider } from "./features/panels/connections-panel";
import { NotesListPanel } from "./features/panels/notes-list-panel";
import { TagsProvider } from "./features/panels/tags-panel";
import { CrossBranchSearchPanel } from "./features/panels/cross-branch-search-panel";
import { CanvasEditorProvider } from "./features/canvas/canvas-provider";
import { activateGraphPanel } from "./features/graph/graph-panel";
import { WikilinkCompletionProvider } from "./features/completion/wikilink-completion";
import { activateLinkRenameSync } from "./features/rename/link-rename-sync";
import { NotesWorkspaceSymbolProvider, NotesDocumentSymbolProvider } from "./features/symbols/notes-symbols";
import { activateMarkdownPreview } from "./features/preview/markdown-preview";
import { activateImageAutoMove } from "./features/image-auto-move";

export function activate(context: vscode.ExtensionContext) {
	console.log("[Notes] Activating extension...");
	const config = vscode.workspace.getConfiguration("notes");
	let ctx = resolveWorkspaceContext(config);

	if (!ctx) {
		return;
	}

	const panelScope = config.get<string>("panels.scope", "notes");

	const notes = new Notes({
		projectPath: ctx.projectPath,
		shadowPath: ctx.shadowPath,
		enableCache: true,
		defaultBranch: config.get<string>("shadowRepo.defaultBranch", "main"),
		syncMode: "branch-mirror",
		global: { path: path.join(os.homedir(), ".notes", "_global") },
		workspace: panelScope === "workspace" ? { path: ctx.projectPath } : undefined,
	});
	vscode.commands.executeCommand(
		"setContext",
		"notes.workspaceScope",
		panelScope === "workspace" ? "enabled" : "disabled"
	);

	const globalDisplay = config.get<string>("globalNotes.display", "separate");
	vscode.commands.executeCommand("setContext", "notes.globalDisplay", globalDisplay);

	const mainVault = notes.vault;
	const connectionsProvider = new ConnectionsProvider(notes.combinedVault);
	const tagsProvider = new TagsProvider(notes.combinedVault);
	const notesListProvider = new NotesListPanel(mainVault, {
		...(globalDisplay === "merged" ? { secondary: { vault: notes.globalVault!, label: "Global Notes" } } : {}),
		onImport: srcPath => notes.globalVault?.delete(NoteURI.file(srcPath)),
	});
	const crossBranchSearchPanel = new CrossBranchSearchPanel(
		() => notes,
		() => ctx!.projectPath,
		() => vscode.workspace.getConfiguration("notes").get<string>("panels.scope", "notes") === "workspace"
	);

	context.subscriptions.push(
		connectionsProvider,
		tagsProvider,
		notesListProvider,
		crossBranchSearchPanel,
		vscode.window.registerTreeDataProvider("notes.connections", connectionsProvider),
		vscode.window.registerTreeDataProvider("notes.tags", tagsProvider),
		vscode.window.createTreeView("notes.notesList", {
			treeDataProvider: notesListProvider,
			canSelectMany: true,
			dragAndDropController: notesListProvider,
		}),
		vscode.window.registerWebviewViewProvider(CrossBranchSearchPanel.viewId, crossBranchSearchPanel)
	);

	if (globalDisplay === "separate") {
		const globalNotesProvider = new NotesListPanel(notes.globalVault!, {
			onImport: srcPath => notes.vault.delete(NoteURI.file(srcPath)),
		});
		context.subscriptions.push(
			globalNotesProvider,
			vscode.window.createTreeView("notes.globalNotesList", {
				treeDataProvider: globalNotesProvider,
				canSelectMany: true,
				dragAndDropController: globalNotesProvider,
			})
		);
	}

	if (panelScope === "workspace") {
		const workspaceFilesProvider = new NotesListPanel(notes.workspaceVault!);
		context.subscriptions.push(
			workspaceFilesProvider,
			vscode.window.registerTreeDataProvider("notes.workspaceFiles", workspaceFilesProvider)
		);
	}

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
		mainVault.clear(false);
		scannerDisposable = new VaultScanner(mainVault, notes.root);
		if (notes.globalVault) {
			context.subscriptions.push(new VaultScanner(notes.globalVault, notes.globalNotesPath));
		}
		if (notes.workspaceVault) {
			context.subscriptions.push(new VaultScanner(notes.workspaceVault, ctx!.projectPath));
		}
	};

	const initializeNotesWorkspace = () => {
		try {
			notes.init();

			ensureShadowWorkspaceFolder(ctx!.projectPath, ctx!.shadowPath);
			notes.sync();
			restartScanner();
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

	// Auto-move images dropped/copied into the notes root into images/
	context.subscriptions.push(activateImageAutoMove(ctx.shadowPath));

	context.subscriptions.push(
		vscode.workspace.onDidSaveTextDocument(doc => {
			if (!notes.isNotesFile(doc.uri.fsPath)) return;

			const currentConfig = vscode.workspace.getConfiguration("notes");
			if (currentConfig.get<boolean>("shadowRepo.autoCommitOnSave", false)) {
				notes.autoCommit(`auto: save ${path.basename(doc.uri.fsPath)}`);
			}

			if (currentConfig.get<boolean>("images.autoCleanup", false)) {
				notes.cleanupOrphanedImages(false);
			}
		})
	);

	activateCommands(context, () => notes);
	context.subscriptions.push(CanvasEditorProvider.register(context, notes));

	// Graph panel (replaces the placeholder showGraph command registered inside activateCommands)
	activateGraphPanel(context, mainVault);

	// Wikilink completion
	context.subscriptions.push(
		vscode.languages.registerCompletionItemProvider(
			"markdown",
			new WikilinkCompletionProvider(mainVault),
			"[" // trigger on second [ after the first
		)
	);

	// Link rename sync
	activateLinkRenameSync(context, notes, () => ctx!.shadowPath);

	// Workspace + document symbol search
	context.subscriptions.push(
		vscode.languages.registerWorkspaceSymbolProvider(new NotesWorkspaceSymbolProvider(mainVault)),
		vscode.languages.registerDocumentSymbolProvider("markdown", new NotesDocumentSymbolProvider(mainVault))
	);

	// Markdown preview enhancements (hover, definition, code lens)
	activateMarkdownPreview(context, mainVault);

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

function getErrorMessage(error: unknown, fallback: string): string {
	if (error instanceof Error && error.message) {
		return error.message;
	}

	return fallback;
}
