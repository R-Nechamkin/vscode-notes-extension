import { IVault } from "../interfaces/IVault";
import { FileResource } from "./resource";
import { NoteURI } from "./uri";

/**
 * Use this vault to read from multiple vaults at once. It will check each vault in order until it finds a match.
 */
export class CombinedVault extends IVault {
	constructor(private readonly vaults: IVault[]) {
		super();
	}

	get(uri: NoteURI) {
		for (const vault of this.vaults) {
			const resource = vault.get(uri);
			if (resource) return resource;
		}
		return undefined;
	}

	find(target: { uri?: NoteURI; title?: string }) {
		for (const vault of this.vaults) {
			const resource = vault.find(target);
			if (resource) return resource;
		}
		return undefined;
	}

	list() {
		const allResources: FileResource[] = [];
		for (const vault of this.vaults) {
			allResources.push(...vault.list());
		}
		return allResources;
	}

	subscribe(listener: () => void): () => void {
		const unsubscribes = this.vaults.map(vault => vault.subscribe(listener));
		return () => unsubscribes.forEach(unsub => unsub());
	}
}
