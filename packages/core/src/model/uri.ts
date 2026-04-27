/**
 * Platform-agnostic URI representation.
 * No VS Code dependencies — can run in Node.js or browser.
 */
export class NoteURI {
	constructor(
		public readonly scheme: string,
		public readonly path: string,
		public readonly fragment: string = ""
	) {}

	static file(filePath: string): NoteURI {
		const posixPath = filePath.replace(/\\/g, "/");
		return new NoteURI("file", posixPath);
	}

	getBasename(): string {
		const parts = this.path.split("/");
		return parts[parts.length - 1] ?? "";
	}

	getDirectory(): string {
		const idx = this.path.lastIndexOf("/");
		return idx >= 0 ? this.path.slice(0, idx) : "";
	}

	getExtension(): string {
		const base = this.getBasename();
		const idx = base.lastIndexOf(".");
		return idx >= 0 ? base.slice(idx) : "";
	}

	resolve(relativePath: string): NoteURI {
		// Separate fragment from path
		const hashIdx = relativePath.indexOf("#");
		const pathPart = hashIdx >= 0 ? relativePath.slice(0, hashIdx) : relativePath;
		const fragment = hashIdx >= 0 ? relativePath.slice(hashIdx + 1) : "";

		const dir = this.getDirectory();
		const raw = `${dir}/${pathPart}`.split("/");

		// Normalize . and .. segments
		const normalized: string[] = [];
		for (const part of raw) {
			if (part === "..") {
				normalized.pop();
			} else if (part !== ".") {
				normalized.push(part);
			}
		}

		return new NoteURI(this.scheme, normalized.join("/"), fragment);
	}

	toString(): string {
		const frag = this.fragment ? `#${this.fragment}` : "";
		return `${this.scheme}://${this.path}${frag}`;
	}

	equals(other: NoteURI): boolean {
		return this.scheme === other.scheme && this.path === other.path;
	}
}
