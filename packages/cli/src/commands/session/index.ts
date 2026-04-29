import { prompt, confirmYesNo } from "../../services/io";
import { deriveConfig, makeNotes } from "../../services/notes-factory";
import { loadVault } from "./loadVault";
import { listVault, showVault } from "./vaultCommands";
import { VAULT_NAMES, LOADABLE_VAULTS } from "./resolveVault";
import { Notes } from "@notes/core";

export async function sessionCommand(_args: string[]): Promise<void> {
	const projectPath = process.cwd();
	const config = deriveConfig(projectPath);
	const home = process.env.HOME ?? process.env.USERPROFILE ?? "";
	const notes = new Notes({
		...config,
		global: { path: `${home}/.notes/global` },
		workspace: { path: projectPath },
		enableCache: true,
	});

	console.log('Session started. Type "help" for available commands.');

	while (true) {
		const input = await prompt("> ");
		if (!input) continue;

		const [cmd, ...cmdArgs] = input.split(/\s+/);
		try {
			if (cmd === "load") {
				loadVault(notes, cmdArgs[0], projectPath);
			} else if (cmd === "list") {
				listVault(notes, cmdArgs[0]);
			} else if (cmd === "show") {
				showVault(notes, cmdArgs[0], cmdArgs.slice(1).join(" "));
			} else if (cmd === "done" || cmd === "exit" || cmd === "quit") {
				await exit();
			} else if (cmd === "help") {
				printHelp();
			} else {
				console.log(`Unknown command: "${cmd}". Type "help" for available commands.`);
			}
		} catch (err) {
			console.error(err instanceof Error ? err.message : String(err));
		}
	}
}

async function exit() {
	const confirmed = await confirmYesNo("Are you sure you're done?");
	if (confirmed) {
		console.log("Session ended.");
		process.exit(0);
	}
}

function printHelp(): void {
	console.log(`
Session commands:
  load <vault>         Scan and cache a vault  (options: ${LOADABLE_VAULTS.join(", ")})
  list <vault>         List notes in a vault   (options: ${VAULT_NAMES.join(", ")})
  show <vault> <note>  Show details of a note  (options: ${VAULT_NAMES.join(", ")})
  done                 End the session (with confirmation)
  help                 Show this help
`);
}
