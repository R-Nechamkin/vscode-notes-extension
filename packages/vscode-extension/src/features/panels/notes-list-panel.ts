import * as path from 'path';
import * as vscode from 'vscode';
import { Resource, Workspace } from '../../core/model';

export class NotesListProvider
  implements vscode.TreeDataProvider<NotesListItem>, vscode.Disposable
{
  private onDidChangeTreeDataEmitter = new vscode.EventEmitter<
    NotesListItem | undefined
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

  getTreeItem(element: NotesListItem): vscode.TreeItem {
    return element;
  }

  getChildren(element?: NotesListItem): NotesListItem[] {
    if (element) {
      return [];
    }

    const resources = this.workspace
      .list()
      .slice()
      .sort((left, right) => left.title.localeCompare(right.title));

    if (resources.length === 0) {
      return [
        new NotesListItem(
          'No notes indexed yet',
          vscode.TreeItemCollapsibleState.None,
          'empty'
        ),
      ];
    }

    return resources.map(resource => createNoteItem(resource));
  }
}

class NotesListItem extends vscode.TreeItem {
  constructor(
    label: string,
    collapsibleState: vscode.TreeItemCollapsibleState,
    kind: 'note' | 'empty',
    resource?: Resource
  ) {
    super(label, collapsibleState);

    if (kind === 'empty') {
      this.description = '(none)';
      return;
    }

    if (!resource) {
      return;
    }

    this.description = path.basename(resource.uri.path);
    this.resourceUri = vscode.Uri.file(resource.uri.path);
    this.contextValue = 'note';
    this.command = {
      command: 'vscode.open',
      title: 'Open Note',
      arguments: [vscode.Uri.file(resource.uri.path)],
    };
    this.iconPath = new vscode.ThemeIcon('note');
  }
}

function createNoteItem(resource: Resource): NotesListItem {
  return new NotesListItem(
    resource.title,
    vscode.TreeItemCollapsibleState.None,
    'note',
    resource
  );
}
