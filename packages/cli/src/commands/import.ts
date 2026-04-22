import { getShadowRepo, resolveConfig } from "@notes/core";
import { confirmYesNo } from "../services/io";

export function importCommand(args: string[]): void {
	const filePath = args[0];
	if (!filePath) {
		console.error("Usage: notes import <file-path>");
		process.exit(1);
	}

	const shadowRepo = getShadowRepo(process.cwd());

	function onOverwrite() {
		const overwrite = confirmYesNo(`Error: A note with the same name already exists in the notes repo.`);
		return overwrite;
	}

	shadowRepo.importNote({ sourcePath: filePath, onOverwrite });
}
