import * as path from 'path';
import * as fs from 'fs';
import * as cp from 'child_process';
import { getShadowRepo, resolveConfig } from './shared';

export function openCommand(args: string[]): void {
	const query = args.join(' ').toLowerCase();

	const config = resolveConfig(process.cwd());
	const shadowRepo = getShadowRepo(process.cwd());

	if (!shadowRepo.isInitialized()) {
		console.error('Error: Notes repo not initialized. Run "notes init" first.');
		process.exit(1);
	}

	const mdFiles = findMarkdownFiles(config.shadowPath);

	if (mdFiles.length === 0) {
		console.log('No notes found.');
		return;
	}

	let match: string | undefined;

	if (query) {
		const scored = mdFiles
			.map(file => ({
				file,
				score: scoreMatch(file, config.shadowPath, query),
			}))
			.filter(entry => entry.score > 0)
			.sort((a, b) => b.score - a.score);

		if (scored.length === 0) {
			console.error(`No notes matching "${args.join(' ')}".`);
			process.exit(1);
		}

		match = scored[0].file;
	} else {
		console.error('Usage: notes open <title>');
		process.exit(1);
	}

	const editor = process.env.EDITOR ?? process.env.VISUAL ?? 'vi';
	cp.spawnSync(editor, [match], { stdio: 'inherit' });
}

function findMarkdownFiles(dir: string): string[] {
	const results: string[] = [];
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		if (entry.name.startsWith('.')) continue;
		const fullPath = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			results.push(...findMarkdownFiles(fullPath));
		} else if (entry.isFile() && entry.name.endsWith('.md')) {
			results.push(fullPath);
		}
	}
	return results;
}

function scoreMatch(filePath: string, shadowPath: string, query: string): number {
	const relative = path.relative(shadowPath, filePath).toLowerCase();
	const basename = path.basename(filePath, '.md').toLowerCase();
	const title = basename.replace(/-/g, ' ');

	if (basename === query || title === query) return 3;
	if (basename.startsWith(query) || title.startsWith(query)) return 2;
	if (relative.includes(query)) return 1;
	return 0;
}
