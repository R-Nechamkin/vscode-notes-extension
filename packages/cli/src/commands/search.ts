import { getShadowRepo } from "@notes/core";

export function searchCommand(args: string[]): void {
	const shadowRepo = getShadowRepo(process.cwd());

	// Parse positional query and --tag flag
	const positional: string[] = [];
	let tagFilter: string | undefined;

	for (let i = 0; i < args.length; i++) {
		if (args[i] === "--tag" && args[i + 1]) {
			tagFilter = args[++i].toLowerCase();
		} else {
			positional.push(args[i]);
		}
	}

	const query = positional.join(" ").toLowerCase();

	if (!query) {
		console.error("Usage: notes search <query> [--tag <tag>]");
		process.exit(1);
	}

	const matches = shadowRepo.search(query, tagFilter);

	matches.forEach(match => {
		console.log(`${match.fileName}:${match.lineNumber}: ${match.content}`);
	});

	if (matches.length === 0) {
		console.log("No results.");
	}
}
