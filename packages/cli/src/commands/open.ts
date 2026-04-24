import { makeNotes } from "../services/notes-factory";
import { openInEditor } from "../services/openInEditor";

export function openCommand(args: string[]): void {
	const query = args.join(" ").toLowerCase();

	if (!query) {
		console.error("Usage: notes open <title>");
		process.exit(1);
	}

	const notes = makeNotes();
	const match = notes.getBestMatch(query);

	if (!match) {
		console.error(`No notes matching "${args.join(" ")}".`);
		process.exit(1);
	}

	openInEditor(match);
}
