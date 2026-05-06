# Notes Program

Notes extension for VS Code

---

## What's the Problem?

Writing Markdown notes alongside your code is useful — Copilot can read them, and they stay close to the work they describe. Ideally, those notes would be **branch-scoped**: when you switch branches to work on a different issue, you'd want the notes for *that* issue to appear automatically.

But committing notes directly into your project repository means they get pushed to the remote and become part of the shared codebase — which is not where they belong.

**Notes Program** solves this by storing your notes in a **separate shadow Git repository** that automatically mirrors your project's branch. Write naturally in VS Code, let Copilot read your notes, and never lose context when you switch branches.

---

Basic guide for features is in [User Guide](docs/User-Guide.md).
To see all features, check out the [Features](docs/Features.md) page.
Plans for future features are in [Future Plans](docs/Future-Plans.md).

## Key Features

- **Shadow Git Repository**: Notes live in a separate repo (e.g., `~/.notes/<project>/`), not in your main project.
- **Automatic Branch Mirroring**: Switch branches in your project → notes automatically sync to the matching branch.
- **VS Code Integration**: Commands, status bar indicator, activity bar panel for browsing notes.
- **CLI Tool**: Use `notes sync`, `notes new`, `notes daily` from the terminal in any project.
- **Backlinks & Graph**: See which notes reference each other.
- **Daily Notes**: Quick access to date-stamped note files.

See [Features](docs/Features.md) for the full list.

---

## Quick Start

1. Pull the repo.
2. cd into the repo and run `yarn deploy extension`. 
    - this will build the cli, the extension, and install the extension into VS Code.
3. cd into your project and run `notes init` to initialize the shadow repo for that project.

- now you can start using the extension!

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

Wikilinks (`[[…]]`) and Markdown links (`[text](path/to/file.md)`) automatically create backlinks tracked in the graph.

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

## License

MIT
