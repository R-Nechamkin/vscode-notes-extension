#!/usr/bin/env bash
set -e

cd "$(dirname "$0")"

echo "Building @notes/cli..."
yarn workspace @notes/cli build

echo "Building notes-vscode..."
yarn workspace notes-vscode build

echo "Packaging extension..."
yarn workspace notes-vscode package-extension

echo "Installing extension..."
yarn workspace notes-vscode install-extension

echo "Done."
