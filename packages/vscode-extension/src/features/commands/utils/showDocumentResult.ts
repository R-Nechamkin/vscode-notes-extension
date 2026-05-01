import { IResponse } from "@notes/core";
import * as vscode from "vscode";

export async function showDocumentResult(result: IResponse<{ filePath: string }>) {
	if (result.status !== "success") {
		vscode.window.showErrorMessage(result.message);
		return;
	}
	result.message && vscode.window.showInformationMessage(result.message);
	const doc = await vscode.workspace.openTextDocument(result.data.filePath);
	return vscode.window.showTextDocument(doc);
}
