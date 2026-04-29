import { Notes, IVault } from "@notes/core";
import { VAULT_NAMES, resolveVault } from "./resolveVault";

function withVault(notes: Notes, vaultName: string, fn: (vault: IVault) => void): void {
	if (!VAULT_NAMES.includes(vaultName as (typeof VAULT_NAMES)[number])) {
		console.log(`Usage: <command> <vault>  (options: ${VAULT_NAMES.join(", ")})`);
		return;
	}

	const vault = resolveVault(notes, vaultName);
	if (!vault) {
		console.log(`Vault "${vaultName}" is not configured.`);
		return;
	}

	fn(vault);
}

export function listVault(notes: Notes, vaultName: string): void {
	withVault(notes, vaultName, vault => {
		const items = vault.list();
		if (items.length === 0) {
			console.log("No notes found.");
			return;
		}
		for (const item of items) {
			const tags = item.tags.length > 0 ? `  [${item.tags.map(t => t.label).join(", ")}]` : "";
			console.log(`${item.title}${tags}`);
		}
	});
}

export function showVault(notes: Notes, vaultName: string, noteTitle: string): void {
	withVault(notes, vaultName, vault => {
		const resource = vault.find({ title: noteTitle });
		if (!resource) {
			console.log(`Note not found: "${noteTitle}"`);
			return;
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
				const linkPath = link.target.uri?.path ? ` (${link.target.uri.path})` : "";
				console.log(`  - ${target}${embed}${alias}${linkPath}`);
			}
		} else {
			console.log(`Links:    (none)`);
		}

		const backlinks = vault.getBacklinks(resource.uri);
		if (backlinks.length > 0) {
			console.log(`Backlinks:`);
			for (const bl of backlinks) {
				const source = vault.get(bl.source);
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
	});
}
