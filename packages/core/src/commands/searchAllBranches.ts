import * as cp from "child_process";
import { BranchSearchMatch, BranchSearchOptions } from "../notes-types";

export function searchAllBranches(
	shadowPath: string,
	query: string,
	options?: BranchSearchOptions
): BranchSearchMatch[] {
	let branchOutput: string;
	try {
		branchOutput = cp.execFileSync("git", ["branch", "--list"], {
			cwd: shadowPath,
			encoding: "utf-8",
			stdio: ["pipe", "pipe", "pipe"],
		});
	} catch {
		return [];
	}

	let branches = branchOutput
		.split("\n")
		.map(b => b.trim().replace(/^\*\s*/, ""))
		.filter(b => b.length > 0);

	if (options?.branches && options.branches.length > 0) {
		const allowed = new Set(options.branches);
		branches = branches.filter(b => allowed.has(b));
	}

	const results: BranchSearchMatch[] = [];
	const q = query.toLowerCase();

	for (const branch of branches) {
		let lsOutput: string;
		try {
			lsOutput = cp.execFileSync("git", ["ls-tree", "-r", "--name-only", branch], {
				cwd: shadowPath,
				encoding: "utf-8",
				stdio: ["pipe", "pipe", "pipe"],
			});
		} catch {
			continue;
		}

		const files = lsOutput
			.split("\n")
			.map(f => f.trim())
			.filter(f => f.endsWith(".md") && !f.startsWith("."));

		for (const file of files) {
			let content: string;
			try {
				content = cp.execFileSync("git", ["show", `${branch}:${file}`], {
					cwd: shadowPath,
					encoding: "utf-8",
					stdio: ["pipe", "pipe", "pipe"],
				});
			} catch {
				continue;
			}

			const lines = content.split("\n");
			for (let i = 0; i < lines.length; i++) {
				if (lines[i].toLowerCase().includes(q)) {
					results.push({
						branch,
						fileName: file,
						lineNumber: i + 1,
						content: lines[i],
					});
				}
			}
		}
	}

	return results;
}
