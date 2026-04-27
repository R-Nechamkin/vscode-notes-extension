import { Command } from "commander";
import { makeNotes } from "../services/notes-factory";

export function showCommand(args: string[]): void {
	const program = new Command().argument("<note>", "Note title or path to show").parse(args, { from: "user" });

	const [noteArg] = program.args;

	const notes = makeNotes();

	const resource =
		notes.vault.find({ title: noteArg }) ??
		notes.vault.find({ uri: notes.vault.list().find(r => r.uri.path.includes(noteArg))?.uri });

	if (!resource) {
		console.error(`Note not found: "${noteArg}"`);
		process.exit(1);
	}

	console.log(`Title:    ${resource.title}`);
	console.log(`Path:     ${resource.uri.path}`);

	if (resource.tags.length > 0) {
		console.log(`Tags:     ${resource.tags.map(t => t.label).join(", ")}`);
	} else {
		console.log(`Tags:     (none)`);
	}

	if (resource.links.length > 0) {
		console.log(`Links:`);
		for (const link of resource.links) {
			const target = link.target.title ?? link.target.uri?.path ?? link.rawText;
			const embed = link.isEmbed ? " [embed]" : "";
			const alias = link.alias ? ` (alias: ${link.alias})` : "";
			const path = link.target.uri?.path ? ` (${link.target.uri.path})` : "";
			console.log(`  - ${target}${embed}${alias}${path}`);
		}
	} else {
		console.log(`Links:    (none)`);
	}

	const backlinks = notes.vault.getBacklinks(resource.uri);
	if (backlinks.length > 0) {
		console.log(`Backlinks:`);
		for (const bl of backlinks) {
			const source = notes.vault.get(bl.source);
			console.log(`  - ${source?.title ?? bl.source.path}`);
		}
	} else {
		console.log(`Backlinks: (none)`);
	}

	if (resource.sections.length > 0) {
		console.log(`Sections:`);
		for (const section of resource.sections) {
			const indent = "  ".repeat(section.level - 1);
			console.log(`  ${indent}${"#".repeat(section.level)} ${section.label}`);
		}
	}

	if (Object.keys(resource.properties).length > 0) {
		console.log(`Properties:`);
		for (const [key, value] of Object.entries(resource.properties)) {
			console.log(`  ${key}: ${JSON.stringify(value)}`);
		}
	}
}
