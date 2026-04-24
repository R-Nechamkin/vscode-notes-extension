import * as vscode from "vscode";
import * as path from "path";
import * as fs from "fs";
import dayjs from "dayjs";
import { Notes, CanvasDocument, CanvasTextNode } from "@notes/core";

export async function canvasExplode(getNotes: () => Notes, resourceUri?: vscode.Uri) {
	const { root: notesRoot } = getNotes();

	let canvasPath: string | undefined;
	if (resourceUri?.fsPath.endsWith(".canvas")) {
		canvasPath = resourceUri.fsPath;
	} else if (vscode.window.activeTextEditor?.document.uri.fsPath.endsWith(".canvas")) {
		canvasPath = vscode.window.activeTextEditor.document.uri.fsPath;
	} else {
		const picked = await vscode.window.showOpenDialog({
			canSelectMany: false,
			defaultUri: vscode.Uri.file(notesRoot),
			filters: { Canvas: ["canvas"] },
			title: "Select a canvas to explode",
		});
		if (!picked || picked.length === 0) return;
		canvasPath = picked[0].fsPath;
	}

	let canvas: CanvasDocument;
	try {
		canvas = JSON.parse(fs.readFileSync(canvasPath, "utf-8")) as CanvasDocument;
	} catch {
		vscode.window.showErrorMessage("Notes: Failed to parse canvas file.");
		return;
	}

	const textNodes = (canvas.nodes ?? []).filter((n): n is CanvasTextNode => n.type === "text");

	if (textNodes.length === 0) {
		vscode.window.showInformationMessage("Notes: No text nodes found in canvas to explode.");
		return;
	}

	const destDir = path.join(notesRoot, path.basename(canvasPath, ".canvas"));
	fs.mkdirSync(destDir, { recursive: true });

	let created = 0;
	for (const node of textNodes) {
		const headingMatch = node.text.match(/^#\s+(.+)$/m);
		const firstLine = node.text.split("\n")[0].slice(0, 60).trim();
		const title = headingMatch ? headingMatch[1].trim() : firstLine;
		const slug =
			title
				.toLowerCase()
				.replace(/[^a-z0-9]+/g, "-")
				.replace(/^-+|-+$/g, "") || node.id;
		const destPath = path.join(destDir, slug + ".md");
		if (!fs.existsSync(destPath)) {
			const date = dayjs().format("YYYY-MM-DD");
			const body = headingMatch ? node.text : `# ${title}\n\n${node.text}`;
			fs.writeFileSync(destPath, `---\ntitle: ${title}\ndate: ${date}\n---\n\n${body}`);
			created++;
		}
	}

	vscode.window.showInformationMessage(`Notes: Created ${created} note(s) in ${path.relative(notesRoot, destDir)}/`);
}
