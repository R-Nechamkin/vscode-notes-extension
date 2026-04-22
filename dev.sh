#!/bin/bash

# Ensure core is linked
echo "Linking @notes/core..."
cd packages/core && yarn link && cd ../..

# Link core into cli and vscode-extension
echo "Linking @notes/core in @notes/cli and notes-vscode..."
cd packages/cli && yarn link "@notes/core" && cd ../..
cd packages/vscode-extension && yarn link "@notes/core" && cd ../..

echo "Starting watchers..."

# Run watchers for all packages
(cd packages/core && yarn watch) &
(cd packages/cli && yarn watch) &
(cd packages/vscode-extension && yarn watch) &

# Wait for all background processes
wait
