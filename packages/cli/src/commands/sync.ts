import { makeNotes } from "../services/notes-factory";

export function syncCommand(_args: string[]): void {
	const notes = makeNotes();
	const result = notes.sync();

	if (result.switched) {
		console.log(`Switched notes branch: ${result.from} → ${result.to}`);
	} else {
		console.log(`Already on branch: ${result.to}`);
	}
}
