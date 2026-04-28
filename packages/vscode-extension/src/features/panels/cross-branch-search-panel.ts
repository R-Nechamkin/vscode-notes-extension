import * as cp from "child_process";
import * as path from "path";
import * as vscode from "vscode";
import { Notes, BranchSearchMatch } from "@notes/core";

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

	constructor(private readonly getNotes: () => Notes) {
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
					this.runSearch(webviewView, msg.query as string, !!(msg.isRegex as boolean));
				} else if (msg.type === "openNote") {
					this.openNote(
						msg.branch as string,
						msg.fileName as string,
						msg.lineNumber as number,
						msg.matchStart as number | undefined,
						msg.matchEnd as number | undefined
					);
				}
			})
		);
	}

	private runSearch(webviewView: vscode.WebviewView, query: string, isRegex: boolean): void {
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

		webviewView.webview.postMessage({ type: "results", results });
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

		if (branch === currentBranch) {
			const filePath = path.join(notes.root, fileName);
			openPromise = vscode.window.showTextDocument(vscode.Uri.file(filePath), { preview: true });
		} else {
			const uri = vscode.Uri.from({
				scheme: NOTES_BRANCH_SCHEME,
				path: "/" + encodeURIComponent(branch) + "/" + fileName,
			});
			openPromise = vscode.window.showTextDocument(uri, { preview: true, viewColumn: vscode.ViewColumn.One });
		}

		openPromise.then(editor => {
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
  #regexBtn.active {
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
    margin-bottom: 4px;
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .match {
    padding: 3px 4px 3px 12px;
    cursor: pointer;
    border-radius: 2px;
    line-height: 1.4;
  }
  .match:hover {
    background: var(--vscode-list-hoverBackground);
  }
  .match-file {
    color: var(--vscode-symbolIcon-fileForeground, var(--vscode-foreground));
    font-weight: 500;
  }
  .match-line {
    color: var(--vscode-descriptionForeground);
    font-size: 0.85em;
    margin-left: 4px;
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
  <button id="searchBtn">Search</button>
</div>
<div id="status" class="status"></div>
<div id="results"></div>

<script>
  const vscode = acquireVsCodeApi();
  const queryInput = document.getElementById('query');
  const searchBtn = document.getElementById('searchBtn');
  const regexBtn = document.getElementById('regexBtn');
  const statusEl = document.getElementById('status');
  const resultsEl = document.getElementById('results');
  let useRegex = false;

  regexBtn.addEventListener('click', () => {
    useRegex = !useRegex;
    regexBtn.classList.toggle('active', useRegex);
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
    vscode.postMessage({ type: 'search', query: q, isRegex: useRegex });
  }

  searchBtn.addEventListener('click', doSearch);
  queryInput.addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(); });

  window.addEventListener('message', e => {
    const msg = e.data;
    if (msg.type === 'results') {
      renderResults(msg.results);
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

    statusEl.textContent = results.length + ' match' + (results.length !== 1 ? 'es' : '') + ' across all branches';

    // Group by branch
    const byBranch = {};
    for (const r of results) {
      if (!byBranch[r.branch]) byBranch[r.branch] = [];
      byBranch[r.branch].push(r);
    }

    for (const branch of Object.keys(byBranch).sort()) {
      const group = document.createElement('div');
      group.className = 'branch-group';

      const label = document.createElement('div');
      label.className = 'branch-label';
      label.textContent = '⑂ ' + branch + '  (' + byBranch[branch].length + ')';
      group.appendChild(label);

      for (const match of byBranch[branch]) {
        const item = document.createElement('div');
        item.className = 'match';
        item.innerHTML =
          '<span class="match-file">' + escHtml(match.fileName) + '</span>' +
          '<span class="match-line">:' + match.lineNumber + '</span>' +
          buildMatchContent(match.content, match.matchStart, match.matchEnd);
        item.addEventListener('click', () => {
          vscode.postMessage({ type: 'openNote', branch: match.branch, fileName: match.fileName, lineNumber: match.lineNumber, matchStart: match.matchStart, matchEnd: match.matchEnd });
        });
        group.appendChild(item);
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
