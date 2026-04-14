import * as path from 'path';
import * as fs from 'fs';
import dayjs from 'dayjs';
import { getShadowRepo, resolveConfig } from './shared';

export function newCommand(args: string[]): void {
  const title = args.join(' ');
  if (!title) {
    console.error('Usage: notes new <title>');
    process.exit(1);
  }

  const config = resolveConfig(process.cwd());
  const shadowRepo = getShadowRepo(process.cwd());

  if (!shadowRepo.isInitialized()) {
    console.error('Error: Notes repo not initialized. Run "notes init" first.');
    process.exit(1);
  }

  const filename = title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.md';
  const filePath = path.join(config.shadowPath, filename);

  if (fs.existsSync(filePath)) {
    console.log(`Note already exists: ${filePath}`);
    return;
  }

  const date = dayjs().format('YYYY-MM-DD');
  const content = `---\ntitle: ${title}\ndate: ${date}\ntags: \n---\n\n# ${title}\n\n`;

  fs.writeFileSync(filePath, content);
  console.log(`Created: ${filePath}`);
}
