import * as vscode from 'vscode';
import { Workspace } from '../../core/model/workspace';

type OrphansItem =
  | OrphansHeader
  | OrphansNote
  | OrphansPlaceholder
  | OrphansEmpty;

interface OrphansHeader {
  kind: 'header';
  label: string;
}
interface OrphansNote {
  kind: 'note';
  title: string;
  filePath: string;
}
interface OrphansPlaceholder {
  kind: 'placeholder';
  target: string;
}
interface OrphansEmpty {
  kind: 'empty';
  label: string;
}

export class OrphansProvider
  implements vscode.TreeDataProvider<OrphansItem>, vscode.Disposable
{
  private onDidChangeTreeDataEmitter = new vscode.EventEmitter<
    OrphansItem | undefined
  >();
  readonly onDidChangeTreeData = this.onDidChangeTreeDataEmitter.event;
  private disposeWorkspaceSubscription: () => void;

  constructor(private workspace: Workspace) {
    this.disposeWorkspaceSubscription = this.workspace.subscribe(() => {
      this.refresh();
    });
  }

  refresh(): void {
    this.onDidChangeTreeDataEmitter.fire(undefined);
  }

  dispose(): void {
    this.disposeWorkspaceSubscription();
    this.onDidChangeTreeDataEmitter.dispose();
  }

  getTreeItem(element: OrphansItem): vscode.TreeItem {
    if (element.kind === 'header') {
      const item = new vscode.TreeItem(
        element.label,
        vscode.TreeItemCollapsibleState.Expanded
      );
      item.contextValue = 'header';
      return item;
    }

    if (element.kind === 'note') {
      const item = new vscode.TreeItem(
        element.title,
        vscode.TreeItemCollapsibleState.None
      );
      item.iconPath = new vscode.ThemeIcon('note');
      item.command = {
        command: 'vscode.open',
        title: 'Open Note',
        arguments: [vscode.Uri.file(element.filePath)],
      };
      return item;
    }

    if (element.kind === 'placeholder') {
      const item = new vscode.TreeItem(
        `[[${element.target}]]`,
        vscode.TreeItemCollapsibleState.None
      );
      item.iconPath = new vscode.ThemeIcon('question');
      item.tooltip = 'This note is referenced but does not exist yet';
      return item;
    }

    // empty
    const item = new vscode.TreeItem(
      element.label,
      vscode.TreeItemCollapsibleState.None
    );
    item.description = '(none)';
    return item;
  }

  getChildren(element?: OrphansItem): OrphansItem[] {
    // Top-level: return the two section headers
    if (!element) {
      return [
        { kind: 'header', label: 'Orphans' },
        { kind: 'header', label: 'Placeholders' },
      ];
    }

    if (element.kind === 'header' && element.label === 'Orphans') {
      const orphans = this.workspace.getOrphans();
      if (orphans.length === 0) {
        return [{ kind: 'empty', label: 'No orphaned notes' }];
      }
      return orphans
        .slice()
        .sort((a, b) => a.title.localeCompare(b.title))
        .map(r => ({
          kind: 'note' as const,
          title: r.title,
          filePath: r.uri.path,
        }));
    }

    if (element.kind === 'header' && element.label === 'Placeholders') {
      const placeholders = this.workspace.getPlaceholders();
      if (placeholders.length === 0) {
        return [{ kind: 'empty', label: 'No unresolved links' }];
      }
      return placeholders
        .slice()
        .sort()
        .map(target => ({ kind: 'placeholder' as const, target }));
    }

    return [];
  }
}
