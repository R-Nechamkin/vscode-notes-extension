#!/usr/bin/env bash
set -e

cd "$(dirname "$0")"

# ── Install dependencies ─────────────────────────────────────────────────────
echo "Installing dependencies..."
yarn install --frozen-lockfile --ignore-engines --ignore-optional

# ── Build packages in dependency order ───────────────────────────────────────
echo "Building @notes/core..."
yarn workspace @notes/core build

echo "Building @notes/cli..."
yarn workspace @notes/cli build

echo "Building notes-vscode..."
yarn workspace notes-vscode build

echo "Done."
