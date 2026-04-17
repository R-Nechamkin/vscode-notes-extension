import { describe, it, expect } from '@jest/globals';
import { splitCommand, scoreMatch, getBestMatchFile } from '../../packages/cli/src/commands/open';

// ---------------------------------------------------------------------------
// splitCommand
// ---------------------------------------------------------------------------

describe('splitCommand', () => {
  it('splits a plain command with no args', () => {
    expect(splitCommand('vi')).toEqual(['vi']);
  });

  it('splits a command with space-separated args', () => {
    expect(splitCommand('code --wait')).toEqual(['code', '--wait']);
  });

  it('handles multiple spaces between tokens', () => {
    expect(splitCommand('code   --wait')).toEqual(['code', '--wait']);
  });

  it('preserves content inside double quotes as one token', () => {
    expect(splitCommand('"/usr/bin/my editor" --wait')).toEqual([
      '/usr/bin/my editor',
      '--wait',
    ]);
  });

  it('preserves content inside single quotes as one token', () => {
    expect(splitCommand("'/usr/bin/my editor' --wait")).toEqual([
      '/usr/bin/my editor',
      '--wait',
    ]);
  });

  it('handles backslash escape outside quotes', () => {
    expect(splitCommand('my\\ editor --wait')).toEqual(['my editor', '--wait']);
  });

  it('returns empty array for empty string', () => {
    expect(splitCommand('')).toEqual([]);
  });

  it('returns empty array for whitespace-only string', () => {
    expect(splitCommand('   ')).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// scoreMatch
// ---------------------------------------------------------------------------

describe('scoreMatch', () => {
  const shadowPath = '/home/user/.notes/myapp';

  it('returns 300 for exact basename match at root', () => {
    expect(scoreMatch(`${shadowPath}/my-note.md`, shadowPath, 'my-note')).toBe(
      300
    );
  });

  it('returns 300 for exact title match at root (dashes replaced by spaces)', () => {
    expect(scoreMatch(`${shadowPath}/my-note.md`, shadowPath, 'my note')).toBe(
      300
    );
  });

  it('returns 200 for prefix match on basename at root', () => {
    expect(scoreMatch(`${shadowPath}/my-note.md`, shadowPath, 'my-n')).toBe(200);
  });

  it('returns 200 for prefix match on title at root', () => {
    expect(scoreMatch(`${shadowPath}/my-note.md`, shadowPath, 'my n')).toBe(200);
  });

  it('returns 99 for substring match in relative path at depth 2', () => {
    expect(scoreMatch(`${shadowPath}/sub/my-note.md`, shadowPath, 'sub')).toBe(
      99
    );
  });

  it('returns 0 when there is no match', () => {
    expect(scoreMatch(`${shadowPath}/my-note.md`, shadowPath, 'zzz')).toBe(0);
  });

  it('penalizes deeper files — same tier scores lower at greater depth', () => {
    const root = scoreMatch(`${shadowPath}/my-note.md`, shadowPath, 'my-note');
    const nested = scoreMatch(`${shadowPath}/sub/my-note.md`, shadowPath, 'my-note');
    expect(root).toBeGreaterThan(nested);
    // Both are still in the exact-match tier (200–300 range)
    expect(nested).toBeGreaterThan(200);
  });
});

// ---------------------------------------------------------------------------
// getBestMatchFile
// ---------------------------------------------------------------------------
describe('getBestMatchFile', () => {
  const shadowPath = '/home/user/.notes/myapp';
  const files = [
    `${shadowPath}/my-note.md`,
    `${shadowPath}/another-note.md`,
    `${shadowPath}/sub/my-note.md`,
    `${shadowPath}/sub/other.md`,
  ];

  it('returns exact basename match', () => {
    expect(
      getBestMatchFile(files, shadowPath, 'my-note')
    ).toBe(`${shadowPath}/my-note.md`);
  });

  it('returns exact title match (dashes replaced by spaces)', () => {
    expect(
      getBestMatchFile(files, shadowPath, 'my note')
    ).toBe(`${shadowPath}/my-note.md`);
  });

  it('returns prefix match if no exact', () => {
    expect(
      getBestMatchFile(files, shadowPath, 'ano')
    ).toBe(`${shadowPath}/another-note.md`);
  });

  it('returns substring match in relative path if no better match', () => {
    expect(
      getBestMatchFile(files, shadowPath, 'sub')
    ).toBe(`${shadowPath}/sub/my-note.md`);
  });

  it('returns undefined if no match', () => {
    expect(
      getBestMatchFile(files, shadowPath, 'zzz')
    ).toBeUndefined();
  });

  it('returns highest scoring match if multiple', () => {
    const moreFiles = [
      `${shadowPath}/sub/my-note.md`,
      `${shadowPath}/my-note.md`,
    ];
    // Both match, but root is higher score
    expect(
      getBestMatchFile(moreFiles, shadowPath, 'my-note')
    ).toBe(`${shadowPath}/my-note.md`);
  });
});
