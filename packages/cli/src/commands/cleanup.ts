import { makeNotes } from "../services/notes-factory";

export function cleanupCommand(args: string[]): void {
	const isDryRun = args.includes("--dry-run");

	const notes = makeNotes();
	const result = notes.cleanupOrphanedImages(isDryRun);

	if (result.deleted.length === 0) {
		console.log("No orphaned images found.");
		return;
	}

	const verb = isDryRun ? "Would delete" : "Deleted";
	console.log(`${verb} ${result.deleted.length} orphaned image(s):`);
	result.deleted.forEach(f => console.log(`  ${f}`));
}
