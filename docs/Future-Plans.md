# Features we would like to implement
## General
**Folder Support**
- this would include:
    - a tree view in the sidebar for browsing notes by folder
    - the ability to specify a folder when creating a new note
    - the ability to move notes between folders

**Canvas Features**
- support for `.canvas` files which allow freeform spatial organization of notes, similar to how you can write notes in OneNote
    - we already have partial support for this - you can create a `canvas` file with features, but we need a better UI for it
        - currently you can add notes to a canvas, but you can't see the text of the notes or edit them from the canvas view


**OneNote Export**
- the ability to export and import notes to OneNote
- we should be able to do this using the Microsoft Graph API
    - the main issue is that we would need to register the app in Azure
    - and registering the app for our company Microsoft Accounts would require speaking to IT 

**Code Anchors**
- the ability to link to specific code blocks or lines in the project files from notes

**Extension should index all .md files**
- ✅ Done — use `notes.panels.scope = "workspace"` to index all Markdown across every workspace folder

## Extension
**Commands**
- extension command to switch branches 

**Settings**
- allow hiding the status bar

### Sidebar
**More Buttons**
- create a new note
- create a new folder
- commit

**More Options When you Right-Click on a Note**
- rename
- move to folder
- tags

   