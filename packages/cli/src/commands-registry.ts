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
import { sessionCommand } from "./commands/session";
import { cleanupCommand } from "./commands/cleanup";

export const commands: Record<string, (args: string[]) => void | Promise<void>> = {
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
	session: sessionCommand,
	cleanup: cleanupCommand,
};
