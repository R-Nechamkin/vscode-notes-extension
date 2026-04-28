import * as fs from "fs";
import * as path from "path";
import { IVault } from "../src/interfaces/IVault";
import { NoteURI } from "../src/model/uri";
import { parseMarkdown } from "../src/parser/markdown-parser";

export interface VaultTestContext {
	vault: IVault;
	tmpDir: string;
	createNote: (name: string, content: string) => void;
}

export function runVaultTests(
	name: string,
	setup: (tmpDir: string) => IVault | Promise<IVault>,
	createNote: (vault: IVault, tmpDir: string, name: string, content: string) => void
) {
	describe(name, () => {
		let tmpDir: string;
		let vault: IVault;

		beforeEach(async () => {
			const os = await import("os");
			tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "notes-vault-test-"));
			vault = await setup(tmpDir);
		});

		afterEach(() => {
			fs.rmSync(tmpDir, { recursive: true, force: true });
		});

		const internalCreateNote = (name: string, content: string) => {
			createNote(vault, tmpDir, name, content);
		};

		it("list() returns all notes as Resource objects", () => {
			internalCreateNote("note-a.md", "---\ntitle: Note A\ntags: foo\n---\nSee [[note-b]]");
			internalCreateNote("note-b.md", "---\ntitle: Note B\ntags: bar\n---\nContent B");

			const resources = vault.list();
			expect(resources).toHaveLength(2);
		});

		it("get() returns the resource for a given URI", () => {
			internalCreateNote("note-a.md", "---\ntitle: Note A\ntags: foo\n---\nSee [[note-b]]");

			const uri = NoteURI.file(path.join(tmpDir, "note-a.md"));
			const resource = vault.get(uri);
			expect(resource).toBeDefined();
			expect(resource!.title).toBe("Note A");
		});

		it("find() finds a resource by title", () => {
			internalCreateNote("note-b.md", "---\ntitle: Note B\ntags: bar\n---\nContent B");

			const resource = vault.find({ title: "Note B" });
			expect(resource).toBeDefined();
			expect(resource!.title).toBe("Note B");
		});

		describe("getLinks()", () => {
			it("returns an empty array if the note does not exist", () => {
				const uri = NoteURI.file(path.join(tmpDir, "ghost.md"));
				expect(vault.getLinks(uri)).toEqual([]);
			});

			it("returns connections for existing links", () => {
				internalCreateNote("note-a.md", "Link to [[note-b]]");
				internalCreateNote("note-b.md", "Content B");

				const uriA = NoteURI.file(path.join(tmpDir, "note-a.md"));
				const uriB = NoteURI.file(path.join(tmpDir, "note-b.md"));

				const links = vault.getLinks(uriA);
				expect(links).toHaveLength(1);
				expect(links[0].source.path).toBe(uriA.path);
				expect(links[0].target.path).toBe(uriB.path);
			});

			it("returns an empty array if the note has no links", () => {
				internalCreateNote("note-b.md", "Content B");
				const uriB = NoteURI.file(path.join(tmpDir, "note-b.md"));

				expect(vault.getLinks(uriB)).toEqual([]);
			});

			it("filters out links to non-existent notes", () => {
				internalCreateNote("note-a.md", "Link to [[missing]]");
				const uriA = NoteURI.file(path.join(tmpDir, "note-a.md"));

				expect(vault.getLinks(uriA)).toEqual([]);
			});

			it("supports markdown links [title](path)", () => {
				internalCreateNote("note-a.md", "Link to [Note B](note-b.md)");
				internalCreateNote("note-b.md", "Content B");

				const uriA = NoteURI.file(path.join(tmpDir, "note-a.md"));
				const uriB = NoteURI.file(path.join(tmpDir, "note-b.md"));

				const links = vault.getLinks(uriA);
				expect(links).toHaveLength(1);
				expect(links[0].target.path).toBe(uriB.path);
			});
		});

		describe("getBacklinks()", () => {
			it("returns an empty array if no notes link to the target", () => {
				internalCreateNote("note-a.md", "No links here");
				const uriA = NoteURI.file(path.join(tmpDir, "note-a.md"));
				expect(vault.getBacklinks(uriA)).toEqual([]);
			});

			it("returns connections from notes that link to the target", () => {
				internalCreateNote("note-a.md", "Links to [[note-b]]");
				internalCreateNote("note-b.md", "I am the target");
				internalCreateNote("note-c.md", "Also links to [[note-b]]");

				const uriA = NoteURI.file(path.join(tmpDir, "note-a.md"));
				const uriB = NoteURI.file(path.join(tmpDir, "note-b.md"));
				const uriC = NoteURI.file(path.join(tmpDir, "note-c.md"));

				const backlinks = vault.getBacklinks(uriB);
				expect(backlinks).toHaveLength(2);

				const paths = backlinks.map(b => b.source.path);
				expect(paths).toContain(uriA.path);
				expect(paths).toContain(uriC.path);
				expect(backlinks.every(b => b.target.path === uriB.path)).toBe(true);
			});

			it("finds backlinks even if target is linked by title without extension", () => {
				internalCreateNote("note-a.md", "Links to [[note-b]]");
				internalCreateNote("note-b.md", "Target");

				const uriB = NoteURI.file(path.join(tmpDir, "note-b.md"));
				const backlinks = vault.getBacklinks(uriB);

				expect(backlinks).toHaveLength(1);
				expect(backlinks[0].target.path).toBe(uriB.path);
			});
		});
	});
}

export function createDiskNote(_vault: IVault, tmpDir: string, name: string, content: string) {
	fs.writeFileSync(path.join(tmpDir, name), content);
}

export function createCacheNote(vault: IVault, tmpDir: string, name: string, content: string) {
	const filePath = path.join(tmpDir, name);
	fs.writeFileSync(filePath, content);
	const resource = parseMarkdown(NoteURI.file(filePath), content);
	vault.set(resource);
}
