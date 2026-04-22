export { findMarkdownFiles } from "./find-markdown-files";

// Model types (US1)
export { NoteURI } from "./model/uri";
export { Resource, ResourceLink, Tag, Section, Connection } from "./model/resource";
export { Workspace } from "./model/workspace";
export { IWorkspace } from "./interfaces/IWorkspace";

// Canvas types (US1)
export * from "./model/canvas-types";

// Parsers (US1)
export { parseMarkdown } from "./parser/markdown-parser";
export { parseCanvas } from "./parser/canvas-parser";

// Supporting types (for US2+)
export * from "./notes-types";

// US2: Notes class + DiskWorkspace + graph
export { Notes, ImportNoteResult } from "./notes";
export { DiskWorkspace } from "./model/disk-workspace";
export { buildGraphData } from "./graph/buildGraph";
export type { IResponse } from "./interfaces/IResponse";
