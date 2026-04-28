import { Command } from "commander";
import { makeNotes } from "../services/notes-factory";
import { TResource } from "@notes/core/out/model/resource";

export function listCommand(args: string[]): void {
	const program = new Command()
		.option("--tag <tag>", "Filter by tag")
		.option("--branch <branch>", "Filter by branch")
		.option("--all-extensions", "Include all files", false)
		.option("--tree", "display in tree structure", false)
		.parse(args, { from: "user" });

	const options = program.opts();

	const tagFilter = options.tag?.toLowerCase();
	const branchFilter = options.branch;
	const allExtensions = !!options.allExtensions;
	const treeView = !!options.tree;

	const notes = makeNotes();

	if (treeView) {
		const result = notes.vault.listByFolder();

		if (result.length === 0) {
			console.log("No notes indexed yet.");
			return;
		}
		// Display the tree structure
		function displayTree(items: TResource[], indent: string = ""): void {
			for (const item of items) {
				console.log(`${indent}- ${item.title}`);
				if (item.type === "folder" && item.children) {
					displayTree(item.children, indent + "  ");
				}
			}
		}

		displayTree(result);
		return;
	}

	const result = notes.listNotes({ tagFilter, branch: branchFilter, allExtensions });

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
