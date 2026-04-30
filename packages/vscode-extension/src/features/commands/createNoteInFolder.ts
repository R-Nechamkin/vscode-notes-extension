import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";
import { Notes } from "@notes/core";
import dayjs from "dayjs";

export async function createNoteInFolder(
	getNotes: () => Notes,
	item?: { resourceUri?: vscode.Uri; contextValue?: string }
) {
	const notes = getNotes();
	let targetDir: string;

	if (item?.resourceUri?.fsPath) {
		const fsPath = item.resourceUri.fsPath;
		targetDir = item.contextValue === "folder" ? fsPath : path.dirname(fsPath);
	} else {
		targetDir = notes.root;
	}

	const title = await vscode.window.showInputBox({
		prompt: "Note title",
		placeHolder: "My new note",
	});
	if (!title) return;

	const slug = title
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");
	const filePath = path.join(targetDir, `${slug}.md`);

	if (!fs.existsSync(filePath)) {
		const today = dayjs().format("YYYY-MM-DD");
		const insertH1 = vscode.workspace.getConfiguration("notes").get<boolean>("newNote.insertH1Title", false);
		const body = insertH1 ? `\n# ${title}\n` : "";
		fs.writeFileSync(filePath, `---\ntitle: ${title}\ndate: ${today}\ntags: \n---\n${body}`, "utf-8");
	}

	const doc = await vscode.workspace.openTextDocument(filePath);
	await vscode.window.showTextDocument(doc);
}
