# Folder Architecture Review: packages/vscode-extension

## Scope

- **Folder reviewed**: `packages/vscode-extension/`
- **Directly inspected**: `package.json`, `tsconfig.json`, `src/extension.ts`, all files under `src/core/`, `src/services/`, `src/features/` (including all panels and commands), the full folder tree including `out/`, `static/`, `webview-ui/`
- **Inferred or partially sampled**: The `node_modules/` and `out/` directories were not read. The binary `.vsix` file was not inspected. Test files were not found (none exist yet).

---

## Executive Summary

- The extension is a **branch-aware, Git-backed note-taking system** for VS Code — three tree view panels, five commands, and a shadow Git repo that mirrors the project's active branch.
- Architecture is **cleanly layered**: a VS Code–agnostic core model (`core/model/`, `core/services/`) sits beneath VS Code–specific features, with a clear one-way dependency direction from features → services → core model.
- **State flows through a single `Workspace` observable** — all tree providers subscribe to it, and the scanner drives mutations into it; this is simple, correct, and easy to follow.
- The core model (`NoteURI`, `Resource`, `Workspace`) is already positioned for extraction into a shared monorepo package, but is not yet shared.
- **Major risks**: synchronous Git operations block the UI thread; the custom YAML/regex parser is fragile; no parsed-index cache means a full re-scan on every activation; and several advertised features (graph view, webview-ui) are not implemented.
- No tests exist yet despite Vitest being configured.

---

## Structure Overview

| Area | Responsibility | Key Files or Folders |
|------|----------------|----------------------|
| Entry point | Extension activation, wiring, initialization | `src/extension.ts` |
| Core model | Platform-agnostic data types and state | `src/core/model/` |
| Core services | Markdown + YAML parsing | `src/core/services/` |
| Infrastructure services | Shadow Git repo, file system scanner | `src/services/` |
| Features – commands | User-facing commands (create, daily, import, sync, graph) | `src/features/commands/` |
| Features – panels | Three tree-view data providers | `src/features/panels/` |
| Features – branch sync | Git HEAD watcher + status bar | `src/features/branch-watcher.ts` |
| Build output | Single bundled CommonJS file | `out/extension.js` |
| Placeholders | Empty; reserved for graph view UI | `static/`, `webview-ui/`, `src/features/preview/` |

---

## Architecture Findings

### Entry Points and Composition

`src/extension.ts#activate()` is the single composition root. Activation is event-driven (triggers on `workspaceContains:**/*.md` or when a notes view is opened). The function:

1. Resolves workspace and shadow-repo paths.
2. Instantiates `Workspace` (the central state object).
3. Registers the three `TreeDataProvider` implementations.
4. Creates and conditionally initializes `ShadowRepo`.
5. Activates the workspace scanner and branch watcher.
6. Registers commands.

`deactivate()` is empty — cleanup relies entirely on `context.subscriptions` disposal.

**Verified**: The activation sequence follows a logical order with no circular initialization. Errors during initialization surface via `vscode.window.showErrorMessage()`.

### Module Boundaries and Responsibilities

**`core/model/`** — Pure data layer, zero VS Code imports.
- `NoteURI`: Immutable, scheme-aware URI wrapper. Decouples path handling from `vscode.Uri`.
- `Resource`: Value object holding parsed note data (title, links, tags, sections, frontmatter).
- `Workspace`: In-memory store and observable for `Resource` objects. Exposes `subscribe()` for reactive updates.
- `Connection`: Plain type for a directed link between two `NoteURI`s.

**`core/services/`** — Pure transformation logic, zero VS Code imports.
- `markdown-parser.ts`: Parses raw file text into `Resource` via regex. Handles wikilinks, markdown links, inline tags, frontmatter key-value pairs, and headings.

**`services/`** — Infrastructure with Node.js but no VS Code API.
- `shadow-repo.ts`: Manages the shadow Git repo via `child_process.execFileSync`. Creates, syncs, and auto-commits.
- `workspace-scanner.ts`: Recursively discovers `.md` files, creates VS Code file-system watchers, and populates `Workspace`.

**`features/`** — VS Code–specific presentation and command layer.
- All panel providers implement `TreeDataProvider<T>` and hold a `Workspace` subscription.
- Commands are thin: they gather user input, call `fs`/`path` for file operations, and rely on VS Code dialogs for feedback.
- `branch-watcher.ts` wires the Git HEAD file watcher to `ShadowRepo.sync()` and maintains a status bar item.

