#!/usr/bin/env node

import { initCommand } from './commands/init';
import { syncCommand } from './commands/sync';
import { statusCommand } from './commands/status';
import { newCommand } from './commands/new';
import { openCommand } from './commands/open';
import { importCommand } from './commands/import';
import { dailyCommand } from './commands/daily';
import { searchCommand } from './commands/search';
import { listCommand } from './commands/list';
import { commitCommand } from './commands/commit';
import { getShadowRepo } from './commands/shared';

const args = process.argv.slice(2);
const command = args[0];
const rest = args.slice(1);

const commands: Record<string, (args: string[]) => void> = {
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
};

if (!command || command === '--help' || command === '-h') {
  printHelp();
  process.exit(0);
}

const handler = commands[command];
if (!handler) {
  const status = getShadowRepo(process.cwd()).gitPassthrough(command, rest);
  process.exit(status);
}

handler(rest);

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
  commit [message]             Commit current note changes
  <git-command> [args...]      Pass through any git command to the notes repo

Options:
  --help, -h                   Show this help
`);
}
