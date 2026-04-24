import * as vscode from "vscode";
import { Notes } from "@notes/core";

function getDailyConfig() {
	const config = vscode.workspace.getConfiguration("notes");
	const directory = config.get<string>("dailyNote.directory", "daily");
	const filenameFormat = config.get<string>("dailyNote.filenameFormat", "YYYY-MM-DD");
	return { directory, filenameFormat };
}

export async function openDailyNote(getNotes: () => Notes) {
	const notes = getNotes();
	const config = getDailyConfig();

	const filePath = notes.getDailyNote(config);

	const doc = await vscode.workspace.openTextDocument(filePath);
	await vscode.window.showTextDocument(doc);
}
