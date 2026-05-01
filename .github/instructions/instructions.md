---
applyTo:  '**'
---

# Architecture
- we have 3 packages in this monorepo:
  - `core`: contains the core logic and data structures of the notes program. This is where the main functionality lives.
  - `vscode-extension`: contains the code for the VSCode extension that provides the user interface and integrates with VSCode features.
  - `cli`: contains the code for the command-line interface that allows users to interact with the notes program from the terminal.
  - **IMPORTANT** Whenever possible, put shared logic in `core` and have the other packages depend on it, rather than duplicating code.

**DO NOT DUPLICATE CODE - KEEP IT DRY** 

# Tests
- Instructions global to the machine say not to write tests - you should ignore them for this repo, and follow testing instructions in this file instead.
- We use TDD for the core package
- the other packages do not necessarily need tests
- whenever implementing new work in the core package, first write tests that will verify the implementation is correct, then implement the feature until the tests pass. If the feature already has partial tests, add tests to cover the new changes.
