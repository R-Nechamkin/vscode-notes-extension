import { getShadowRepo } from './shared';

export function syncCommand(_args: string[]): void {
  const shadowRepo = getShadowRepo(process.cwd());

  if (!shadowRepo.isInitialized()) {
    console.error('Error: Notes repo not initialized. Run "notes init" first.');
    process.exit(1);
  }

  const result = shadowRepo.sync();

  if (result.switched) {
    console.log(`Switched notes branch: ${result.from} → ${result.to}`);
  } else {
    console.log(`Already on branch: ${result.to}`);
  }
}
