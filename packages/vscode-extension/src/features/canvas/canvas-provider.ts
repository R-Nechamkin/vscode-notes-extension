import * as path from 'path';
import * as vscode from 'vscode';
import { NoteURI } from '../../core/model/uri';
import { Workspace } from '../../core/model/workspace';
import { parseCanvas } from './canvas-parser';
import { buildCanvasWebviewHtml } from './canvas-webview';

export class CanvasEditorProvider implements vscode.CustomTextEditorProvider {
  static readonly viewType = 'notes.canvasEditor';

  static register(
    context: vscode.ExtensionContext,
    workspace: Workspace
  ): vscode.Disposable {
    const provider = new CanvasEditorProvider(context, workspace);
    return vscode.window.registerCustomEditorProvider(
      CanvasEditorProvider.viewType,
      provider,
      {
        webviewOptions: { retainContextWhenHidden: true },
        supportsMultipleEditorsPerDocument: false,
      }
    );
  }

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly workspace: Workspace
  ) {}

  async resolveCustomTextEditor(
    document: vscode.TextDocument,
    webviewPanel: vscode.WebviewPanel,
    _token: vscode.CancellationToken
  ): Promise<void> {
    webviewPanel.webview.options = { enableScripts: true };
    webviewPanel.webview.html = buildCanvasWebviewHtml();

    let isUpdatingFromWebview = false;

    const sendToWebview = () => {
      webviewPanel.webview.postMessage({
        type: 'init',
        content: document.getText(),
      });
    };

    const changeSubscription = vscode.workspace.onDidChangeTextDocument(e => {
      if (
        e.document.uri.toString() === document.uri.toString() &&
        !isUpdatingFromWebview
      ) {
        sendToWebview();
      }
    });

    webviewPanel.onDidDispose(() => {
      changeSubscription.dispose();
    });

    webviewPanel.webview.onDidReceiveMessage(async message => {
      switch (message.type) {
        case 'ready':
          sendToWebview();
          break;

        case 'update': {
          isUpdatingFromWebview = true;
          try {
            const edit = new vscode.WorkspaceEdit();
            edit.replace(
              document.uri,
              new vscode.Range(0, 0, document.lineCount, 0),
              message.content
            );
            await vscode.workspace.applyEdit(edit);

            try {
              const canvasDoc = JSON.parse(message.content);
              const resource = parseCanvas(
                NoteURI.file(document.uri.fsPath),
                canvasDoc
              );
              this.workspace.set(resource);
            } catch {
              // Ignore parse errors — canvas may be mid-edit
            }
          } finally {
            isUpdatingFromWebview = false;
          }
          break;
        }

        case 'pickNote': {
          const notes = this.workspace.list().map(r => ({
            label: r.title,
            description: r.uri.path,
            detail: path.basename(r.uri.path),
          }));

          const picked = await vscode.window.showQuickPick(notes, {
            placeHolder: 'Select a note to embed in the canvas',
            matchOnDescription: true,
          });

          if (picked) {
            const relPath = path.relative(
              path.dirname(document.uri.fsPath),
              picked.description
            );
            webviewPanel.webview.postMessage({
              type: 'noteSelected',
              file: relPath,
              x: message.x ?? 0,
              y: message.y ?? 0,
            });
          }
          break;
        }
      }
    });
  }
}
