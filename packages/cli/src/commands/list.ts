import { makeNotes } from "../services/notes-factory";

export function listCommand(args: string[]): void {
	// Parse --tag and --branch flags
	let tagFilter: string | undefined;
	let branchFilter: string | undefined;

	for (let i = 0; i < args.length; i++) {
		if (args[i] === "--tag" && args[i + 1]) {
			tagFilter = args[++i].toLowerCase();
		} else if (args[i] === "--branch" && args[i + 1]) {
			branchFilter = args[++i];
		}
	}

	const notes = makeNotes();
	const result = notes.listNotes({ tagFilter, branch: branchFilter });

	if (result.status === "error") {
		console.error(result.message);
		process.exit(1);
	}

	const summaries = result.data;

	if (summaries.length === 0) {
		if (branchFilter !== undefined) {
			console.log(`No notes on branch "${branchFilter}".`);
		} else {
			console.log("No notes found.");
		}
		return;
	}

	const colWidth = Math.max(...summaries.map(s => s.rel.length)) + 2;
	for (const { rel, title } of summaries) {
		console.log(`${rel.padEnd(colWidth)}${title}`);
	}
}
