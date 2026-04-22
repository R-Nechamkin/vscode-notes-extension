import { makeNotes } from "../services/notes-factory";

export function newCommand(args: string[]): void {
	const title = args.join(" ");
	if (!title) {
		console.error("Usage: notes new <title>");
		process.exit(1);
	}

	const notes = makeNotes();
	const filePath = notes.createNote(title);
	console.log(`Note: ${filePath}`);
}
