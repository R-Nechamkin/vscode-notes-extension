import { makeNotes } from "../services/notes-factory";
import { confirmYesNo } from "../services/io";

export async function importCommand(args: string[]): Promise<void> {
	const filePath = args[0];
	if (!filePath) {
		console.error("Usage: notes import <file-path>");
		process.exit(1);
	}

	const notes = makeNotes();

	const onOverwrite = () => confirmYesNo("A note with the same name already exists. Overwrite?");

	const result = await notes.importNote({ sourcePath: filePath, onOverwrite });
	if (result.status === "error") {
		console.error(result.message);
	} else {
		console.log(result.message);
	}
}
