import * as path from 'path';
import * as fs from 'fs';
import { resolveConfig, getShadowRepo } from '@notes/core';

export function initCommand(args: string[]): void {
  const projectPath = args[0] ? path.resolve(args[0]) : process.cwd();

  if (!fs.existsSync(path.join(projectPath, '.git'))) {
    console.error(`Error: "${projectPath}" is not a git repository`);
    process.exit(1);
  }

  const shadowRepo = getShadowRepo(projectPath);

  if (shadowRepo.isInitialized()) {
    console.log(
      `Notes repo already initialized for "${path.basename(projectPath)}"`
    );
    return;
  }

  shadowRepo.init();
  console.log(
    `Initialized notes repo at: ${resolveConfig(projectPath).shadowPath}`
  );
  console.log(`Tracking project: ${projectPath}`);
}
