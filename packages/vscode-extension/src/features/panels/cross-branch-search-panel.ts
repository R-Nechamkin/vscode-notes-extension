import * as cp from "child_process";
import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";
import { Notes, BranchSearchMatch, findNoteFiles } from "@notes/core";

const NOTES_BRANCH_SCHEME = "notes-branch";

class NotesBranchContentProvider implements vscode.TextDocumentContentProvider {
	constructor(private readonly getNotes: () => Notes) {}

	provideTextDocumentContent(uri: vscode.Uri): string {
		const parts = uri.path.split("/");
		const branch = decodeURIComponent(parts[1]);
		const fileName = parts.slice(2).join("/");
		const shadowPath = this.getNotes().root;
		try {
			return cp.execFileSync("git", ["show", `${branch}:${fileName}`], {
				cwd: shadowPath,
				encoding: "utf-8",
				stdio: ["pipe", "pipe", "pipe"],
			});
		} catch (e) {
			return `// Could not load "${fileName}" from branch "${branch}"; ${e instanceof Error ? e.message : String(e)}`;
		}
	}
}

export class CrossBranchSearchPanel implements vscode.WebviewViewProvider, vscode.Disposable {
	public static readonly viewId = "notes.crossBranchSearch";

	private view?: vscode.WebviewView;
	private disposables: vscode.Disposable[] = [];
	private lastDecoratedEditor?: vscode.TextEditor;
	private readonly matchDecorationType = vscode.window.createTextEditorDecorationType({
		backgroundColor: new vscode.ThemeColor("editor.findMatchHighlightBackground"),
		borderRadius: "2px",
	});

	constructor(
		private readonly getNotes: () => Notes,
		private readonly getProjectPath: () => string,
		private readonly showWorkspaceSearch: () => boolean
	) {
		this.disposables.push(
			this.matchDecorationType,
			vscode.workspace.registerTextDocumentContentProvider(
				NOTES_BRANCH_SCHEME,
				new NotesBranchContentProvider(getNotes)
			)
		);
	}

	dispose(): void {
		this.disposables.forEach(d => d.dispose());
		this.disposables = [];
	}

	resolveWebviewView(
		webviewView: vscode.WebviewView,
		_context: vscode.WebviewViewResolveContext,
		_token: vscode.CancellationToken
	): void {
		this.view = webviewView;

		webviewView.webview.options = {
			enableScripts: true,
		};

		webviewView.webview.html = this.getHtml();

		this.disposables.push(
			webviewView.webview.onDidReceiveMessage(msg => {
				if (msg.type === "search") {
					this.runSearch(
						webviewView,
						msg.query as string,
						!!(msg.isRegex as boolean),
						!!(msg.includeWorkspace as boolean)
					);
				} else if (msg.type === "openNote") {
					this.openNote(
						msg.branch as string,
						msg.fileName as string,
						msg.lineNumber as number,
						msg.matchStart as number | undefined,
						msg.matchEnd as number | undefined
					);
				} else if (msg.type === "ready") {
					webviewView.webview.postMessage({
						type: "config",
						showWorkspaceSearch: this.showWorkspaceSearch(),
					});
				}
			})
		);
	}

	private runSearch(
		webviewView: vscode.WebviewView,
		query: string,
		isRegex: boolean,
		includeWorkspace: boolean
	): void {
		if (!query.trim()) {
			webviewView.webview.postMessage({ type: "results", results: [] });
			return;
		}

		let results: BranchSearchMatch[];
		try {
			results = this.getNotes().searchAllBranches(query.trim(), { isRegex });
		} catch {
			webviewView.webview.postMessage({
				type: "error",
				message: "Search failed. Is the notes repo initialized?",
			});
			return;
		}

		if (includeWorkspace) {
			results = [...results, ...this.searchWorkspaceFiles(query.trim(), isRegex)];
		}

		webviewView.webview.postMessage({ type: "results", results });
	}

