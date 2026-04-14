import * as path from 'path';
import * as fs from 'fs';
import { getShadowRepo, resolveConfig, findMarkdownFiles } from './shared';

export function searchCommand(args: string[]): void {
  const config = resolveConfig(process.cwd());
  const shadowRepo = getShadowRepo(process.cwd());

  if (!shadowRepo.isInitialized()) {
    console.error('Error: Notes repo not initialized. Run "notes init" first.');
    process.exit(1);
  }

  // Parse positional query and --tag flag
  const positional: string[] = [];
  let tagFilter: string | undefined;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--tag' && args[i + 1]) {
      tagFilter = args[++i].toLowerCase();
    } else {
      positional.push(args[i]);
    }
  }

  const query = positional.join(' ').toLowerCase();

  if (!query) {
    console.error('Usage: notes search <query> [--tag <tag>]');
    process.exit(1);
  }

  const files = findMarkdownFiles(config.shadowPath);
  let totalMatches = 0;

  for (const file of files) {
    let content: string;
    try {
      content = fs.readFileSync(file, 'utf-8');
    } catch {
      continue;
    }

    if (tagFilter !== undefined && !fileHasTag(content, tagFilter)) {
      continue;
    }

    const rel = path.relative(config.shadowPath, file);
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      if (lines[i].toLowerCase().includes(query)) {
        console.log(`${rel}:${i + 1}: ${lines[i]}`);
        totalMatches++;
      }
    }
  }

  if (totalMatches === 0) {
    console.log('No results.');
  }
}

function fileHasTag(content: string, tag: string): boolean {
  const lines = content.split('\n');
  let inFrontmatter = false;

  for (const line of lines) {
    if (line.trim() === '---') {
      if (!inFrontmatter) {
        inFrontmatter = true;
        continue;
      } else {
        break;
      }
    }
    if (!inFrontmatter) break;
    const m = line.match(/^tags:\s*(.+)$/i);
    if (m) {
      const tags = m[1]
        .split(/[,\s]+/)
        .map(t => t.trim().toLowerCase())
        .filter(t => t.length > 0);
      return tags.includes(tag);
    }
  }
  return false;
}
