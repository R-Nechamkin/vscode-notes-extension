import * as path from 'path';
import * as fs from 'fs';
import * as cp from 'child_process';
import { getShadowRepo, resolveConfig, findMarkdownFiles } from '@notes/core';

export function listCommand(args: string[]): void {
  const config = resolveConfig(process.cwd());
  const shadowRepo = getShadowRepo(process.cwd());

  // Parse --tag and --branch flags
  let tagFilter: string | undefined;
  let branchFilter: string | undefined;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--tag' && args[i + 1]) {
      tagFilter = args[++i].toLowerCase();
    } else if (args[i] === '--branch' && args[i + 1]) {
      branchFilter = args[++i];
    }
  }

  if (branchFilter !== undefined) {
    listBranch(config.shadowPath, branchFilter);
    return;
  }

  const files = findMarkdownFiles(config.shadowPath);

  if (files.length === 0) {
    console.log('No notes found.');
    return;
  }

  const rows = getNoteSummaries(files, config.shadowPath, tagFilter);

  if (rows.length === 0) {
    console.log('No notes found.');
    return;
  }

  const colWidth = Math.max(...rows.map(r => r.rel.length)) + 2;
  for (const { rel, title } of rows) {
    console.log(`${rel.padEnd(colWidth)}${title}`);
  }
}

export function getNoteSummaries(
  files: string[],
  shadowPath: string,
  tagFilter?: string
): Array<{ rel: string; title: string }> {
  const rows: Array<{ rel: string; title: string }> = [];
  for (const file of files) {
    const rel = path.relative(shadowPath, file);
    const title = extractTitle(file) ?? path.basename(file, '.md');

    if (tagFilter !== undefined) {
      const tags = extractTags(file);
      if (!tags.some(t => t.toLowerCase() === tagFilter)) continue;
    }

    rows.push({ rel, title });
  }
  return rows;
}

function listBranch(shadowPath: string, branch: string): void {
  let output: string;
  try {
    output = cp.execFileSync('git', ['ls-tree', '-r', '--name-only', branch], {
      cwd: shadowPath,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
  } catch {
    console.error(`Error: Branch "${branch}" not found in notes repo.`);
    process.exit(1);
  }

  const files = output
    .split('\n')
    .map(l => l.trim())
    .filter(l => l.endsWith('.md') && !l.startsWith('.'));

  if (files.length === 0) {
    console.log(`No notes on branch "${branch}".`);
    return;
  }

  for (const file of files) {
    console.log(file);
  }
}

export function extractTitle(filePath: string): string | undefined {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n').slice(0, 20);

    // frontmatter title
    let inFrontmatter = false;
    for (const line of lines) {
      if (line.trim() === '---') {
        inFrontmatter = !inFrontmatter;
        continue;
      }
      if (inFrontmatter) {
        const m = line.match(/^title:\s*(.+)$/i);
        if (m) return m[1].trim();
      }
    }

    // first # heading
    for (const line of lines) {
      const m = line.match(/^#\s+(.+)$/);
      if (m) return m[1].trim();
    }

    return undefined;
  } catch {
    return undefined;
  }
}

export function extractTags(filePath: string): string[] {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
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
        return m[1]
          .split(/[,\s]+/)
          .map(t => t.trim())
          .filter(t => t.length > 0);
      }
    }
    return [];
  } catch {
    return [];
  }
}
