import * as path from 'path';
import * as cp from 'child_process';
import * as fs from 'fs';

export interface ShadowRepoConfig {
  projectPath: string;
  shadowPath: string;
}

export function resolveConfig(projectPath: string): ShadowRepoConfig {
  const projectName = path.basename(projectPath);
  const homeDir = process.env.HOME ?? process.env.USERPROFILE ?? '';
  return {
    projectPath,
    shadowPath: path.join(homeDir, '.notes', projectName),
  };
}

/**
 * Lightweight ShadowRepo for CLI usage.
 * Mirrors the extension's ShadowRepo class — will be extracted to a shared
 * package (@notes/core) when the codebase matures.
 */
export class ShadowRepoCLI {
  constructor(private config: ShadowRepoConfig) {}

  isInitialized(): boolean {
    return fs.existsSync(path.join(this.config.shadowPath, '.git'));
  }

  init(): void {
    if (this.isInitialized()) return;

    fs.mkdirSync(this.config.shadowPath, { recursive: true });
    this.git('init');
    this.git('checkout', '-b', 'main');

    const configPath = path.join(this.config.shadowPath, '.notes-config.json');
    fs.writeFileSync(
      configPath,
      JSON.stringify(
        {
          projectPath: this.config.projectPath,
          syncMode: 'branch-mirror',
        },
        null,
        2
      )
    );

    const readmePath = path.join(this.config.shadowPath, 'README.md');
    fs.writeFileSync(
      readmePath,
      `# Notes\n\nProject notes for \`${path.basename(this.config.projectPath)}\`.\n`
    );

    const templatesDir = path.join(
      this.config.shadowPath,
      '.notes',
      'templates'
    );
    fs.mkdirSync(templatesDir, { recursive: true });
    fs.writeFileSync(
      path.join(templatesDir, 'default.md'),
      '---\ntitle: ${title}\ndate: ${date}\ntags: \n---\n\n# ${title}\n\n'
    );

    this.git('add', '-A');
    this.git('commit', '-m', 'Initial notes setup');
  }

  getProjectBranch(): string | null {
    const headPath = path.join(this.config.projectPath, '.git', 'HEAD');
    if (!fs.existsSync(headPath)) return null;
    const head = fs.readFileSync(headPath, 'utf-8').trim();
    const match = head.match(/^ref: refs\/heads\/(.+)$/);
    return match ? match[1] : null;
  }

  getShadowBranch(): string | null {
    if (!this.isInitialized()) return null;
    const headPath = path.join(this.config.shadowPath, '.git', 'HEAD');
    const head = fs.readFileSync(headPath, 'utf-8').trim();
    const match = head.match(/^ref: refs\/heads\/(.+)$/);
    return match ? match[1] : null;
  }

  autoCommit(message?: string): boolean {
    if (!this.isInitialized()) return false;
    const status = this.git('status', '--porcelain');
    if (!status.trim()) return false;
    this.git('add', '-A');
    this.git(
      'commit',
      '-m',
      message ?? `auto: save notes at ${new Date().toISOString()}`
    );
    return true;
  }

  sync(): { switched: boolean; from: string | null; to: string | null } {
    if (!this.isInitialized()) {
      return { switched: false, from: null, to: null };
    }

    const projectBranch = this.getProjectBranch();
    const shadowBranch = this.getShadowBranch();

    if (!projectBranch || projectBranch === shadowBranch) {
      return { switched: false, from: shadowBranch, to: shadowBranch };
    }

    this.autoCommit(`auto: save notes before switching to ${projectBranch}`);

    const branches = this.git('branch', '--list')
      .split('\n')
      .map(b => b.trim().replace(/^\*\s*/, ''));

    if (branches.includes(projectBranch)) {
      this.git('checkout', projectBranch);
    } else {
      this.git('checkout', '-b', projectBranch, 'main');
    }

    return { switched: true, from: shadowBranch, to: projectBranch };
  }

  listBranches(): string[] {
    if (!this.isInitialized()) return [];
    return this.git('branch', '--list')
      .split('\n')
      .map(b => b.trim().replace(/^\*\s*/, ''))
      .filter(b => b.length > 0);
  }

  gitPassthrough(command: string, args: string[]): number {
    if (!this.isInitialized()) {
      console.error(`Unknown command: ${command}`);
      return 1;
    }
    const result = cp.spawnSync('git', [command, ...args], {
      cwd: this.config.shadowPath,
      stdio: 'inherit',
    });
    return result.status ?? 0;
  }

  private git(...args: string[]): string {
    return cp.execFileSync('git', args, {
      cwd: this.config.shadowPath,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
  }
}

export function getShadowRepo(projectPath: string): ShadowRepoCLI {
  const config = resolveConfig(projectPath);
  return new ShadowRepoCLI(config);
}

export function findMarkdownFiles(dir: string): string[] {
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
