import { makeNotes } from "../services/notes-factory";

export function searchCommand(args: string[]): void {
	const positional: string[] = [];
	let tagFilter: string | undefined;
	let allBranches = false;

	for (let i = 0; i < args.length; i++) {
		if (args[i] === "--tag" && args[i + 1]) {
			tagFilter = args[++i].toLowerCase();
		} else if (args[i] === "--all-branches") {
			allBranches = true;
		} else {
			positional.push(args[i]);
		}
	}

	const query = positional.join(" ").toLowerCase();

	if (!query) {
		console.error("Usage: notes search <query> [--tag <tag>] [--all-branches]");
		process.exit(1);
	}

	const notes = makeNotes();

	if (allBranches) {
		const matches = notes.searchAllBranches(query);
		matches.forEach(match => {
			console.log(`[${match.branch}] ${match.fileName}:${match.lineNumber}: ${match.content}`);
		});
		if (matches.length === 0) {
			console.log("No results.");
		}
		return;
	}

	const matches = notes.search(query, { tagFilter });

	matches.forEach(match => {
		console.log(`${match.fileName}:${match.lineNumber}: ${match.content}`);
	});

	if (matches.length === 0) {
		console.log("No results.");
	}
}
