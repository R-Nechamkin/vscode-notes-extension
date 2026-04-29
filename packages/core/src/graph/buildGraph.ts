import { WritableVault } from "../interfaces/IVault";
import { GraphNode, GraphEdge } from "../notes-types";

export function buildGraphData(workspace: WritableVault): { nodes: GraphNode[]; edges: GraphEdge[] } {
	const resources = workspace.list();
	const nodes: GraphNode[] = resources.map(r => ({
		id: r.uri.path,
		label: r.title,
	}));

	const edges: GraphEdge[] = [];
	for (const resource of resources) {
		const links = workspace.getLinks(resource.uri);
		for (const link of links) {
			edges.push({ source: resource.uri.path, target: link.target.path });
		}
	}

	return { nodes, edges };
}
