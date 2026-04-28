#!/usr/bin/env node

import { initCommand } from "./commands/init";
import { syncCommand } from "./commands/sync";
import { statusCommand } from "./commands/status";
import { newCommand } from "./commands/new";
import { openCommand } from "./commands/open";
import { importCommand } from "./commands/import";
import { dailyCommand } from "./commands/daily";
import { searchCommand } from "./commands/search";
import { listCommand } from "./commands/list";
import { commitCommand } from "./commands/commit";
import { renameCommand } from "./commands/rename";
import { showCommand } from "./commands/show";
import { makeNotes } from "./services/notes-factory";

const args = process.argv.slice(2);
const command = args[0];
const rest = args.slice(1);

const commands: Record<string, (args: string[]) => void | Promise<void>> = {
	init: initCommand,
	sync: syncCommand,
	status: statusCommand,
	new: newCommand,
	open: openCommand,
	import: importCommand,
	daily: dailyCommand,
	search: searchCommand,
	list: listCommand,
	commit: commitCommand,
	rename: renameCommand,
	show: showCommand,
};

if (!command || command === "--help" || command === "-h") {
	printHelp();
	process.exit(0);
}

const INIT_NOT_REQUIRED = new Set(["init", "status"]);

const handler = commands[command];

const notes = makeNotes();

if (!INIT_NOT_REQUIRED.has(command) && !notes.isInitialized()) {
	console.error('Error: Notes repo not initialized. Run "notes init" first.');
	process.exit(1);
}

if (!handler) {
	const status = notes.gitPassthrough(command, rest);
	process.exit(status);
}

Promise.resolve(handler(rest)).catch(err => {
	console.error(err instanceof Error ? err.message : String(err));
	process.exit(1);
});

function printHelp(): void {
	console.log(`
notes — Branch-aware developer notes

Usage: notes <command> [options]

Commands:
  init [project-path]          Initialize a shadow notes repo for a project
  sync                         Sync notes branch to match the project branch
  status                       Show current sync status
  new [title]                  Create a new note
  open <title>                 Open an existing note by name
  import <file-path>           Move an existing Markdown file into notes
  daily                        Create/open today's daily note
  search <query> [--tag <tag>] Full-text search across notes
  list [--tag <tag>]           List notes, optionally filtered by tag
       [--branch <branch>]     List notes on a specific branch
  show <note>                  Show parsed details of a note (tags, links, backlinks, sections)
  commit [message]             Commit current note changes
  <git-command> [args...]      Pass through any git command to the notes repo

Options:
  --help, -h                   Show this help
`);
}
