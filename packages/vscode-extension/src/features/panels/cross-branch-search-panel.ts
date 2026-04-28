import * as vscode from "vscode";
import { Notes, BranchSearchMatch } from "@notes/core";

export class CrossBranchSearchPanel implements vscode.WebviewViewProvider, vscode.Disposable {
	public static readonly viewId = "notes.crossBranchSearch";

	private view?: vscode.WebviewView;
	private disposables: vscode.Disposable[] = [];

	constructor(private readonly getNotes: () => Notes) {}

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
					this.runSearch(webviewView, msg.query as string);
				} else if (msg.type === "openNote") {
					this.openNote(msg.branch as string, msg.fileName as string, msg.lineNumber as number);
				}
			})
		);
	}

	private runSearch(webviewView: vscode.WebviewView, query: string): void {
		if (!query.trim()) {
			webviewView.webview.postMessage({ type: "results", results: [] });
			return;
		}

		let results: BranchSearchMatch[];
		try {
			results = this.getNotes().searchAllBranches(query.trim().toLowerCase());
		} catch {
			webviewView.webview.postMessage({
				type: "error",
				message: "Search failed. Is the notes repo initialized?",
			});
			return;
		}

		webviewView.webview.postMessage({ type: "results", results });
	}

	private openNote(branch: string, fileName: string, lineNumber: number): void {
		const notes = this.getNotes();
		const currentBranch = notes.getShadowBranch();

		if (branch === currentBranch) {
			const filePath = require("path").join(notes.root, fileName);
			const uri = vscode.Uri.file(filePath);
			vscode.window.showTextDocument(uri, {
				selection: new vscode.Range(lineNumber - 1, 0, lineNumber - 1, 0),
			});
		} else {
			vscode.window
				.showInformationMessage(
					`"${fileName}" is on branch "${branch}". Switch notes branch to open it.`,
					"Switch Branch"
				)
				.then(choice => {
					if (choice === "Switch Branch") {
						vscode.commands.executeCommand("notes.syncBranch");
					}
				});
		}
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
    background: var(--vscode-button-background);
    color: var(--vscode-button-foreground);
    border: none;
    padding: 4px 10px;
    cursor: pointer;
    font-size: var(--vscode-font-size);
    border-radius: 2px;
  }
  button:hover {
    background: var(--vscode-button-hoverBackground);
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
  .error {
    color: var(--vscode-errorForeground);
  }
</style>
</head>
<body>
<div class="search-row">
  <input type="text" id="query" placeholder="Search all branches…" />
  <button id="searchBtn">Search</button>
</div>
<div id="status" class="status"></div>
<div id="results"></div>

<script>
  const vscode = acquireVsCodeApi();
  const queryInput = document.getElementById('query');
  const searchBtn = document.getElementById('searchBtn');
  const statusEl = document.getElementById('status');
  const resultsEl = document.getElementById('results');

  function doSearch() {
    const q = queryInput.value.trim();
    if (!q) return;
    statusEl.textContent = 'Searching…';
    resultsEl.innerHTML = '';
    vscode.postMessage({ type: 'search', query: q });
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
          '<div class="match-content">' + escHtml(match.content.trim()) + '</div>';
        item.addEventListener('click', () => {
          vscode.postMessage({ type: 'openNote', branch: match.branch, fileName: match.fileName, lineNumber: match.lineNumber });
        });
        group.appendChild(item);
      }

      resultsEl.appendChild(group);
    }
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
