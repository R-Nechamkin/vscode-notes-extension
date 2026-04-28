export { findNoteFiles } from "./find-note-files";

// Model types (US1)
export { NoteURI } from "./model/uri";
export { FileResource, FolderResource, TResource, ResourceLink, Tag, Section, Connection } from "./model/resource";
export { CacheVault } from "./model/cache-vault";
export { IVault } from "./interfaces/IVault";

// Canvas types (US1)
export * from "./model/canvas-types";

// Parsers (US1)
export { parseMarkdown, parseWiklink } from "./parser/markdown-parser";
export { parseCanvas } from "./parser/canvas-parser";

// Supporting types (for US2+)
export * from "./notes-types";
export { searchAllBranches } from "./commands/searchAllBranches";

// US2: Notes class + DiskWorkspace + graph
export { Notes, ImportNoteResult } from "./notes";
export { DiskVault } from "./model/disk-vault";
export { buildGraphData } from "./graph/buildGraph";
export type { IResponse } from "./interfaces/IResponse";
