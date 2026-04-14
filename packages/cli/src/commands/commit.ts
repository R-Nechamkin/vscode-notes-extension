import { getShadowRepo } from './shared';

export function commitCommand(args: string[]): void {
  const message = args.length > 0 ? args.join(' ') : undefined;

  const shadowRepo = getShadowRepo(process.cwd());

  if (!shadowRepo.isInitialized()) {
    console.error('Error: Notes repo not initialized. Run "notes init" first.');
    process.exit(1);
  }

  const committed = shadowRepo.autoCommit(message);

  if (committed) {
    console.log(message ? `Committed: ${message}` : 'Committed.');
  } else {
    console.log('Nothing to commit.');
  }
}
