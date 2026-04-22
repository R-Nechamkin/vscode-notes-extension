import { makeNotes, getShadowPath } from "../services/notes-factory";

export function statusCommand(_args: string[]): void {
	const notes = makeNotes();

	if (!notes.isInitialized()) {
		console.log("Status: Not initialized");
		console.log(`  Shadow path: ${getShadowPath()} (does not exist)`);
		console.log('  Run "notes init" to set up.');
		return;
	}

	const projectBranch = notes.getProjectBranch();
	const shadowBranch = notes.getShadowBranch();
	const branches = notes.listBranches();
	const inSync = projectBranch === shadowBranch;

	console.log(`Status: ${inSync ? "In sync" : "Out of sync"}`);
	console.log(`  Project branch: ${projectBranch ?? "unknown"}`);
	console.log(`  Notes branch:   ${shadowBranch ?? "unknown"}`);
	console.log(`  Shadow path:    ${getShadowPath()}`);
	console.log(`  Branches:       ${branches.join(", ")}`);
}
