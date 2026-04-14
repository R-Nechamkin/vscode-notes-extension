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

	openInEditor(match);
}

function openInEditor(filePath: string): void {
	const editorSpec = process.env.EDITOR ?? process.env.VISUAL ?? 'vi';
	const editorParts = splitCommand(editorSpec);

	if (editorParts.length === 0) {
		console.error('Error: No editor command configured.');
		process.exit(1);
	}

	const [editorCommand, ...editorArgs] = editorParts;
	const result = cp.spawnSync(editorCommand, [...editorArgs, filePath], {
		stdio: 'inherit',
	});

	if (result.error) {
		console.error(
			`Error: Failed to launch editor "${editorSpec}": ${result.error.message}`
		);
		process.exit(1);
	}

	if (result.status !== null && result.status !== 0) {
		process.exit(result.status);
	}

	if (result.signal) {
		console.error(`Error: Editor exited due to signal ${result.signal}.`);
		process.exit(1);
	}
}

function splitCommand(command: string): string[] {
	const parts: string[] = [];
	let current = '';
	let quote: 'single' | 'double' | null = null;
	let escaping = false;

	for (const char of command) {
		if (escaping) {
			current += char;
			escaping = false;
			continue;
		}

		if (char === '\\' && quote !== 'single') {
			escaping = true;
			continue;
		}

		if (char === '"' && quote !== 'single') {
			quote = quote === 'double' ? null : 'double';
			continue;
		}

		if (char === '\'' && quote !== 'double') {
			quote = quote === 'single' ? null : 'single';
			continue;
		}

		if (/\s/.test(char) && quote === null) {
			if (current.length > 0) {
				parts.push(current);
				current = '';
			}
			continue;
		}

		current += char;
	}

	if (escaping) {
		current += '\\';
	}

	if (current.length > 0) {
		parts.push(current);
	}

	return parts;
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
