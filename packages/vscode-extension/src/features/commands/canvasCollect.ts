import * as vscode from "vscode";
import * as path from "path";
import * as fs from "fs";
import { Notes, CanvasDocument, CanvasFileNode } from "@notes/core";

export async function canvasCollect(getNotes: () => Notes) {
	const { root: notesRoot, vault } = getNotes();
	const resources = vault.list().filter(r => r.uri.path.endsWith(".md"));

	if (resources.length === 0) {
		vscode.window.showInformationMessage("Notes: No notes indexed yet.");
		return;
	}

	const items = resources
		.slice()
		.sort((a, b) => a.title.localeCompare(b.title))
		.map(r => ({
			label: r.title,
			description: path.relative(notesRoot, r.uri.path),
			filePath: r.uri.path,
		}));

	const selected = await vscode.window.showQuickPick(items, {
		placeHolder: "Select notes to collect into a new canvas",
		canPickMany: true,
		matchOnDescription: true,
	});

	if (!selected || selected.length === 0) return;

	const canvasName = await vscode.window.showInputBox({
		prompt: "Canvas name",
		placeHolder: "my-collection",
	});
	if (!canvasName) return;

	const filename = canvasName.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".canvas";
	const canvasPath = path.join(notesRoot, filename);

	if (fs.existsSync(canvasPath)) {
		const overwrite = await vscode.window.showWarningMessage(
			`"${filename}" already exists. Overwrite?`,
			{ modal: true },
			"Overwrite"
		);
		if (overwrite !== "Overwrite") return;
	}

	const COL_COUNT = 3;
	const NODE_W = 300;
	const NODE_H = 200;
	const GAP = 40;

	const nodes: CanvasFileNode[] = selected.map((item, i) => ({
		id: `node-${i}`,
		type: "file" as const,
		file: path.relative(notesRoot, item.filePath),
		x: (i % COL_COUNT) * (NODE_W + GAP),
		y: Math.floor(i / COL_COUNT) * (NODE_H + GAP),
		width: NODE_W,
		height: NODE_H,
	}));

	const canvasDoc: CanvasDocument = { nodes, edges: [] };
	fs.writeFileSync(canvasPath, JSON.stringify(canvasDoc, null, 2));

	const doc = await vscode.workspace.openTextDocument(canvasPath);
	await vscode.window.showTextDocument(doc);
}
