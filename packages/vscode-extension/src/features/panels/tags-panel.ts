import * as vscode from 'vscode';
import { Resource, Workspace } from '../../core/model';

interface TagEntry {
  label: string;
  resources: Resource[];
}

export class TagsProvider
  implements vscode.TreeDataProvider<TagItem>, vscode.Disposable
{
  private onDidChangeTreeDataEmitter = new vscode.EventEmitter<
    TagItem | undefined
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

  getTreeItem(element: TagItem): vscode.TreeItem {
    return element;
  }

  getChildren(element?: TagItem): TagItem[] {
    if (!element) {
      const entries = getTagEntries(this.workspace);

      if (entries.length === 0) {
        return [
          new TagItem(
            'No tags indexed yet',
            vscode.TreeItemCollapsibleState.None,
            'empty'
          ),
        ];
      }

      return entries.map(
        entry =>
          new TagItem(
            `#${entry.label}`,
            vscode.TreeItemCollapsibleState.Collapsed,
            'tag',
            entry
          )
      );
    }

    if (!element.entry) {
      return [];
    }

    return element.entry.resources
      .slice()
      .sort((left, right) => left.title.localeCompare(right.title))
      .map(
        resource =>
          new TagItem(
            resource.title,
            vscode.TreeItemCollapsibleState.None,
            'note',
            undefined,
            resource
          )
      );
  }
}

class TagItem extends vscode.TreeItem {
  constructor(
    label: string,
    collapsibleState: vscode.TreeItemCollapsibleState,
    kind: 'tag' | 'note' | 'empty',
    public readonly entry?: TagEntry,
    resource?: Resource
  ) {
    super(label, collapsibleState);

    if (kind === 'empty') {
      this.description = '(none)';
      return;
    }

    if (kind === 'tag' && entry) {
      this.description = String(entry.resources.length);
      this.iconPath = new vscode.ThemeIcon('tag');
      return;
    }

    if (!resource) {
      return;
    }

    this.command = {
      command: 'vscode.open',
      title: 'Open Note',
      arguments: [vscode.Uri.file(resource.uri.path)],
    };
    this.iconPath = new vscode.ThemeIcon('note');
  }
}

function getTagEntries(workspace: Workspace): TagEntry[] {
  const entries = new Map<string, Resource[]>();

  for (const resource of workspace.list()) {
    for (const tag of resource.tags) {
      const resources = entries.get(tag.label) ?? [];
      resources.push(resource);
      entries.set(tag.label, resources);
    }
  }

  return Array.from(entries.entries())
    .map(([label, resources]) => ({ label, resources }))
    .sort((left, right) => {
      const countDelta = right.resources.length - left.resources.length;
      if (countDelta !== 0) {
        return countDelta;
      }

      return left.label.localeCompare(right.label);
    });
}
