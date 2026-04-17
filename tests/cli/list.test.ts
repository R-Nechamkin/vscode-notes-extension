import * as os from 'os';
import * as fs from 'fs';
import * as path from 'path';
import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import {
  extractTitle,
  extractTags,
  getNoteSummaries,
} from '../../packages/cli/src/commands/list';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'notes-list-test-'));
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function writeNote(name: string, content: string): string {
  const filePath = path.join(tmpDir, name);
  fs.writeFileSync(filePath, content);
  return filePath;
}

// ---------------------------------------------------------------------------
// extractTitle
// ---------------------------------------------------------------------------

describe('extractTitle', () => {
  it('reads title from frontmatter', () => {
    const f = writeNote(
      'a.md',
      '---\ntitle: My Note\ndate: 2026-01-01\n---\n\n# Other Heading\n'
    );
    expect(extractTitle(f)).toBe('My Note');
  });

  it('falls back to first # heading when no frontmatter title', () => {
    const f = writeNote('b.md', '# Hello World\n\nSome content.');
    expect(extractTitle(f)).toBe('Hello World');
  });

  it('reads # heading when frontmatter has no title field', () => {
    const f = writeNote(
      'c.md',
      '---\ndate: 2026-01-01\n---\n\n# Heading Title\n'
    );
    expect(extractTitle(f)).toBe('Heading Title');
  });

  it('returns undefined when neither frontmatter title nor # heading exists', () => {
    const f = writeNote('d.md', 'Just some plain text.\n');
    expect(extractTitle(f)).toBeUndefined();
  });

  it('returns undefined for a non-existent file', () => {
    expect(extractTitle(path.join(tmpDir, 'nonexistent.md'))).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// extractTags
// ---------------------------------------------------------------------------

describe('extractTags', () => {
  it('parses space-separated tags from frontmatter', () => {
    const f = writeNote('a.md', '---\ntitle: T\ntags: alpha beta gamma\n---\n');
    expect(extractTags(f)).toEqual(['alpha', 'beta', 'gamma']);
  });

  it('parses comma-separated tags from frontmatter', () => {
    const f = writeNote(
      'b.md',
      '---\ntitle: T\ntags: alpha, beta, gamma\n---\n'
    );
    expect(extractTags(f)).toEqual(['alpha', 'beta', 'gamma']);
  });

  it('returns empty array when tags field is absent', () => {
    const f = writeNote('c.md', '---\ntitle: T\ndate: 2026-01-01\n---\n');
    expect(extractTags(f)).toEqual([]);
  });

  it('returns empty array when tags field is blank', () => {
    const f = writeNote('d.md', '---\ntitle: T\ntags: \n---\n');
    expect(extractTags(f)).toEqual([]);
  });

  it('returns empty array when there is no frontmatter', () => {
    const f = writeNote('e.md', '# Just a heading\n');
    expect(extractTags(f)).toEqual([]);
  });

  it('returns empty array for a non-existent file', () => {
    expect(extractTags(path.join(tmpDir, 'nonexistent.md'))).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// getNoteSummaries
// ---------------------------------------------------------------------------

describe('getNoteSummaries', () => {
  it('returns rel and title for each file', () => {
    const f1 = writeNote('a.md', '---\ntitle: Note A\n---\n');
    const f2 = writeNote('b.md', '# Note B\n');
    const files = [f1, f2];
    const rows = getNoteSummaries(files, tmpDir);
    expect(rows).toEqual([
      { rel: 'a.md', title: 'Note A' },
      { rel: 'b.md', title: 'Note B' },
    ]);
  });

  it('falls back to filename if no title or heading', () => {
    const f = writeNote('c.md', 'No title or heading');
    const rows = getNoteSummaries([f], tmpDir);
    expect(rows).toEqual([{ rel: 'c.md', title: 'c' }]);
  });

  it('filters by tag if tagFilter is provided', () => {
    const f1 = writeNote('a.md', '---\ntitle: T\ntags: foo bar\n---\n');
    const f2 = writeNote('b.md', '---\ntitle: T\ntags: baz\n---\n');
    const files = [f1, f2];
    const rows = getNoteSummaries(files, tmpDir, 'foo');
    expect(rows).toEqual([{ rel: 'a.md', title: 'T' }]);
  });

  it('filters tags case-insensitively', () => {
    const f = writeNote('a.md', '---\ntitle: T\ntags: Foo\n---\n');
    const rows = getNoteSummaries([f], tmpDir, 'foo');
    expect(rows).toEqual([{ rel: 'a.md', title: 'T' }]);
  });

  it('returns empty array if no files match tag', () => {
    const f = writeNote('a.md', '---\ntitle: T\ntags: bar\n---\n');
    const rows = getNoteSummaries([f], tmpDir, 'foo');
    expect(rows).toEqual([]);
  });
});