	private searchWorkspaceFiles(query: string, isRegex: boolean): BranchSearchMatch[] {
		const projectPath = this.getProjectPath();
		if (!projectPath) return [];

		let matcher: (line: string) => { start: number; end: number } | null;
		if (isRegex) {
			let re: RegExp;
			try {
				re = new RegExp(query);
			} catch {
				return [];
			}
			matcher = line => {
				re.lastIndex = 0;
				const m = re.exec(line);
				return m ? { start: m.index, end: m.index + m[0].length } : null;
			};
		} else {
			const lower = query.toLowerCase();
			matcher = line => {
				const i = line.toLowerCase().indexOf(lower);
				return i >= 0 ? { start: i, end: i + query.length } : null;
			};
		}

		const results: BranchSearchMatch[] = [];
		let files: string[];
		try {
			files = findNoteFiles(projectPath, false);
		} catch {
			return [];
		}

		for (const file of files) {
			let content: string;
			try {
				content = fs.readFileSync(file, "utf-8");
			} catch {
				continue;
			}
			const rel = path.relative(projectPath, file);
			const lines = content.split("\n");
			for (let i = 0; i < lines.length; i++) {
				const m = matcher(lines[i]);
				if (m) {
					results.push({
						branch: "_workspace",
						fileName: rel,
						lineNumber: i + 1,
						content: lines[i],
						matchStart: m.start,
						matchEnd: m.end,
					});
				}
			}
		}
		return results;
	}

	private openNote(
		branch: string,
		fileName: string,
		lineNumber: number,
		matchStart?: number,
		matchEnd?: number
	): void {
		const notes = this.getNotes();
		const currentBranch = notes.getShadowBranch();

		let openPromise: Thenable<vscode.TextEditor>;

		if (branch === "_workspace") {
			const filePath = path.join(this.getProjectPath(), fileName);
			openPromise = vscode.window.showTextDocument(vscode.Uri.file(filePath), { preview: true });
		} else if (branch === currentBranch) {
			const filePath = path.join(notes.root, fileName);
			openPromise = vscode.window.showTextDocument(vscode.Uri.file(filePath), { preview: true });
		} else {
			const uri = vscode.Uri.from({
				scheme: NOTES_BRANCH_SCHEME,
				path: "/" + encodeURIComponent(branch) + "/" + fileName,
			});
			openPromise = vscode.window.showTextDocument(uri, { preview: true, viewColumn: vscode.ViewColumn.One });
		}

		Promise.resolve(openPromise)
			.then(editor => {
				const line = Math.max(0, lineNumber - 1);
				const lineLength = editor.document.lineAt(line).text.length;
				const startChar = matchStart ?? 0;
				const endChar = matchEnd ?? lineLength;
				const range = new vscode.Range(line, startChar, line, endChar);

				if (this.lastDecoratedEditor && this.lastDecoratedEditor !== editor) {
					this.lastDecoratedEditor.setDecorations(this.matchDecorationType, []);
				}
				editor.setDecorations(this.matchDecorationType, [range]);
				editor.revealRange(range, vscode.TextEditorRevealType.InCenter);
				editor.selection = new vscode.Selection(line, startChar, line, startChar);
				this.lastDecoratedEditor = editor;
			})
			.catch((err: unknown) => {
				vscode.window.showErrorMessage(
					`Notes: could not open "${fileName}" — ${err instanceof Error ? err.message : String(err)}`
				);
			});
	}

