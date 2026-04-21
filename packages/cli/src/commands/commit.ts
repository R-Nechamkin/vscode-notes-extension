import { getShadowRepo } from '@notes/core';

export function commitCommand(args: string[]): void {
  const message = args.length > 0 ? args.join(' ') : undefined;

  const shadowRepo = getShadowRepo(process.cwd());

  const committed = shadowRepo.autoCommit(message);

  if (committed) {
    console.log(message ? `Committed: ${message}` : 'Committed.');
  } else {
    console.log('Nothing to commit.');
  }
}
