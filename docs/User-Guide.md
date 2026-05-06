# Notes Program — User Guide

A branch-aware developer note-taking tool. Markdown notes stored in a separate shadow Git repository that automatically mirrors your project's Git branch. Write in VS Code, let Copilot read your notes, never lose context when switching branches.

---

## Table of Contents

- [Setup](#setup)
- [Note Format](#note-format)
- [VS Code Commands](#vs-code-commands)
- [Activity Bar Panels](#activity-bar-panels)
- [Status Bar](#status-bar)
- [Editor Enhancements](#editor-enhancements)
- [Canvas](#canvas)
- [Branch Mirroring](#branch-mirroring)
- [CLI Reference](#cli-reference)
- [Settings](#settings)

---

## Setup

### Prerequisites

- Node.js 22+
- Git
- VS Code 1.110+

### 1. Install the CLI

```bash
cd packages/cli
npm link
```

Verify:

```bash
notes --help
```

### 2. Initialize a project

Run from the root of your project (or workspace root for multi-root workspaces):

```bash
cd ~/path/to/your/project
notes init
```

Creates `~/.notes/<project-name>/` — the shadow repo. **The VS Code extension requires this step before commands like "Create Note" will work.**

### 3. Install the VS Code extension

```bash
yarn deploy-extension
```

Builds and installs the `.vsix`. Reload VS Code — a notebook icon appears in the activity bar.

---

## Note Format

All notes are plain Markdown with YAML frontmatter:

```markdown
---
title: My Note Title
date: 2026-04-14
tags: backend, api
---

# My Note Title

Link to another note with [[note-basename]] or [[note-basename|display text]].
```

Wikilinks (`[[…]]`) and Markdown links (`[text](path/to/file.md)`) create backlinks tracked automatically across all panels and the graph.

---

## VS Code Commands

Open the Command Palette (`Ctrl+Shift+P`) and search `Notes`:

| Command | Shortcut | Description |
|---------|----------|-------------|
| `Notes: Open Note` | — | Quick-pick any indexed note by title and open it |
| `Notes: Create Note` | — | Prompt for a title, create a new `.md` with YAML frontmatter |
| `Notes: Create Global Note` | — | Prompt for a title, create a note in `~/.notes/_global/` — not tied to any branch, always editable, and shows up in **Search All Branches** under the `_global` group |
| `Notes: Open Daily Note` | `Alt+D` | Open or create today's date-stamped note in the `daily/` directory |
| `Notes: Show Graph` | — | Open an interactive webview showing all note connections |
| `Notes: Import Markdown File` | — | Move an existing `.md` file into the shadow repo (removes the source) |
| `Notes: Sync Branch` | — | Manually trigger shadow repo branch sync |
| `Notes: New Canvas` | — | Create a new `.canvas` file and open it in the canvas editor |
| `Notes: Canvas Explode` | — | Extract every text node from a canvas into individual `.md` note files |
| `Notes: Canvas Collect` | — | Multi-select notes and assemble them as file-nodes in a new canvas |
| `Notes: Commit` | — | Commit shadow repo changes with an optional message |
| `Notes: Delete Note` | — | Delete a note with confirmation (closes open editor tabs for it) |
| `Notes: Focus Connections Panel` | — | Bring the Connections panel into view |
| `Notes: Clean Up Orphaned Images` | — | Scan the `images/` folder and delete any images not referenced in any note (shows a confirmation dialog before deleting) |
| _(auto)_ | Any image file (png/jpg/jpeg/gif/webp/svg) dropped or copied into the notes root outside `images/` is automatically moved into `images/` and open-editor references are updated |

**Canvas Explode** and **Canvas Collect** are also available via right-click in the Explorer (on `.canvas` and `.md` files respectively).

---

## Activity Bar Panels

Click the notebook icon in the activity bar. Up to 6 panels:

### Connections

Shows **backlinks** (notes linking to the active note) and **forward links** (notes the active note links to). Refreshes automatically when you switch editor tabs.

### Tags

Lists every `#tag` across all indexed notes. Each tag is expandable to show notes that use it, sorted alphabetically. Click any note to open it.

### Notes

Browsable list of all notes in the shadow repo. Right-click → **Delete Note** to remove a note with confirmation.

Drag a note from this panel and drop it onto the **Global Notes** panel to move it to `~/.notes/_global/`. You can also right-click any note and choose **Make Global Note**.

When `notes.globalNotes.display` is `"merged"`, a collapsible **Global Notes** folder appears at the bottom of this panel.

### Global Notes

Visible when `notes.globalNotes.display` is `"separate"` (default). Lists all files in `~/.notes/_global/` — not tied to any branch. Always visible regardless of which project branch is active. Click any note to open it. Creates the directory automatically when you create your first global note.

Drag a note from this panel and drop it onto the **Notes** panel to move it into the shadow repo (current branch). You can also right-click any note and choose **Make Branch Note**.

### Workspace Files

Visible when `notes.panels.scope` is `"workspace"`. Shows a browsable folder tree of all `.md` and `.canvas` files in your project directory. 

### Search All Branches

Full-text search across every branch in the shadow repo without switching branches.

- Type a query and press **Enter** or **Search**
- Toggle **`.*`** for regex mode (case-insensitive)
- Toggle **`WS`** to also search all `.md`/`.canvas` files in the project directory — results appear under a `_workspace` group. Off by default (can be slow on large codebases). Only visible if `notes.panels.scope` is `"workspace"`.
- Results grouped by **branch → file**; the current branch includes uncommitted and untracked files
- **Global notes** (`~/.notes/_global/`) always appear under a `_global` group — they are never branch-scoped and always included
- Click a branch or file header to collapse/expand its results
- Hover and click **✕** on a branch or file header to dismiss it from the current results
- Clicking any result opens the file at the matched line with the match highlighted — no branch switch required

---

## Status Bar

Bottom-left shows `🗒 <branch-name>` reflecting the current notes branch. Click it to manually trigger a sync.

---

## Editor Enhancements

### Wikilink Autocomplete

Type `[[` in any Markdown file to get an autocomplete dropdown of all indexed notes. Inserts `[[basename]]` and shows the note's tags as documentation in the suggestion.

### Hover & Go-to-Definition

- **Hover** over any `[[wikilink]]` → tooltip with the note's title, tags, and up to 5 section headings, plus an "Open note" link.
- **Ctrl+Click** or `F12` on a `[[wikilink]]` → jump directly to that note file.
- Both support the `[[target|display text]]` pipe syntax.
- If the target note doesn't exist, the hover says "note not found".

### Symbol Navigation

- **`Ctrl+T`** (Go to Symbol in Workspace) — surfaces every note title and every section heading across all indexed notes.
- **`Ctrl+Shift+O`** (Go to Symbol in File) — shows all headings in the currently open note in the breadcrumb and file picker.

### Link Rename Sync

When you rename a `.md` file inside the shadow repo (via F2 or Explorer rename), the extension prompts:

> `"old-name" was renamed to "new-name". Update N note(s) with links pointing to the old name?`

Choosing **Update Links** rewrites all links in other notes automatically.

---

## Canvas

`.canvas` files open in a custom visual editor. A canvas contains nodes and edges stored as JSON.

**Node types:**
- `text` — inline text written directly on the canvas. Click the language badge (shown as `txt`, `md`, or the language name) to change the language. Supports Plain Text, Markdown (rendered preview), and any code language (syntax-highlighted preview via Shiki).
- `file` — a reference to an existing `.md` note

### Creating a canvas

`Notes: New Canvas` from the Command Palette. The file opens in the visual editor immediately.

### Canvas Explode

`Notes: Canvas Explode` — converts every `text` node in a canvas into a standalone `.md` file. Files land in a subdirectory named after the canvas (e.g., `my-canvas/`). The first heading becomes the note title. Existing files are not overwritten.

### Canvas Collect

`Notes: Canvas Collect` — multi-select notes from a quick-pick list, name the canvas, and the command creates a `.canvas` file with each selected note as a `file` node arranged in a 3-column grid.

---

## Branch Mirroring

The extension watches `.git/HEAD`. When you switch branches in your project, the shadow repo automatically checks out (or creates) a matching branch:

```
Project repo                   Shadow notes repo (~/.notes/<project>/)

main ──────────────────────►  main
feature/my-feature ────────►  feature/my-feature   ← auto-created
bugfix/header ─────────────►  bugfix/header         ← auto-created
```

Each branch's notes are fully independent. Switching back to `main` restores the notes you had on `main`.

Before each auto-sync, uncommitted changes are auto-committed (controlled by `notes.shadowRepo.autoCommit`). A status bar notification confirms every switch.

---

## CLI Reference

All commands run from **your project directory** (not the shadow repo):

| Command | Description |
|---------|-------------|
| `notes init` | Initialize the shadow repo for the current project |
| `notes status` | Show current branch sync state |
| `notes sync` | Manually mirror the current project branch to the shadow repo |
| `notes new "My Title"` | Create a new note with YAML frontmatter |
| `notes new "My Title" --global` | Create a global note in `~/.notes/_global/` — always editable regardless of branch; appears in cross-branch search as `_global` |
| `notes daily` | Open or create today's daily note |
| `notes list` | List all notes in the shadow repo |
| `notes open` | Interactive picker to open a note in your default editor |
| `notes search <query>` | Full-text search across all notes |
| `notes search <query> --tag <tag>` | Full-text search filtered by tag |
| `notes search <query> --all-branches` | Search every branch without switching |
| `notes search <query> --regex` | Treat query as a regular expression |
| `notes rename <old-key> <new-key>` | Rename a note and update all links |
| `notes commit [message]` | Commit shadow repo changes |
| `notes import <file>` | Import an existing Markdown file into the shadow repo |
| `notes cleanup` | Delete images in `images/` not referenced by any note |
| `notes cleanup --dry-run` | Preview which images would be deleted without deleting them |
| `notes session` | Start an interactive REPL session for running multiple commands |

---

## Settings

Configure under **Settings → Notes Program** or in `settings.json`:

| Setting | Default | Description |
|---------|---------|-------------|
| `notes.shadowRepo.path` | `""` | Override shadow repo path. Empty = `~/.notes/<project-name>/` |
| `notes.shadowRepo.autoSync` | `true` | Auto-sync branch when the project branch changes |
| `notes.shadowRepo.autoCommit` | `true` | Auto-commit unsaved notes before each branch switch |
| `notes.shadowRepo.defaultBranch` | `"main"` | Default branch name when creating the shadow repo |
| `notes.shadowRepo.autoCommitOnSave` | `false` | Commit the shadow repo whenever any note is saved |
| `notes.files.include` | `["**/*.md"]` | Glob patterns for files to index as notes |
| `notes.files.exclude` | `["**/node_modules/**", "**/.git/**"]` | Glob patterns to exclude from indexing |
| `notes.panels.scope` | `"notes"` | `"notes"` = shadow repo only; `"workspace"` = also show a **Workspace Files** tab with all project markdown |
| `notes.dailyNote.directory` | `"daily"` | Subdirectory in the shadow repo for daily notes |
| `notes.dailyNote.filenameFormat` | `"YYYY-MM-DD"` | Filename format for daily notes (dayjs format) |
| `notes.templates.directory` | `".notes/templates"` | Directory for note templates |
| `notes.links.format` | `"wikilink"` | Default link format: `"wikilink"` (`[[…]]`) or `"markdown"` (`[…](…)`) |
| `notes.globalNotes.display` | `"separate"` | `"separate"` = global notes in their own sidebar tab; `"merged"` = global notes as a folder inside the Notes tab |
| `notes.newNote.insertH1Title` | `false` | When creating a new note, prepend an H1 heading with the note title after the frontmatter |
| `notes.images.autoCleanup` | `false` | Automatically delete images from `images/` when their references are removed from any note on save. When `false`, run **Notes: Clean Up Orphaned Images** (or `notes cleanup`) to remove them manually |
