import * as os from 'os';
import * as fs from 'fs';
import * as path from 'path';
import * as cp from 'child_process';
import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import {
  resolveConfig,
  findMarkdownFiles,
  ShadowRepoCLI,
  ShadowRepoConfig,
} from '../../packages/cli/src/commands/shared';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeTempDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'notes-test-'));
}

function initGitRepo(dir: string, branch = 'main'): void {
  cp.execFileSync('git', ['init', '-b', branch], { cwd: dir });
  cp.execFileSync('git', ['config', 'user.email', 'test@test.com'], {
    cwd: dir,
  });
  cp.execFileSync('git', ['config', 'user.name', 'Test'], { cwd: dir });
}

function makeConfig(projectPath: string, shadowPath: string): ShadowRepoConfig {
  return { projectPath, shadowPath };
}

// ---------------------------------------------------------------------------
// resolveConfig
// ---------------------------------------------------------------------------

describe('resolveConfig', () => {
  it('derives shadowPath from HOME and project basename', () => {
    const orig = process.env.HOME;
    process.env.HOME = '/tmp/fakehome';
    try {
      const cfg = resolveConfig('/some/project/myapp');
      expect(cfg.projectPath).toBe('/some/project/myapp');
      expect(cfg.shadowPath).toBe('/tmp/fakehome/.notes/myapp');
    } finally {
      process.env.HOME = orig;
    }
  });

  it('falls back to USERPROFILE when HOME is unset', () => {
    const origHome = process.env.HOME;
    const origUserProfile = process.env.USERPROFILE;
    delete process.env.HOME;
    process.env.USERPROFILE = '/tmp/userprofile';
    try {
      const cfg = resolveConfig('/projects/foo');
      expect(cfg.shadowPath).toBe('/tmp/userprofile/.notes/foo');
    } finally {
      process.env.HOME = origHome;
      process.env.USERPROFILE = origUserProfile;
    }
  });
});

// ---------------------------------------------------------------------------
// findMarkdownFiles
// ---------------------------------------------------------------------------

