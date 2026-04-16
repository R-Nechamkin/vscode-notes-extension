# Notes Program

A branch-aware developer note-taking tool that bridges the gap between OneNote's freeform canvas and the developer-centric nature of local Markdown files.

Stay focused on what matters: your code and your thoughts, without context-switching between tools.

---

## What's the Problem?

Developers currently face a split experience:

- **OneNote** provides freeform, rich writing and cloud backup, but isolates notes from the codebase and makes them invisible to AI assistants like Copilot.
- **Local Markdown** integrates with the IDE and works great with AI tools, but lacks spatial/freeform features and sits awkwardly in version control.

**Notes Program** solves this by combining the best of both: Markdown notes stored in a **separate shadow Git repository** that automatically **mirrors your project's Git branch**. Write naturally in VS Code, let Copilot access your notes, and never lose context when you switch branches.

---

## Key Features

### Phase 1 — Branch-Aware Notes (Current)

- **Shadow Git Repository**: Notes live in a separate repo (e.g., `~/.notes/<project>/`), not in your main project.
- **Automatic Branch Mirroring**: Switch branches in your project → notes automatically sync to the matching branch.
- **VS Code Integration**: Commands, status bar indicator, activity bar panel for browsing notes.
- **CLI Tool**: Use `notes sync`, `notes new`, `notes daily` from the terminal in any project.
- **Backlinks & Graph**: See which notes reference each other.
- **Daily Notes**: Quick access to date-stamped note files.

### Coming Soon

- **Phase 2**: Freeform canvas (`.canvas` files) for OneNote-style spatial writing.
- **Phase 3**: More CLI commands (`search`, `list`, `import`).
- **Phase 4**: OneNote export via `notes push`.
- **Phase 5**: Code anchors, unified search, MCP server.

See [implementation_plan.md](docs/workshop/implementation_plan.md) for the full roadmap.

---

## Quick Start

### Prerequisites

- Node.js 22+
- Git
- VS Code 1.110+

### Install the CLI

From the monorepo root:

```bash
cd packages/cli
npm link
```

> `out/index.js` is already pre-built. Only run `yarn build` if you've made changes to the CLI source.

Verify it's working:

```bash
notes --help
```

### Initialize a project

Run this from the **root of your project** (or workspace root if using a multi-root workspace):

```bash
cd ~/path/to/your/project
notes init
```

This creates `~/.notes/<project-name>/` with the branch-mirrored notes structure. **The VS Code extension requires this step before commands like "Create Note" will work.**

### Install the VS Code Extension

From the monorepo root:

```bash
yarn deploy-extension
```

This builds the `.vsix` and installs it into VS Code in one step. Reload VS Code after it completes — you'll see a notebook icon in the activity bar.

---

## Usage

### VS Code

Open the **Command Palette** (`Ctrl+Shift+P`) and search for `Notes`:

| Command | Shortcut | Description |
|---------|----------|-------------|
| `Notes: Open Daily Note` | `Alt+D` | Create/open today's daily note |
| `Notes: Create Note` | — | Prompt for a title and create a note |
| `Notes: Show Graph` | — | View the note connection graph |
| `Notes: Sync Branch` | — | Manually trigger branch sync |

The **Status Bar** (bottom-left) shows your current notes branch. Click it to sync manually.

The **Notes Panel** (activity bar) includes:
- **Connections**: Backlinks and forward links for the active note
- **Tags**: All tags across notes
- **Notes**: Browse all notes in the shadow repo

### Terminal

```bash
# Show current sync state
notes status

# Switch notes branch (auto-triggered on project branch change)
notes sync

# Create a new note
notes new "API redesign ideas"

# Open today's daily note
notes daily
```

See [user-guide.md](docs/workshop/user-guide.md) for complete documentation.

---

## Project Structure