	private getHtml(): string {
		return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline';">
<style>
  body {
    padding: 8px;
    font-family: var(--vscode-font-family);
    font-size: var(--vscode-font-size);
    color: var(--vscode-foreground);
    background: transparent;
  }
  .search-row {
    display: flex;
    gap: 4px;
    margin-bottom: 8px;
  }
  input {
    flex: 1;
    background: var(--vscode-input-background);
    color: var(--vscode-input-foreground);
    border: 1px solid var(--vscode-input-border, transparent);
    padding: 4px 6px;
    font-size: var(--vscode-font-size);
    outline: none;
    border-radius: 2px;
  }
  input:focus {
    border-color: var(--vscode-focusBorder);
  }
  button {
    background: var(--vscode-button-secondaryBackground, var(--vscode-button-background));
    color: var(--vscode-button-secondaryForeground, var(--vscode-button-foreground));
    border: none;
    padding: 4px 10px;
    cursor: pointer;
    font-size: var(--vscode-font-size);
    border-radius: 2px;
  }
  button:hover {
    background: var(--vscode-button-secondaryHoverBackground, var(--vscode-button-hoverBackground));
  }
  #searchBtn {
    background: var(--vscode-button-background);
    color: var(--vscode-button-foreground);
  }
  #searchBtn:hover {
    background: var(--vscode-button-hoverBackground);
  }
  #regexBtn.active, #wsBtn.active {
    outline: 1px solid var(--vscode-focusBorder);
    background: var(--vscode-inputOption-activeBackground, var(--vscode-button-background));
    color: var(--vscode-inputOption-activeForeground, var(--vscode-button-foreground));
  }
  .status {
    color: var(--vscode-descriptionForeground);
    font-size: 0.9em;
    margin-bottom: 6px;
  }
  .branch-group {
    margin-bottom: 10px;
  }
  .branch-label {
    font-weight: bold;
    color: var(--vscode-gitDecoration-addedResourceForeground, #73c991);
    margin-bottom: 2px;
    display: flex;
    align-items: center;
    gap: 4px;
    cursor: pointer;
    user-select: none;
    padding: 2px 2px 2px 0;
    border-radius: 2px;
  }
  .branch-label:hover {
    background: var(--vscode-list-hoverBackground);
  }
  .toggle-arrow {
    display: inline-block;
    width: 14px;
    text-align: center;
    font-size: 0.7em;
    flex-shrink: 0;
    opacity: 0.8;
  }
  .branch-name {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }
  .match-count {
    color: var(--vscode-descriptionForeground);
    font-size: 0.85em;
    font-weight: normal;
    flex-shrink: 0;
  }
  .dismiss-btn {
    margin-left: 2px;
    background: none;
    border: none;
    color: var(--vscode-icon-foreground, var(--vscode-foreground));
    opacity: 0;
    padding: 0 3px;
    cursor: pointer;
    font-size: 13px;
    line-height: 1;
    border-radius: 2px;
    flex-shrink: 0;
  }
  .branch-label:hover .dismiss-btn,
  .file-label:hover .dismiss-btn {
    opacity: 0.6;
  }
  .dismiss-btn:hover {
    opacity: 1 !important;
    background: var(--vscode-toolbar-hoverBackground);
  }
  .file-group {
    margin-bottom: 4px;
  }
  .file-label {
    display: flex;
    align-items: center;
    gap: 4px;
    cursor: pointer;
    user-select: none;
    padding: 2px 2px 2px 12px;
    border-radius: 2px;
    color: var(--vscode-symbolIcon-fileForeground, var(--vscode-foreground));
  }
  .file-label:hover {
    background: var(--vscode-list-hoverBackground);
  }
  .file-name {
    font-weight: 500;
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }
  .match {
    display: flex;
    align-items: flex-start;
    gap: 4px;
    padding: 3px 4px 3px 24px;
    cursor: pointer;
    border-radius: 2px;
    line-height: 1.4;
  }
  .match:hover {
    background: var(--vscode-list-hoverBackground);
  }
  .match-body {
    flex: 1;
    min-width: 0;
  }
  .match-dismiss-btn {
    background: none;
    border: none;
    color: var(--vscode-icon-foreground, var(--vscode-foreground));
    opacity: 0;
    padding: 0 3px;
    cursor: pointer;
    font-size: 11px;
    line-height: 1.4;
    border-radius: 2px;
    flex-shrink: 0;
  }
  .match:hover .match-dismiss-btn {
    opacity: 0.6;
  }
  .match-dismiss-btn:hover {
    opacity: 1 !important;
    background: var(--vscode-toolbar-hoverBackground);
  }
  .match-line {
    color: var(--vscode-descriptionForeground);
    font-size: 0.85em;
    margin-right: 4px;
  }
  .match-content {
    color: var(--vscode-foreground);
    font-size: 0.88em;
    white-space: pre-wrap;
    word-break: break-all;
    max-height: 2.8em;
    overflow: hidden;
  }
  .match-highlight {
    background: var(--vscode-editor-findMatchHighlightBackground, rgba(255, 214, 0, 0.3));
    color: inherit;
    border-radius: 2px;
  }
  .error {
    color: var(--vscode-errorForeground);
  }
</style>
</head>
<body>
<div class="search-row">
  <input type="text" id="query" placeholder="Search all branches…" />
  <button id="regexBtn" title="Use regular expression">.*</button>
  <button id="wsBtn" title="Include workspace files (slow on large repos)" style="display: none;">WS</button>
  <button id="searchBtn">Search</button>
</div>
<div id="status" class="status"></div>
<div id="results"></div>

<script>
  const vscode = acquireVsCodeApi();
  const queryInput = document.getElementById('query');
  const searchBtn = document.getElementById('searchBtn');
  const regexBtn = document.getElementById('regexBtn');
  const wsBtn = document.getElementById('wsBtn');
  const statusEl = document.getElementById('status');
  const resultsEl = document.getElementById('results');
  let useRegex = false;
  let includeWorkspace = false;
  let lastResults = [];

  // Collapse / dismiss state — cleared on each new search
  const collapsedBranches = new Set();
  const dismissedBranches = new Set();
  const collapsedFiles = new Set();  // key: "branch\x00file"
  const dismissedFiles = new Set();  // key: "branch\x00file"
  const dismissedMatches = new Set();  // key: "branch\x00file\x00lineNumber"

  function fileKey(branch, file) { return branch + '\x00' + file; }
  function matchKey(branch, file, lineNumber) { return branch + '\x00' + file + '\x00' + lineNumber; }

  window.addEventListener('message', event => {
    const msg = event.data;
    if (msg.type === 'config') {
      wsBtn.style.display = msg.showWorkspaceSearch ? '' : 'none';
      if (!msg.showWorkspaceSearch) includeWorkspace = false;
    } else if (msg.type === 'results') {
      renderResults(msg.results);
    } else if (msg.type === 'error') {
      statusEl.innerHTML = '<span class="error">' + msg.message + '</span>';
      resultsEl.innerHTML = '';
    }
  });

  vscode.postMessage({ type: 'ready' });

  regexBtn.addEventListener('click', () => {
    useRegex = !useRegex;
    regexBtn.classList.toggle('active', useRegex);
  });

  wsBtn.addEventListener('click', () => {
    includeWorkspace = !includeWorkspace;
    wsBtn.classList.toggle('active', includeWorkspace);
  });

  function doSearch() {
    const q = queryInput.value.trim();
    if (!q) return;
    if (useRegex) {
      try { new RegExp(q); } catch (e) {
        statusEl.textContent = 'Invalid regex: ' + e.message;
        resultsEl.innerHTML = '';
        return;
      }
    }
    statusEl.textContent = 'Searching\u2026';
    resultsEl.innerHTML = '';
    collapsedBranches.clear();
    dismissedBranches.clear();
    collapsedFiles.clear();
    dismissedFiles.clear();
    dismissedMatches.clear();
    vscode.postMessage({ type: 'search', query: q, isRegex: useRegex, includeWorkspace });
  }

  searchBtn.addEventListener('click', doSearch);
  queryInput.addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(); });

  window.addEventListener('message', e => {
    const msg = e.data;
    if (msg.type === 'results') {
      lastResults = msg.results;
      renderResults(lastResults);
    } else if (msg.type === 'error') {
      statusEl.textContent = '';
      resultsEl.innerHTML = '<div class="error">' + escHtml(msg.message) + '</div>';
    }
  });

  function renderResults(results) {
    resultsEl.innerHTML = '';
    if (!results || results.length === 0) {
      statusEl.textContent = 'No results.';
      return;
    }

    // Group by branch → file
    const byBranch = {};
    for (const r of results) {
      if (!byBranch[r.branch]) byBranch[r.branch] = {};
      if (!byBranch[r.branch][r.fileName]) byBranch[r.branch][r.fileName] = [];
      byBranch[r.branch][r.fileName].push(r);
    }

    // Compute active match count for status bar
    let activeMatches = 0;
    for (const branch of Object.keys(byBranch)) {
      if (dismissedBranches.has(branch)) continue;
      for (const file of Object.keys(byBranch[branch])) {
        if (dismissedFiles.has(fileKey(branch, file))) continue;
        for (const m of byBranch[branch][file]) {
          if (!dismissedMatches.has(matchKey(branch, file, m.lineNumber))) activeMatches++;
        }
      }
    }
    const hiddenCount = results.length - activeMatches;
    statusEl.textContent = results.length + ' match' + (results.length !== 1 ? 'es' : '') +
      ' across all branches' + (hiddenCount > 0 ? ' (' + hiddenCount + ' hidden)' : '');

    for (const branch of Object.keys(byBranch).sort()) {
      if (dismissedBranches.has(branch)) continue;

      const branchFiles = byBranch[branch];
      const isCollapsed = collapsedBranches.has(branch);

      let branchCount = 0;
      for (const file of Object.keys(branchFiles)) {
        if (dismissedFiles.has(fileKey(branch, file))) continue;
        for (const m of branchFiles[file]) {
          if (!dismissedMatches.has(matchKey(branch, file, m.lineNumber))) branchCount++;
        }
      }
      if (branchCount === 0) continue;

      const group = document.createElement('div');
      group.className = 'branch-group';

      // Branch header row
      const label = document.createElement('div');
      label.className = 'branch-label';
      label.innerHTML =
        '<span class="toggle-arrow">' + (isCollapsed ? '&#9654;' : '&#9660;') + '</span>' +
        '<span class="branch-name" title="' + escHtml(branch) + '">&#9898; ' + escHtml(branch) + '</span>' +
        '<span class="match-count">(' + branchCount + ')</span>' +
        '<button class="dismiss-btn" title="Remove from results">\u2715</button>';

      label.querySelector('.dismiss-btn').addEventListener('click', e => {
        e.stopPropagation();
        dismissedBranches.add(branch);
        renderResults(lastResults);
      });
      label.addEventListener('click', () => {
        if (isCollapsed) collapsedBranches.delete(branch);
        else collapsedBranches.add(branch);
        renderResults(lastResults);
      });
      group.appendChild(label);

      if (!isCollapsed) {
        for (const fileName of Object.keys(branchFiles).sort()) {
          const fk = fileKey(branch, fileName);
          if (dismissedFiles.has(fk)) continue;

          const fileMatches = branchFiles[fileName];
          const isFileCollapsed = collapsedFiles.has(fk);

          const fileGroup = document.createElement('div');
          fileGroup.className = 'file-group';

          // File header row
          const fileLabel = document.createElement('div');
          fileLabel.className = 'file-label';
          const visibleCount = fileMatches.filter(m => !dismissedMatches.has(matchKey(branch, fileName, m.lineNumber))).length;
          if (visibleCount === 0) continue;

          fileLabel.innerHTML =
            '<span class="toggle-arrow">' + (isFileCollapsed ? '&#9654;' : '&#9660;') + '</span>' +
            '<span class="file-name" title="' + escHtml(fileName) + '">' + escHtml(fileName) + '</span>' +
            '<span class="match-count">(' + visibleCount + ')</span>' +
            '<button class="dismiss-btn" title="Remove from results">\u2715</button>';

          fileLabel.querySelector('.dismiss-btn').addEventListener('click', e => {
            e.stopPropagation();
            dismissedFiles.add(fk);
            renderResults(lastResults);
          });
          fileLabel.addEventListener('click', () => {
            if (isFileCollapsed) collapsedFiles.delete(fk);
            else collapsedFiles.add(fk);
            renderResults(lastResults);
          });
          fileGroup.appendChild(fileLabel);

          if (!isFileCollapsed) {
            for (const match of fileMatches) {
              const mk = matchKey(branch, fileName, match.lineNumber);
              if (dismissedMatches.has(mk)) continue;
              const item = document.createElement('div');
              item.className = 'match';
              item.innerHTML =
                '<div class="match-body"><span class="match-line">:' + match.lineNumber + '</span>' +
                buildMatchContent(match.content, match.matchStart, match.matchEnd) + '</div>' +
                '<button class="match-dismiss-btn" title="Dismiss this result">\u2715</button>';
              item.querySelector('.match-dismiss-btn').addEventListener('click', e => {
                e.stopPropagation();
                dismissedMatches.add(mk);
                renderResults(lastResults);
              });
              item.addEventListener('click', () => {
                vscode.postMessage({ type: 'openNote', branch: match.branch, fileName: match.fileName, lineNumber: match.lineNumber, matchStart: match.matchStart, matchEnd: match.matchEnd });
              });
              fileGroup.appendChild(item);
            }
          }

          group.appendChild(fileGroup);
        }
      }

      resultsEl.appendChild(group);
    }
  }

  function buildMatchContent(content, matchStart, matchEnd) {
    const offset = content.length - content.trimStart().length;
    const trimmed = content.trim();
    if (matchStart == null || matchEnd == null || matchStart >= matchEnd) {
      return '<div class="match-content">' + escHtml(trimmed) + '</div>';
    }
    const s = Math.max(0, matchStart - offset);
    const e = Math.min(trimmed.length, Math.max(s, matchEnd - offset));
    const before = escHtml(trimmed.slice(0, s));
    const match = escHtml(trimmed.slice(s, e));
    const after = escHtml(trimmed.slice(e));
    return '<div class="match-content">' + before + '<mark class="match-highlight">' + match + '</mark>' + after + '</div>';
  }

  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
</script>
</body>
</html>`;
	}
}