describe('findMarkdownFiles', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = makeTempDir();
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('returns .md files recursively', () => {
    fs.writeFileSync(path.join(tmpDir, 'note.md'), '');
    fs.writeFileSync(path.join(tmpDir, 'readme.txt'), '');
    const sub = path.join(tmpDir, 'sub');
    fs.mkdirSync(sub);
    fs.writeFileSync(path.join(sub, 'nested.md'), '');

    const files = findMarkdownFiles(tmpDir);
    expect(files).toHaveLength(2);
    expect(files.some(f => f.endsWith('note.md'))).toBe(true);
    expect(files.some(f => f.endsWith('nested.md'))).toBe(true);
  });

  it('ignores dot-files and dot-directories', () => {
    fs.writeFileSync(path.join(tmpDir, 'visible.md'), '');
    fs.writeFileSync(path.join(tmpDir, '.hidden.md'), '');
    const dotDir = path.join(tmpDir, '.git');
    fs.mkdirSync(dotDir);
    fs.writeFileSync(path.join(dotDir, 'config.md'), '');

    const files = findMarkdownFiles(tmpDir);
    expect(files).toHaveLength(1);
    expect(files[0].endsWith('visible.md')).toBe(true);
  });

  it('returns empty array for empty directory', () => {
    expect(findMarkdownFiles(tmpDir)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// ShadowRepoCLI
// ---------------------------------------------------------------------------

describe('ShadowRepoCLI', () => {
  let projectDir: string;
  let shadowDir: string;
  let repo: ShadowRepoCLI;

  beforeEach(() => {
    projectDir = makeTempDir();
    shadowDir = makeTempDir();
    initGitRepo(projectDir, 'main');
    repo = new ShadowRepoCLI(makeConfig(projectDir, shadowDir));
  });

  afterEach(() => {
    fs.rmSync(projectDir, { recursive: true, force: true });
    fs.rmSync(shadowDir, { recursive: true, force: true });
  });

  // isInitialized
  describe('isInitialized', () => {
    it('returns false before init', () => {
      expect(repo.isInitialized()).toBe(false);
    });

    it('returns true after init', () => {
      repo.init();
      expect(repo.isInitialized()).toBe(true);
    });
  });

  // init
  describe('init', () => {
    it('creates expected files and directories', () => {
      repo.init();
      expect(fs.existsSync(path.join(shadowDir, '.git'))).toBe(true);
      expect(fs.existsSync(path.join(shadowDir, '.notes-config.json'))).toBe(
        true
      );
      expect(fs.existsSync(path.join(shadowDir, 'README.md'))).toBe(true);
      expect(
        fs.existsSync(path.join(shadowDir, '.notes', 'templates', 'default.md'))
      ).toBe(true);
    });

    it('writes correct projectPath into .notes-config.json', () => {
      repo.init();
      const cfg = JSON.parse(
        fs.readFileSync(path.join(shadowDir, '.notes-config.json'), 'utf-8')
      );
      expect(cfg.projectPath).toBe(projectDir);
      expect(cfg.syncMode).toBe('branch-mirror');
    });

    it('is idempotent — calling init twice does not throw', () => {
      repo.init();
      expect(() => repo.init()).not.toThrow();
    });
  });

  // getProjectBranch
  describe('getProjectBranch', () => {
    it('returns the project branch name', () => {
      expect(repo.getProjectBranch()).toBe('main');
    });

    it('returns null when .git/HEAD does not exist', () => {
      const cfg = makeConfig('/nonexistent/project', shadowDir);
      const r = new ShadowRepoCLI(cfg);
      expect(r.getProjectBranch()).toBeNull();
    });
  });

  // getShadowBranch
  describe('getShadowBranch', () => {
    it('returns null when not initialized', () => {
      expect(repo.getShadowBranch()).toBeNull();
    });

    it('returns "main" after init', () => {
      repo.init();
      expect(repo.getShadowBranch()).toBe('main');
    });
  });

  // autoCommit
  describe('autoCommit', () => {
    it('returns false when not initialized', () => {
      expect(repo.autoCommit()).toBe(false);
    });

    it('returns false on a clean repo', () => {
      repo.init();
      expect(repo.autoCommit()).toBe(false);
    });

    it('returns true and commits when there are uncommitted changes', () => {
      repo.init();
      fs.writeFileSync(path.join(shadowDir, 'new-note.md'), '# New Note\n');
      expect(repo.autoCommit('test commit')).toBe(true);
      const log = cp.execFileSync('git', ['log', '--oneline'], {
        cwd: shadowDir,
        encoding: 'utf-8',
      });
      expect(log).toContain('test commit');
    });
  });

  // listBranches
  describe('listBranches', () => {
    it('returns empty array when not initialized', () => {
      expect(repo.listBranches()).toEqual([]);
    });

    it('returns ["main"] after init', () => {
      repo.init();
      expect(repo.listBranches()).toEqual(['main']);
    });
  });

  // sync
  describe('sync', () => {
    it('returns switched:false when not initialized', () => {
      const result = repo.sync();
      expect(result.switched).toBe(false);
    });

    it('returns switched:false when already on the correct branch', () => {
      repo.init();
      const result = repo.sync();
      expect(result.switched).toBe(false);
      expect(result.from).toBe('main');
    });

    it('switches shadow branch to match project branch', () => {
      repo.init();

      cp.execFileSync('git', ['checkout', '-b', 'feature-x'], {
        cwd: projectDir,
      });

      const result = repo.sync();
      expect(result.switched).toBe(true);
      expect(result.from).toBe('main');
      expect(result.to).toBe('feature-x');
      expect(repo.getShadowBranch()).toBe('feature-x');
    });
  });
});
