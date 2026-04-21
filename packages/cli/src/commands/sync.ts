import { getShadowRepo } from '@notes/core';

export function syncCommand(_args: string[]): void {
  const shadowRepo = getShadowRepo(process.cwd());

  const result = shadowRepo.sync();

  if (result.switched) {
    console.log(`Switched notes branch: ${result.from} → ${result.to}`);
  } else {
    console.log(`Already on branch: ${result.to}`);
  }
}
