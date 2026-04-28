# Features

## CLI

- **init** `[project-path]` — Initialize a shadow notes repo for the current project (`~/.notes/<project-name>/`)
- **sync** — Mirror the current project branch into the notes repo
- **status** — Show current sync status (project branch, notes branch, shadow path)
- **new** `<title>` — Create a new note with YAML frontmatter
- **open** `<title>` — Open an existing note by name in `$EDITOR`
- **import** `<file-path>` — Move an existing `.md` file into the notes repo
- **daily** — Create/open today's daily note (in `daily/YYYY-MM-DD.md`)
- **search** `<query> [--tag <tag>] [--all-branches] [--regex]` — Full-text search across notes, optionally filtered by tag. Add `--all-branches` to search every branch in the shadow repo without switching branches; output is prefixed with `[branch-name]`. Add `--regex` to treat the query as a regular expression (case-insensitive).
- **list** `[--tag <tag>] [--branch <branch>]` — List notes, optionally filtered by tag or branch
- **commit** `[message]` — Commit current note changes to the shadow repo
- **`<git-command>`** — Any unknown command is passed through to the shadow repo's git

## Extension Features

### Commands

| Command ID | Description |
|------------|-------------|
| `notes.openNote` | Quick-pick a note by title and open it |
| `notes.createNote` | Prompt for a title and create a new note |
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
| `notes.panels.scope` | `"notes"` | Index only the shadow repo (`notes`) or all workspace markdown (`workspace`) |
| `notes.dailyNote.directory` | `"daily"` | Subdirectory for daily notes |
| `notes.dailyNote.filenameFormat` | `"YYYY-MM-DD"` | Daily note filename format (dayjs format) |
| `notes.templates.directory` | `".notes/templates"` | Directory for note templates |
| `notes.links.format` | `"wikilink"` | Default link format for new links (`wikilink` or `markdown`) |

### Panels

The **Notes Panel** lives in the VS Code activity bar (notebook icon) and contains 4 views:

#### Connections (`notes.connections`)

Shows backlinks and forward links for the currently active editor. Auto-refreshes on editor tab change.

- **Backlinks** section — notes that link to the current note; click any item to open that note
- **Forward Links** section — notes that the current note links to; click any item to open that note

- note: the links must be written as `[[wikilinks]]` in the markdown for them to be recognized and show up in this panel; standard markdown links (`[text](target.md)`) will not be parsed as links for this feature

#### Tags (`notes.tags`)

Shows all tags found across indexed notes, sorted by frequency.

- Each tag row is collapsible and shows the note count as a description
- Expand a tag to see all notes with that tag; click a note to open it
        
#### Notes (`notes.notesList`)

Alphabetical list of all indexed notes.

- Click any note to open it
- **Right-click → Delete Note** — permanently deletes the file (confirms before deleting)

#### Orphans & Placeholders (`notes.orphans`)

Two sub-sections for graph hygiene:

- **Orphans** — notes that have no backlinks at all; click any item to open the note
- **Placeholders** — wikilinks that reference a note that doesn't exist yet (shown as `[[target]]` with a `?` icon and tooltip)

#### Search All Branches (`notes.crossBranchSearch`)

Webview panel for searching across every branch in the shadow repo without switching branches.

- Type a query and press **Enter** or click **Search**
- Toggle the **`.*`** button to treat the query as a regular expression (case-insensitive)
- Results are grouped by **branch → file**, with match counts at each level
- The current branch searches from disk, so uncommitted and untracked files are included
- Click a branch or file header to **collapse/expand** its results
- Hover a branch or file header and click **✕** to **dismiss** it from the current results view
- Each result row shows the line number and a content preview with the matched text highlighted
- Clicking any result opens the file as **readonly** at the matched line, with the match highlighted in the editor — no branch switch required
