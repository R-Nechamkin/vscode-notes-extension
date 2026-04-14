/**
 * Platform-agnostic URI representation.
 * No VS Code dependencies — can run in Node.js or browser.
 */
export class NoteURI {
  constructor(
    public readonly scheme: string,
    public readonly path: string,
    public readonly fragment: string = ''
  ) {}

  static file(filePath: string): NoteURI {
    const posixPath = filePath.replace(/\\/g, '/');
    return new NoteURI('file', posixPath);
  }

  getBasename(): string {
    const parts = this.path.split('/');
    return parts[parts.length - 1] ?? '';
  }

  getDirectory(): string {
    const idx = this.path.lastIndexOf('/');
    return idx >= 0 ? this.path.slice(0, idx) : '';
  }

  getExtension(): string {
    const base = this.getBasename();
    const idx = base.lastIndexOf('.');
    return idx >= 0 ? base.slice(idx) : '';
  }

  resolve(relativePath: string): NoteURI {
    const dir = this.getDirectory();
    const resolved = `${dir}/${relativePath}`.replace(/\/+/g, '/');
    return new NoteURI(this.scheme, resolved, '');
  }

  toString(): string {
    const frag = this.fragment ? `#${this.fragment}` : '';
    return `${this.scheme}://${this.path}${frag}`;
  }

  equals(other: NoteURI): boolean {
    return this.scheme === other.scheme && this.path === other.path;
  }
}
