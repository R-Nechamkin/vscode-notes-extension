import { makeNotes } from "../services/notes-factory";

export function dailyCommand(_args: string[]): void {
	const notes = makeNotes();
	const filePath = notes.createDailyNote();
	console.log(`Daily note: ${filePath}`);
}
