import * as vscode from "vscode";
import * as path from "path";
import * as fs from "fs";
import dayjs from "dayjs";
import { Notes } from "@notes/core";

export async function openDailyNote(getNotes: () => Notes) {
	const { root: notesRoot } = getNotes();
	const config = vscode.workspace.getConfiguration("notes");
	const dailyDir = config.get<string>("dailyNote.directory", "daily");
	const filenameFormat = config.get<string>("dailyNote.filenameFormat", "YYYY-MM-DD");

	const dirPath = path.join(notesRoot, dailyDir);
	fs.mkdirSync(dirPath, { recursive: true });

	const filename = dayjs().format(filenameFormat) + ".md";
	const filePath = path.join(dirPath, filename);

	if (!fs.existsSync(filePath)) {
		const date = dayjs().format("YYYY-MM-DD");
		const title = dayjs().format("MMMM D, YYYY");
		const content = `---\ntitle: ${title}\ndate: ${date}\ntags: daily\n---\n\n# ${title}\n\n`;
		fs.writeFileSync(filePath, content);
	}

	const doc = await vscode.workspace.openTextDocument(filePath);
	await vscode.window.showTextDocument(doc);
}
