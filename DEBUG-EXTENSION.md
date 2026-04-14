# Extension Activation Failure — Investigation

## Symptoms
- All 3 sidebar panels: "There is no data provider registered that can provide view data"
- `notes.createNote` command: "command not found"
- Extension is installed (`notes-program.notes-vscode@0.1.0`) but NOT activating

## Root Cause
The extension has runtime dependencies (`dayjs`, `yaml`) declared in package.json,
but the installed VSIX has **no `node_modules/` directory**.

- `package-extension` script uses `vsce package --no-dependencies`
- `--no-dependencies` tells vsce to skip installing production deps in the VSIX
- Build step is plain `tsc` with no bundler — outputs separate `.js` files
- `note-commands.ts` does `import dayjs from 'dayjs'`
- At runtime, Node's `require('dayjs')` fails → activation crashes entirely
- No providers, no commands get registered

## Fix: Add esbuild bundler
Bundle all source + deps into a single `out/extension.js` file using esbuild.
This is the standard approach for VS Code extensions.

Changes needed:
1. Install `esbuild` as devDependency
2. Update `build` script to use esbuild instead of tsc
3. Keep `tsc` for type-checking only (new `typecheck` script)
4. Update `main` in package.json if output path changes
5. Rebuild, repackage, reinstall
