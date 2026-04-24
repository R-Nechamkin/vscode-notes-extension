import * as path from "path";
import * as fs from "fs";
import { makeNotes, getShadowPath } from "../services/notes-factory";

export function initCommand(args: string[]): void {
	const projectPath = args[0] ? path.resolve(args[0]) : process.cwd();

	if (!fs.existsSync(path.join(projectPath, ".git"))) {
		console.error(`Error: "${projectPath}" is not a git repository`);
		process.exit(1);
	}

	const notes = makeNotes(projectPath);

	if (notes.isInitialized()) {
		console.log(`Notes repo already initialized for "${path.basename(projectPath)}"`);
		return;
	}

	notes.init();
	console.log(`Initialized notes repo at: ${getShadowPath(projectPath)}`);
	console.log(`Tracking project: ${projectPath}`);
}
