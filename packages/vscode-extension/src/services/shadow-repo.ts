import * as cp from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

export interface ShadowRepoConfig {
  projectPath: string;
  shadowPath: string;
  syncMode: 'branch-mirror';
  defaultBranch?: string;
}

/**
 * Manages the shadow Git repository that stores notes separately
 * from the main project. Handles branch mirroring and auto-commits.
 */
export class ShadowRepo {
  private defaultBranch: string;

  constructor(private config: ShadowRepoConfig) {
    this.defaultBranch = config.defaultBranch ?? 'main';
  }

  /** Check if the shadow repo exists and is initialized */
  isInitialized(): boolean {
    return fs.existsSync(path.join(this.config.shadowPath, '.git'));
  }

  /** Initialize a new shadow git repo */
  init(): void {
    if (this.isInitialized()) return;

    fs.mkdirSync(this.config.shadowPath, { recursive: true });
    this.git('init');
    this.git('checkout', '-b', this.defaultBranch);

    // Write config file
    const configPath = path.join(this.config.shadowPath, '.notes-config.json');
    fs.writeFileSync(
      configPath,
      JSON.stringify(
        {
          projectPath: this.config.projectPath,
          syncMode: this.config.syncMode,
        },
        null,
        2
      )
    );

    // Seed with a README
    const readmePath = path.join(this.config.shadowPath, 'README.md');
    fs.writeFileSync(
      readmePath,
      `# Notes\n\nProject notes for \`${path.basename(this.config.projectPath)}\`.\n`
    );

    // Create templates directory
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

  /** Get the current branch of the main project */
  getProjectBranch(): string | null {
    const headPath = path.join(this.config.projectPath, '.git', 'HEAD');
    if (!fs.existsSync(headPath)) return null;

    const head = fs.readFileSync(headPath, 'utf-8').trim();
    const match = head.match(/^ref: refs\/heads\/(.+)$/);
    return match ? match[1] : null;
  }

  /** Get the current branch of the shadow repo */
  getShadowBranch(): string | null {
    if (!this.isInitialized()) return null;

    const headPath = path.join(this.config.shadowPath, '.git', 'HEAD');
    const head = fs.readFileSync(headPath, 'utf-8').trim();
    const match = head.match(/^ref: refs\/heads\/(.+)$/);
    return match ? match[1] : null;
  }

  /** Auto-commit any pending changes in the shadow repo */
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

  /**
   * Sync the shadow repo branch to match the main project branch.
   * Auto-commits pending changes before switching.
   */
  sync(): { switched: boolean; from: string | null; to: string | null } {
    if (!this.isInitialized()) {
      return { switched: false, from: null, to: null };
    }

    const projectBranch = this.getProjectBranch();
    const shadowBranch = this.getShadowBranch();

    if (!projectBranch || projectBranch === shadowBranch) {
      return { switched: false, from: shadowBranch, to: shadowBranch };
    }

    // Auto-commit before switching
    this.autoCommit(`auto: save notes before switching to ${projectBranch}`);

    // Check if branch exists in shadow repo
    const branches = this.git('branch', '--list')
      .split('\n')
      .map(b => b.trim().replace(/^\*\s*/, ''));

    if (branches.includes(projectBranch)) {
      this.git('checkout', projectBranch);
    } else {
      this.git('checkout', '-b', projectBranch, this.defaultBranch);
    }

    return { switched: true, from: shadowBranch, to: projectBranch };
  }

  /** List all branches in the shadow repo */
  listBranches(): string[] {
    if (!this.isInitialized()) return [];

    return this.git('branch', '--list')
      .split('\n')
      .map(b => b.trim().replace(/^\*\s*/, ''))
      .filter(b => b.length > 0);
  }

  private git(...args: string[]): string {
    const result = cp.execFileSync('git', args, {
      cwd: this.config.shadowPath,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return result;
  }
}

/** Resolve the shadow repo path for a given project */
export function resolveShadowPath(
  projectPath: string,
  configuredPath?: string
): string {
  if (configuredPath) return configuredPath;

  const projectName = path.basename(projectPath);
  const homeDir = process.env.HOME ?? process.env.USERPROFILE ?? '';
  return path.join(homeDir, '.notes', projectName);
}