**Inferred**: The layering is intentional and well-respected. No cross-layer violations were found.

### Dependency Direction

```
features/panels + features/commands + features/branch-watcher
    ↓
services/ (shadow-repo, workspace-scanner)
    ↓
core/model/ + core/services/
    ↓
(Node.js stdlib, dayjs)
```

VS Code API is used only at the `features/` layer and in `workspace-scanner.ts` (for `vscode.workspace.createFileSystemWatcher`). The core is fully portable.

**Verified**: No upward dependencies exist. `core/` has zero imports from `features/` or `services/`.

### Data and Control Flow

**Initialization (one-time)**:
```
activate()
  → ShadowRepo.init() / sync()
  → workspaceScanner: readdir → parseMarkdown → workspace.set(resource, emitChange=false)
  → workspace.refresh()  ← single bulk notification after full scan
```

**Runtime (reactive)**:
```
File change (create/change/delete)
  → FileSystemWatcher fires
  → workspace.set / workspace.delete (emitChange=true)
  → Workspace.notifyListeners()
  → TreeDataProvider._onDidChangeTreeData.fire()
  → VS Code re-renders tree view
```

**Command flow**:
```
User invokes command
  → vscode.commands handler
  → fs.mkdirSync / writeFileSync
  → vscode.workspace.openTextDocument → vscode.window.showTextDocument
  (scanner picks up new file automatically via watcher)
```

**Branch sync flow**:
```
.git/HEAD changes
  → BranchWatcher FileSystemWatcher fires
  → ShadowRepo.sync()     ← blocking git operations
  → statusBarItem.text updated
```

### Cross-Cutting Concerns

| Concern | Approach | Notes |
|---------|----------|-------|
| Configuration | `vscode.workspace.getConfiguration('notes').get(key, default)` — read inline, not injected | Scattered reads; no central config object |
| Error handling | Try-catch in `parseMarkdown`, `extension.ts`; silent skips in scanner | Inconsistent; some failures silently swallowed |
| Disposal | `context.subscriptions.push(...)` + manual `dispose()` on providers | Correct pattern; properly implemented |
| Date formatting | `dayjs` | Appropriate; minimal |
| Logging | None — only `vscode.window.show*Message()` for user-facing feedback | No structured logging; hard to debug silently |

---

## Strengths

- **Clean layering**: The `core/` package is fully VS Code–independent. This makes the parsing and state logic testable in isolation and portable to a shared monorepo package.
- **Single observable state**: One `Workspace` instance drives all tree-view updates. No fragmented state, no duplication between providers.
- **Minimal external dependencies**: Only `dayjs` is actively used at runtime; `yaml` is present but unused. Bundle stays small.
- **Lazy activation**: Extension only activates when markdown files are present, or when a notes view is opened. Respects VS Code performance expectations.
- **Configurable**: Ten user-facing settings cover the most common customization points (paths, file patterns, daily-note format, link format, sync behavior).
- **Git-based persistence**: Shadow repo provides automatic version history and branch isolation with no database dependency.
- **Resource cleanup**: `context.subscriptions` and `dispose()` patterns are used consistently; no obvious subscription leaks.

---

## Risks and Pain Points

1. **Synchronous Git operations** (`execFileSync` in `shadow-repo.ts`): Blocks the Node.js extension host thread during branch syncs and auto-commits. On large repos or slow filesystems this freezes the UI. No progress indication is shown.

2. **Fragile YAML/frontmatter parser**: The custom regex-based parser in `markdown-parser.ts` handles only flat `key: value` pairs. Nested YAML, arrays, quoted strings, and multi-line values will be silently misread or ignored. This is a brittle foundation as note templates grow.

3. **No parsed-index persistence**: All markdown files are re-parsed from disk on every activation. For workspaces with hundreds or thousands of notes, this startup cost will become noticeable.

4. **No link resolution or validation**: Links extracted from notes are raw strings. The `Workspace.find()` fuzzy-match can be ambiguous. Broken links are not detected or reported.

5. **No tests**: Vitest is configured and there is a `test` script, but no test files exist. The parsing logic, `Workspace` state transitions, and command handlers are untested.

6. **Configuration reads are scattered**: `vscode.workspace.getConfiguration('notes').get(...)` is called inline throughout `extension.ts`, `commands/`, and `branch-watcher.ts`. There is no central config object, making it easy to introduce typos, inconsistent defaults, or miss config changes at runtime.