```
notes-program/
├── packages/
│   ├── cli/                          # Terminal tool
│   │   └── src/commands/
│   │       ├── init.ts               # Initialize shadow repo
│   │       ├── sync.ts               # Mirror branch context
│   │       ├── status.ts             # Show sync status
│   │       ├── new.ts                # Create a new note
│   │       └── daily.ts              # Daily note workflow
│   │
│   └── vscode-extension/             # VS Code extension
│       └── src/
│           ├── core/                 # Platform-agnostic core
│           │   ├── model/            # Note types, URI, workspace graph
│           │   └── services/         # Markdown parser
│           ├── features/
│           │   ├── commands/         # VS Code commands
│           │   ├── panels/           # Backlinks, tags, notes tree views
│           │   └── branch-watcher.ts # .git/HEAD monitoring
│           └── services/
│               ├── shadow-repo.ts    # Shadow git repo management
│               └── workspace-scanner.ts # File watching
│
├── docs/
│   └── workshop/
│       ├── user-guide.md             # User documentation
│       ├── project_goals.md          # High-level vision
│       ├── implementation_plan.md    # Detailed roadmap & architecture
│       └── implementation_approaches.md # Earlier design exploration
│
├── package.json                      # Yarn workspaces root
├── tsconfig.base.json               # Shared TypeScript config
└── .nvmrc                           # Node 22
```

---

## How It Works

### Branch Mirroring

When you switch branches in your main project, the Notes Program automatically mirrors this in the shadow repo:

```
Project repo                   Shadow notes repo
~/.../website/                 ~/.notes/website/

main ──────────────────────►  main
feature/my-work ───────────►  feature/my-work  ← auto-created
bugfix/header ─────────────►  bugfix/header    ← auto-created
```

Each branch's notes are **completely independent**. Switching back to `main` restores the notes you had on `main`.

### File Format

Notes are plain Markdown with YAML frontmatter:

```markdown
---
title: API redesign ideas
date: 2026-04-14
tags: backend, api
---

# API redesign ideas

See also [[database-schema]] and [[rate-limiting]].
```

Wikilinks (`[[…]]`) automatically create backlinks tracked in the graph.

---

## Development

### Build

```bash
yarn build
```

Builds both CLI and extension packages.

### Watch (Extension)

```bash
yarn watch
```

Continuous rebuild for rapid iteration on the extension.

### Lint

```bash
yarn lint
```

### Run CLI Locally

After building:

```bash
cd packages/cli
npm link
notes status
```

### Install Extension Locally

After building:

```bash
yarn package-extension
yarn install-extension
```

Then reload the VS Code window (`Ctrl+Shift+P` → "Developer: Reload Window").

---

## Architecture

The project is split into **platform-agnostic core** and **platform-specific shells**:

- **`src/core/`** (no VS Code dependencies)
  - Data model: `NoteURI`, `Resource`, `Workspace`
  - Markdown parser for links, tags, frontmatter
  - Shared by both CLI and extension

- **CLI** (`packages/cli/`)
  - Headless command-line interface
  - Reuses core model and shadow repo service

- **VS Code Extension** (`packages/vscode-extension/`)
  - Commands, panels, webviews
  - Reuses core model and shadow repo service

---

## Next Steps

See [implementation_status.md](~/.notes/website/implementation_status.md) for what's done and what's next.

**Current focus**: Finishing Phase 1 (branch-aware workflow) and then moving to **Phase 2 (canvas support)**.

---

## Configuration

VS Code settings (under **Notes Program** in Settings UI):

| Setting | Default | Description |
|---------|---------|-------------|
| `notes.shadowRepo.path` | `""` | Override shadow repo path (empty = `~/.notes/<project-name>/`) |
| `notes.shadowRepo.autoSync` | `true` | Auto-sync notes branch when project branch changes |
| `notes.shadowRepo.autoCommit` | `true` | Auto-commit unsaved notes before branch switch |
| `notes.dailyNote.directory` | `"daily"` | Subdirectory for daily notes |
| `notes.dailyNote.filenameFormat` | `"YYYY-MM-DD"` | Daily note filename format |

---

## More Information

- [User Guide](docs/workshop/user-guide.md) — How to use Notes Program
- [Project Goals](docs/workshop/project_goals.md) — Vision and problem statement
- [Implementation Plan](docs/workshop/implementation_plan.md) — Architecture, roadmap, file structure
- [Implementation Status](~/.notes/website/implementation_status.md) — What's done, what's next

---

## License

MIT (or match the parent project's license).
