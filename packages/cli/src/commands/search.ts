import { Command } from "commander";
import { makeNotes } from "../services/notes-factory";

export function searchCommand(args: string[]): void {
	const program = new Command()
		.arguments("<query...>")
		.option("--tag <tag>", "Filter by tag")
		.option("--all-branches", "Search all branches")
		.option("--regex", "Treat query as a regular expression")
		.parse(args, { from: "user" });

	const options = program.opts();
	const tagFilter = options.tag?.toLowerCase();
	const isRegex = !!options.regex;
	const allBranches = !!options.allBranches;

	const query = isRegex ? program.args.join(" ") : program.args.join(" ").toLowerCase();

	if (!query) {
		console.error("Usage: notes search <query> [--tag <tag>] [--all-branches] [--regex]");
		process.exit(1);
	}

	if (isRegex) {
		try {
			new RegExp(query);
		} catch {
			console.error(`Invalid regex: ${query}`);
			process.exit(1);
		}
	}

	const notes = makeNotes();

	if (allBranches) {
		const matches = notes.searchAllBranches(query, { isRegex });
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
