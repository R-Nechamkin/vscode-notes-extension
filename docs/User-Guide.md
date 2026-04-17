# User Guide
## Basic Usage

### Extension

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

### CLI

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

To see all features, check out the [Features](docs/Features.md) page. Plans for future features are in [Future Plans](docs/Future-Plans.md).