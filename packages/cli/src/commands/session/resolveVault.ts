import { Notes, IVault, WritableVault } from "@notes/core";

export const VAULT_NAMES = ["main", "workspace", "global", "all"] as const;
export type VaultName = (typeof VAULT_NAMES)[number];

export const LOADABLE_VAULTS = ["main", "workspace", "global"] as const;
export type LoadableVaultName = (typeof LOADABLE_VAULTS)[number];

export function resolveVault(notes: Notes, vaultName: string): IVault | undefined {
	if (!VAULT_NAMES.includes(vaultName as VaultName)) return undefined;
	if (vaultName === "all") return notes.combinedVault;
	if (vaultName === "main") return notes.vault;
	if (vaultName === "global") return notes.globalVault ?? undefined;
	if (vaultName === "workspace") return notes.workspaceVault ?? undefined;
}

export function resolveLoadTarget(
	notes: Notes,
	vaultName: string,
	projectPath: string
): { vault: WritableVault; rootPath: string } | undefined {
	if (vaultName === "main") return { vault: notes.vault, rootPath: notes.root };
	if (vaultName === "global" && notes.globalVault)
		return { vault: notes.globalVault, rootPath: notes.globalNotesPath };
	if (vaultName === "workspace" && notes.workspaceVault)
		return { vault: notes.workspaceVault, rootPath: projectPath };
	return undefined;
}
