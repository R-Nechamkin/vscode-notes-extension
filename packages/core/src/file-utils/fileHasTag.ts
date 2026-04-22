export function fileHasTag(content: string, tag: string): boolean {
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
