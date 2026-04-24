import { makeNotes } from "../services/notes-factory";

export function commitCommand(args: string[]): void {
	const message = args.length > 0 ? args.join(" ") : undefined;
	const notes = makeNotes();
	const committed = notes.autoCommit(message);
	if (committed) {
		console.log(message ? `Committed: ${message}` : "Committed.");
	} else {
		console.log("Nothing to commit.");
	}
}
