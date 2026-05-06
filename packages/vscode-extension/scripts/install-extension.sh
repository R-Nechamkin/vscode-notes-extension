#!/usr/bin/env bash
set -e

cd "$(dirname "$0")/.."

VSIX=$(ls *.vsix 2>/dev/null | head -n 1)
if [[ -z "$VSIX" ]]; then
  echo "ERROR: No .vsix file found." >&2
  exit 1
fi

# On Windows, 'code' in Git Bash opens the GUI — 'code.cmd' invokes the CLI.
if command -v code.cmd &>/dev/null; then
  CODE_CMD="code.cmd"
elif command -v code &>/dev/null; then
  CODE_CMD="code"
else
  echo "ERROR: No VS Code binary found on PATH." >&2
  exit 1
fi

echo "Installing $VSIX with $CODE_CMD..."
"$CODE_CMD" --install-extension "$VSIX" --force
echo "Done. Reload VS Code to activate the extension."
