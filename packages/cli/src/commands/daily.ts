import * as path from 'path';
import * as fs from 'fs';
import dayjs from 'dayjs';
import { getShadowRepo, resolveConfig } from './shared';

export function dailyCommand(_args: string[]): void {
  const config = resolveConfig(process.cwd());
  const shadowRepo = getShadowRepo(process.cwd());

  if (!shadowRepo.isInitialized()) {
    console.error('Error: Notes repo not initialized. Run "notes init" first.');
    process.exit(1);
  }

  const dailyDir = path.join(config.shadowPath, 'daily');
  fs.mkdirSync(dailyDir, { recursive: true });

  const filename = dayjs().format('YYYY-MM-DD') + '.md';
  const filePath = path.join(dailyDir, filename);

  if (!fs.existsSync(filePath)) {
    const date = dayjs().format('YYYY-MM-DD');
    const title = dayjs().format('MMMM D, YYYY');
    const content = `---\ntitle: ${title}\ndate: ${date}\ntags: daily\n---\n\n# ${title}\n\n`;
    fs.writeFileSync(filePath, content);
    console.log(`Created daily note: ${filePath}`);
  } else {
    console.log(`Daily note exists: ${filePath}`);
  }
}
