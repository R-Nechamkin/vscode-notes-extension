import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { Notes, findNoteFiles, NoteURI, parseMarkdown, parseCanvas } from "@notes/core";
import { LOADABLE_VAULTS, resolveLoadTarget } from "./resolveVault";

export function loadVault(notes: Notes, vaultName: string, projectPath: string): void {
	if (!LOADABLE_VAULTS.includes(vaultName as (typeof LOADABLE_VAULTS)[number])) {
		console.log(`Usage: load <vault>  (options: ${LOADABLE_VAULTS.join(", ")})`);
		return;
	}

	const target = resolveLoadTarget(notes, vaultName, projectPath);
	if (!target) {
		console.log(`Vault "${vaultName}" is not configured.`);
		return;
	}

	const { vault, rootPath } = target;

	const timing = vault.loadFiles();

	if (timing) {
		console.log("Timing");
		for (const [key, value] of Object.entries(timing)) {
			console.log(`  ${key}: ${value}`);
		}
	}
}
