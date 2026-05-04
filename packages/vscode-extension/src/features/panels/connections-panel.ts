import * as vscode from "vscode";
import { IVault, Notes, NoteURI } from "@notes/core";

/**
 * Tree data provider for the Connections panel.
 * Shows backlinks and forward links for the currently active note.
 */
export class ConnectionsProvider implements vscode.TreeDataProvider<ConnectionItem>, vscode.Disposable {
	private _onDidChangeTreeData = new vscode.EventEmitter<ConnectionItem | undefined>();
	readonly onDidChangeTreeData = this._onDidChangeTreeData.event;
	private disposables: vscode.Disposable[] = [];

	constructor(private vault: IVault) {
		this.disposables.push(
			vscode.window.onDidChangeActiveTextEditor(() => {
				this.refresh();
			})
		);

		// Canvas files open in a custom editor — activeTextEditor is undefined for them,
		// so also refresh when the active tab changes.
		this.disposables.push(
			vscode.window.tabGroups.onDidChangeTabs(() => {
				this.refresh();
			})
		);

		this.disposables.push({
			dispose: this.vault.subscribe(() => {
				this.refresh();
			}),
		});
	}

	refresh(): void {
		this._onDidChangeTreeData.fire(undefined);
	}

	dispose(): void {
		this._onDidChangeTreeData.dispose();
		vscode.Disposable.from(...this.disposables).dispose();
	}

	getTreeItem(element: ConnectionItem): vscode.TreeItem {
		return element;
	}

	getChildren(element?: ConnectionItem): ConnectionItem[] {
		if (element) return [];

		const editor = vscode.window.activeTextEditor;
		let fsPath: string | undefined = editor?.document.uri.fsPath;

		if (!fsPath) {
			// No text editor active — check if a custom editor tab (e.g. canvas) is active
			const activeTab = vscode.window.tabGroups.activeTabGroup?.activeTab;
			if (activeTab?.input instanceof vscode.TabInputCustom) {
				fsPath = activeTab.input.uri.fsPath;
			} else if (activeTab?.input instanceof vscode.TabInputText) {
				fsPath = activeTab.input.uri.fsPath;
			}
		}

		if (!fsPath) {
			return [
				new ConnectionItem(
					"Open a markdown note to inspect connections",
					vscode.TreeItemCollapsibleState.None,
					"empty"
				),
			];
		}

		const uri = NoteURI.file(fsPath);
		const resource = this.vault.get(uri);
		if (!resource) {
			return [
				new ConnectionItem("Current note is not indexed yet", vscode.TreeItemCollapsibleState.None, "empty"),
			];
		}

		const backlinks = this.vault.getBacklinks(uri);
		const links = this.vault.getLinks(uri);

		const items: ConnectionItem[] = [];

		if (backlinks.length > 0) {
			items.push(new ConnectionItem("Backlinks", vscode.TreeItemCollapsibleState.Expanded, "header"));
			for (const bl of backlinks) {
				const source = this.vault.get(bl.source);
				if (source) {
					items.push(
						new ConnectionItem(source.title, vscode.TreeItemCollapsibleState.None, "backlink", source.uri)
					);
				}
			}
		}

		if (links.length > 0) {
			items.push(new ConnectionItem("Forward Links", vscode.TreeItemCollapsibleState.Expanded, "header"));
			for (const link of links) {
				const target = this.vault.get(link.target);
				if (target) {
					items.push(
						new ConnectionItem(target.title, vscode.TreeItemCollapsibleState.None, "link", target.uri)
					);
				}
			}
		}

		if (items.length === 0) {
			items.push(new ConnectionItem("No connections", vscode.TreeItemCollapsibleState.None, "empty"));
		}

		return items;
	}
}

class ConnectionItem extends vscode.TreeItem {
	constructor(
		label: string,
		collapsibleState: vscode.TreeItemCollapsibleState,
		public readonly kind: "header" | "backlink" | "link" | "empty",
		public readonly targetUri?: NoteURI
	) {
		super(label, collapsibleState);

		if (kind === "header") {
			this.contextValue = "header";
		} else if (kind === "empty") {
			this.description = "(none)";
		} else if (targetUri) {
			this.command = {
				command: "vscode.open",
				title: "Open Note",
				arguments: [vscode.Uri.file(targetUri.path)],
			};
			this.iconPath = new vscode.ThemeIcon(kind === "backlink" ? "arrow-left" : "arrow-right");
		}
	}
}
