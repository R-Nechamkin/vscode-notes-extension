import * as cp from "child_process";
import * as fs from "fs";
import * as path from "path";
import { BranchSearchMatch, BranchSearchOptions } from "../notes-types";
import { DiskVault } from "../model/disk-vault";
import { Notes } from "../notes";

export function searchAllBranches(notes: Notes, query: string, options?: BranchSearchOptions): BranchSearchMatch[] {
	let branchOutput: string;
	const { root } = notes;
	try {
		branchOutput = cp.execFileSync("git", ["branch", "--list"], {
			cwd: root,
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

	// Detect the currently checked-out branch so we can read from disk for it
	let currentBranch: string | null = null;
	try {
		currentBranch = cp
			.execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
				cwd: root,
				encoding: "utf-8",
				stdio: ["pipe", "pipe", "pipe"],
			})
			.trim();
	} catch {
		// If detection fails, fall through — all branches will use git show
	}

	type MatchResult = { start: number; end: number } | null;
	let matcher: (line: string) => MatchResult;

	if (options?.isRegex) {
		let re: RegExp;
		try {
			re = new RegExp(query, "i");
		} catch {
			return [];
		}
		matcher = (line: string) => {
			const m = re.exec(line);
			return m ? { start: m.index, end: m.index + m[0].length } : null;
		};
	} else {
		const q = query.toLowerCase();
		matcher = (line: string) => {
			const idx = line.toLowerCase().indexOf(q);
			return idx === -1 ? null : { start: idx, end: idx + q.length };
		};
	}

	for (const branch of branches) {
		// For the currently checked-out branch, read from disk so uncommitted
		// changes and new untracked files are included in the results.
		if (branch === currentBranch) {
			const diskFiles = new DiskVault(root).list().map(r => r.uri.path);
			for (const absFile of diskFiles) {
				let content: string;
				try {
					content = fs.readFileSync(absFile, "utf-8");
				} catch {
					continue;
				}
				const relFile = path.relative(root, absFile).replace(/\\/g, "/");
				const lines = content.split("\n");
				for (let i = 0; i < lines.length; i++) {
					const m = matcher(lines[i]);
					if (m) {
						results.push({
							branch,
							fileName: relFile,
							lineNumber: i + 1,
							content: lines[i],
							matchStart: m.start,
							matchEnd: m.end,
						});
					}
				}
			}
			continue;
		}

		let lsOutput: string;
		try {
			lsOutput = cp.execFileSync("git", ["ls-tree", "-r", "--name-only", branch], {
				cwd: root,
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
					cwd: root,
					encoding: "utf-8",
					stdio: ["pipe", "pipe", "pipe"],
				});
			} catch {
				continue;
			}

			const lines = content.split("\n");
			for (let i = 0; i < lines.length; i++) {
				const m = matcher(lines[i]);
				if (m) {
					results.push({
						branch,
						fileName: file,
						lineNumber: i + 1,
						content: lines[i],
						matchStart: m.start,
						matchEnd: m.end,
					});
				}
			}
		}
	}

	// Search global notes (~/.notes/_global/) as a synthetic "_global" branch
	const globalDir = notes.globalNotesPath;
	if (fs.existsSync(globalDir)) {
		const globalFiles = fs.readdirSync(globalDir).filter(f => f.endsWith(".md"));
		for (const file of globalFiles) {
			const absFile = path.join(globalDir, file);
			let content: string;
			try {
				content = fs.readFileSync(absFile, "utf-8");
			} catch {
				continue;
			}
			const lines = content.split("\n");
			for (let i = 0; i < lines.length; i++) {
				const m = matcher(lines[i]);
				if (m) {
					results.push({
						branch: "_global",
						fileName: file,
						lineNumber: i + 1,
						content: lines[i],
						matchStart: m.start,
						matchEnd: m.end,
					});
				}
			}
		}
	}

	return results;
}
