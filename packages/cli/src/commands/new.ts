import { makeNotes } from "../services/notes-factory";

export function newCommand(args: string[]): void {
	const globalIdx = args.indexOf("--global");
	const isGlobal = globalIdx !== -1;
	if (isGlobal) args = args.filter((_, i) => i !== globalIdx);

	const title = args.join(" ");
	if (!title) {
		console.error("Usage: notes new <title> [--global]");
		process.exit(1);
	}

	const notes = makeNotes();

	if (isGlobal) {
		const filePath = notes.createNote(title, { global: true });
		console.log(`Note (global): ${filePath}`);
	} else {
		const filePath = notes.createNote(title);
		console.log(`Note: ${filePath}`);
	}
}
