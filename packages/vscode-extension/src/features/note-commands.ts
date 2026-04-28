import * as vscode from "vscode";
import * as path from "path";
import * as fs from "fs";
import dayjs from "dayjs";
import { Notes } from "@notes/core";
import type { CanvasDocument, CanvasTextNode, CanvasFileNode } from "@notes/core";
import { openNote } from "./commands/openNote";
import { createNote } from "./commands/createNote";
import { createGlobalNote } from "./commands/createGlobalNote";
import { openDailyNote } from "./commands/openDailyNote";
import { importMarkdown } from "./commands/importMarkdown";
import { newCanvas } from "./commands/newCanvas";
import { canvasExplode } from "./commands/canvasExplode";
import { canvasCollect } from "./commands/canvasCollect";
import { commit } from "./commands/commit";
import { deleteNote } from "./commands/deleteNote";

export function activateCommands(context: vscode.ExtensionContext, getNotes: () => Notes): void {
	const registerCommand = (command: string, callback: (getNotes: () => Notes, ...args: any[]) => void) => {
		context.subscriptions.push(
			vscode.commands.registerCommand(`notes.${command}`, (...args: any[]) => callback(getNotes, ...args))
		);
	};

	registerCommand("openNote", openNote);
	registerCommand("createNote", createNote);
	registerCommand("createGlobalNote", createGlobalNote);
	registerCommand("openDailyNote", openDailyNote);
	registerCommand("importMarkdown", importMarkdown);
	registerCommand("newCanvas", newCanvas);
	registerCommand("canvasExplode", canvasExplode);
	registerCommand("canvasCollect", canvasCollect);
	registerCommand("commit", commit);
	registerCommand("deleteNote", deleteNote);
}