7. **Placeholder features with registered commands**: `notes.showGraph` is registered and advertised but shows a "coming soon" message. The `webview-ui/` and `static/` directories are empty. This creates a gap between the published surface area and actual functionality.

8. **Status bar always visible**: The notes branch status bar item appears whenever the extension activates, even in workspaces where the user may not actively use branch sync. No setting hides it.

---

## Recommended Improvements

1. **[High] Switch git operations to async** (`execFile` with promises or `simple-git`): Prevents UI freezes. Add a progress notification for sync operations that take more than ~500ms.

2. **[High] Replace custom YAML parser with the bundled `yaml` package**: It is already listed as a dependency but unused. This eliminates the fragile regex parser and correctly handles all YAML types.

3. **[High] Add unit tests for `core/`**: `parseMarkdown`, `Workspace`, and `NoteURI` are pure functions with no VS Code dependency — they are the easiest and highest-value test targets. Add at least happy-path and edge-case coverage before the parser becomes load-bearing.

4. **[Medium] Introduce a central config module**: A single `getConfig()` function (or class) that reads all `notes.*` settings and returns a typed object. Consumed once in `activate()` and passed down. This removes scattered config reads and makes the active configuration inspectable.

5. **[Medium] Persist the parsed index**: Cache the `Workspace` state (e.g., in `context.globalStorageUri`) and invalidate per-file via mtime. Reduces startup cost for large note collections.

6. **[Medium] Add link resolution and broken-link reporting**: Resolve relative and wikilink paths at scan time. Add a diagnostic source for unresolvable links; surface in the Problems panel.

7. **[Low] Extract `core/` into a shared monorepo package** (e.g., `packages/notes-core`): The model and parser are already decoupled. Extraction enables reuse in other packages (CLI, web app) and makes the boundary explicit.

8. **[Low] Make status bar visibility configurable**: Add a `notes.panels.showBranchStatus` setting. Hide the status bar item when `autoSync` is disabled.

---

## Open Questions

1. **Multi-root workspaces**: `extension.ts` uses `vscode.workspace.workspaceFolders[0]` as the project root. Is multi-root workspace support intended? If so, the shadow repo model needs to handle multiple roots.

2. **Shadow repo path conflicts**: The default shadow path is `~/.notes/<projectFolderName>`. What happens with two projects that have the same folder name? Is there collision detection?

3. **Monorepo integration plans**: Is `core/` intended to be extracted into a shared package? Are other packages (`packages/`) already consumers of note-parsing logic, or will they be?

4. **`yaml` dependency**: The `yaml` package is listed in `dependencies` but not imported anywhere. Was it previously used, or is it reserved for future frontmatter parsing? If reserved, it should be noted in a comment; if obsolete, it should be removed.

5. **Windows compatibility**: Shadow repo uses `child_process.execFileSync('git', ...)` with Unix-style path assumptions and `os.homedir()`. Has the extension been tested on Windows?

6. **Graph view timeline**: `notes.showGraph` is a registered command. Is there a planned implementation, or should it be removed from the manifest until ready?

---

## Files Reviewed

| File | Role |
|------|------|
| `package.json` | Extension manifest: activation events, commands, views, configuration schema, build scripts, dependencies |
| `tsconfig.json` | TypeScript compiler config |
| `src/extension.ts` | Composition root, activation sequence |
| `src/core/model/uri.ts` | `NoteURI` — platform-agnostic URI type |
| `src/core/model/resource.ts` | `Resource`, `ResourceLink`, `Tag`, `Section` value types |
| `src/core/model/workspace.ts` | `Workspace` observable state store |
| `src/core/model/index.ts` | Core model barrel export |
| `src/core/services/markdown-parser.ts` | `parseMarkdown` — regex-based note parser |
| `src/core/services/index.ts` | Core services barrel export |
| `src/services/shadow-repo.ts` | `ShadowRepo` — Git shadow repo management |
| `src/services/workspace-scanner.ts` | `activateWorkspaceScanner` — file discovery and watching |
| `src/features/commands/note-commands.ts` | All five command handlers |
| `src/features/panels/connections-panel.ts` | Backlinks/forward-links tree provider |
| `src/features/panels/tags-panel.ts` | Tags tree provider |
| `src/features/panels/notes-list-panel.ts` | Notes list tree provider |
| `src/features/branch-watcher.ts` | Git HEAD watcher, status bar, sync trigger |
