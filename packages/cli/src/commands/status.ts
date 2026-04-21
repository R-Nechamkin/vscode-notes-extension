import { getShadowRepo, resolveConfig } from '@notes/core';

export function statusCommand(_args: string[]): void {
  const config = resolveConfig(process.cwd());
  const shadowRepo = getShadowRepo(process.cwd());

  if (!shadowRepo.isInitialized()) {
    console.log('Status: Not initialized');
    console.log(`  Shadow path: ${config.shadowPath} (does not exist)`);
    console.log('  Run "notes init" to set up.');
    return;
  }

  const projectBranch = shadowRepo.getProjectBranch();
  const shadowBranch = shadowRepo.getShadowBranch();
  const branches = shadowRepo.listBranches();
  const inSync = projectBranch === shadowBranch;

  console.log(`Status: ${inSync ? 'In sync' : 'Out of sync'}`);
  console.log(`  Project branch: ${projectBranch ?? 'unknown'}`);
  console.log(`  Notes branch:   ${shadowBranch ?? 'unknown'}`);
  console.log(`  Shadow path:    ${config.shadowPath}`);
  console.log(`  Branches:       ${branches.join(', ')}`);
}
