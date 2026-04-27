import { NoteURI } from "./uri";
import { FolderResource, FileResource, TResource } from "./resource";

export function listByFolder(resources: FileResource[]): TResource[] {
	if (resources.length === 0) return [];

	const dirs = [...new Set(resources.map(r => r.uri.getDirectory()))];

	const commonPrefix = getCommonDirectoryPrefix(dirs);

	const nodeMap = new Map<string, FolderResource>();

	const getOrCreate = (folderPath: string): FolderResource => {
		if (nodeMap.has(folderPath)) return nodeMap.get(folderPath)!;
		const name = folderPath.slice(folderPath.lastIndexOf("/") + 1) || folderPath;
		const node: FolderResource = {
			title: name,
			uri: NoteURI.file(folderPath),
			type: "folder",
			children: [],
		};
		nodeMap.set(folderPath, node);

		// If this folder is not the common prefix, and it has a parent folder, make sure its parent is part of the tree
		if (folderPath !== commonPrefix && folderPath.includes("/")) {
			const parentPath = folderPath.slice(0, folderPath.lastIndexOf("/"));
			if (parentPath.length >= commonPrefix.length) {
				getOrCreate(parentPath).children.push(node);
			}
		}

		return node;
	};

	for (const resource of resources) {
		getOrCreate(resource.uri.getDirectory()).children.push(resource);
	}

	const rootNode = nodeMap.get(commonPrefix);

	return (rootNode?.children ?? []) as FolderResource[];
}

export function getCommonDirectoryPrefix(dirs: string[]): string {
	if (dirs.length === 0) return "";
	// Find longest common directory-boundary prefix across all dirs
	const sorted = [...dirs].sort();
	const first = sorted[0];
	const last = sorted[sorted.length - 1];
	let i = 0;
	while (i < first.length && first[i] === last[i]) i++;
	let commonPrefix = first.slice(0, i);
	if (commonPrefix.length < first.length && !commonPrefix.endsWith("/")) {
		const idx = commonPrefix.lastIndexOf("/");
		commonPrefix = idx >= 0 ? commonPrefix.slice(0, idx) : "";
	}
	if (commonPrefix.endsWith("/") && commonPrefix.length > 1) {
		commonPrefix = commonPrefix.slice(0, -1);
	}
	return commonPrefix;
}
