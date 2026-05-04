# Features

## CLI

- **init** `[project-path]` — Initialize a shadow notes repo for the current project (`~/.notes/<project-name>/`)
- **sync** — Mirror the current project branch into the notes repo
- **status** — Show current sync status (project branch, notes branch, shadow path)
- **new** `<title>` — Create a new note with YAML frontmatter
- **new** `<title> --global` — Create a global note not tied to any branch (saved to `~/.notes/_global/`). Always editable regardless of current branch. Appears in cross-branch search as `_global`.
- **open** `<title>` — Open an existing note by name in `$EDITOR`
- **import** `<file-path>` — Move an existing `.md` file into the notes repo
- **daily** — Create/open today's daily note (in `daily/YYYY-MM-DD.md`)
- **search** `<query> [--tag <tag>] [--all-branches] [--regex]` — Full-text search across notes, optionally filtered by tag. Add `--all-branches` to search every branch in the shadow repo without switching branches; output is prefixed with `[branch-name]`. Add `--regex` to treat the query as a regular expression (case-insensitive).
- **list** `[--tag <tag>] [--branch <branch>]` — List notes, optionally filtered by tag or branch
- **commit** `[message]` — Commit current note changes to the shadow repo
- **session** — Start an interactive REPL session for running multiple commands. Useful for debugging the caching functionality
- **cleanup** `[--dry-run]` — Delete images in the `images/` folder not referenced by any note. Use `--dry-run` to preview without deleting
- **`<git-command>`** — Any unknown command is passed through to the shadow repo's git

## Extension Features

### Commands

| Command ID | Description |
|------------|-------------|
| `notes.openNote` | Quick-pick a note by title and open it |
| `notes.createNote` | Prompt for a title and create a new note |
| `notes.createGlobalNote` | Prompt for a title and create a global note (saved to `~/.notes/_global/`, always editable, appears in cross-branch search as `_global`) |
| `notes.openDailyNote` | Create/open today's daily note (`Alt+D`) |
| `notes.importMarkdown` | Move an existing `.md` file into the notes repo |
| `notes.newCanvas` | Create a new `.canvas` file |
| `notes.canvasExplode` | Write each text node in a canvas as an individual `.md` file |
| `notes.canvasCollect` | Pick multiple notes and collect them into a new canvas |
| `notes.commit` | Commit current note changes (optionally with a message) |
| `notes.deleteNote` | Delete a note (via tree view item or quick-pick) |
| `notes.showGraph` | Open the note connection graph webview |
| `notes.syncBranch` | Manually sync the notes branch to the current project branch |
| `notes.connections.focus` | Focus the Connections panel in the Notes Explorer |
| `notes.createNoteInFolder` | Create a new note inside the folder of the right-clicked tree item |
| `notes.createFolder` | Create a subfolder (and an initial note) inside the right-clicked tree item |
| `notes.pasteImage` | Save clipboard PNG to `images/` at the notes root and insert `![]()` (`Ctrl+Alt+V`) |
| _(auto)_ | Any image file (png/jpg/jpeg/gif/webp/svg) added anywhere in the notes root outside `images/` is automatically moved into `images/` and open-editor references are updated |
| `notes.insertMarkdownLink` | Insert a `[label](url)` markdown link snippet at cursor; wraps selection as label (`Ctrl+K`) |
| `notes.cleanupOrphanedImages` | Delete images in `images/` that are no longer referenced in any note (shows a confirmation dialog) |

### Keybindings

| Key | Command | Context |
|-----|---------|---------|
| `Alt+D` | `notes.openDailyNote` | Global |
| `Ctrl+K` | `notes.insertMarkdownLink` | Markdown editor focused |
| `Ctrl+Alt+V` | `notes.pasteImage` | Markdown editor focused |

> **Note:** `Ctrl+K` overrides VS Code's built-in chord prefix in markdown files. If you need Ctrl+K chords (e.g. `Ctrl+K V` for preview), rebind `notes.insertMarkdownLink` in your keybindings.

### Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `notes.projectPath` | `""` | The path the extension should use for the project that the shadow repo mirrors (empty = `~/web-dev/repos/website`) |
| `notes.shadowRepo.path` | `""` | Override shadow repo path (empty = `~/.notes/<project-name>/`) |
| `notes.shadowRepo.autoSync` | `true` | Auto-sync notes branch when project branch changes |
| `notes.shadowRepo.autoCommit` | `true` | Auto-commit unsaved notes before branch switch |
| `notes.shadowRepo.defaultBranch` | `"main"` | Default branch name when creating new note branches |
| `notes.shadowRepo.autoCommitOnSave` | `false` | Auto-commit whenever a note file is saved |
| `notes.files.include` | `["**/*.md"]` | Glob patterns for files to include as notes |
| `notes.files.exclude` | `["**/node_modules/**", "**/.git/**"]` | Glob patterns for files to exclude |
| `notes.panels.scope` | `"notes"` | `"notes"` = index shadow repo only; `"workspace"` = also show all workspace markdown in a separate **Workspace Files** tab |
| `notes.dailyNote.directory` | `"daily"` | Subdirectory for daily notes |
| `notes.dailyNote.filenameFormat` | `"YYYY-MM-DD"` | Daily note filename format (dayjs format) |
| `notes.templates.directory` | `".notes/templates"` | Directory for note templates |
| `notes.links.format` | `"wikilink"` | Default link format for new links (`wikilink` or `markdown`) |
| `notes.globalNotes.display` | `"separate"` | `"separate"` = global notes in their own **Global Notes** tab; `"merged"` = global notes as a folder inside the main Notes tab |
| `notes.newNote.insertH1Title` | `false` | When creating a new note, prepend an H1 heading with the note title after the frontmatter |
| `notes.images.autoCleanup` | `false` | Automatically delete images from `images/` when their references are removed from any note on save. When `false`, use `Notes: Clean Up Orphaned Images` to remove them manually |

### Panels

The **Notes Panel** lives in the VS Code activity bar (notebook icon) and contains up to 6 views:

#### Connections (`notes.connections`)

Shows backlinks and forward links for the currently active editor. Auto-refreshes on editor tab change.

- **Backlinks** section — notes that link to the current note; click any item to open that note
- **Forward Links** section — notes that the current note links to; click any item to open that note

- note: Links support both `[[wikilink]]` and `[markdown link](path/to/file.md)` formats, and are resolved based on the note's directory and configured link format

#### Tags (`notes.tags`)

Shows all tags found across indexed notes, sorted by frequency.

- Each tag row is collapsible and shows the note count as a description
- Expand a tag to see all notes with that tag; click a note to open it
        
#### Notes (`notes.notesList`)

Alphabetical list of all indexed notes.

- Click any note to open it
- **Right-click a note or folder → New Note Here** — prompt for a title and create a note inside that folder
- **Right-click a note or folder → New Folder Here** — prompt for a folder name, then a first note title (empty folders don't appear in the tree)
- **Right-click → Delete Note** — permanently deletes the file (confirms before deleting); right-clicking empty space shows a quick-pick to select the note to delete
- **Right-click → Make Global Note** — moves the note to `~/.notes/_global/`; also available on empty-space right-click
- **Drag a note** from this panel and **drop it onto the Global Notes panel** (separate mode) or onto the **Global Notes** folder (merged mode) to move it to `~/.notes/_global/`
- When `notes.globalNotes.display` is `"merged"`, a collapsible **Global Notes** folder appears at the bottom showing all notes from `~/.notes/_global/`

#### Global Notes (`notes.globalNotesList`)

Visible when `notes.globalNotes.display` is `"separate"` (default). Lists all notes in `~/.notes/_global/` — not tied to any branch, always present regardless of the current project branch. Click any note to open it.

- **Drag a note** from this panel and **drop it onto the Notes panel** to move it into the shadow repo (current branch)
- **Right-click → Make Branch Note** — moves the note into the current branch's shadow repo; also available on empty-space right-click
- **Right-click → Delete Note** — permanently deletes the file; right-clicking empty space shows a quick-pick

#### Workspace Files (`notes.workspaceFiles`)

Visible when `notes.panels.scope` is `"workspace"`. Shows a browsable folder tree of all `.md`, `.canvas`, and `.log` files in the project directory. These files are kept separate from the shadow notes vault — the Notes panel only shows the shadow repo notes.

#### Search All Branches (`notes.crossBranchSearch`)

Webview panel for searching across every branch in the shadow repo without switching branches.

- Type a query and press **Enter** or click **Search**
- Toggle the **`.*`** button to treat the query as a regular expression (case-insensitive)
- Toggle the **`WS`** button to also search all `.md`/`.canvas` files in the project directory — results appear under a `_workspace` group. Off by default. (Only visible if `notes.panels.scope` is `"workspace"`)
- Results are grouped by **branch → file**, with match counts at each level
- The current branch searches from disk, so uncommitted and untracked files are included
- Click a branch or file header to **collapse/expand** its results
- Hover a branch or file header and click **✕** to **dismiss** it from the current results view
- Each result row shows the line number and a content preview with the matched text highlighted
- Clicking any result opens the file as **readonly** at the matched line, with the match highlighted in the editor — no branch switch required
