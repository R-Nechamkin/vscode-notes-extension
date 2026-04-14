import * as path from 'path';
import * as fs from 'fs';
import { getShadowRepo, resolveConfig } from './shared';

export function importCommand(args: string[]): void {
  const filePath = args[0];
  if (!filePath) {
    console.error('Usage: notes import <file-path>');
    process.exit(1);
  }

  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) {
    console.error(`Error: File not found: ${resolved}`);
    process.exit(1);
  }

  if (!resolved.endsWith('.md')) {
    console.error('Error: Only .md files can be imported into notes.');
    process.exit(1);
  }

  const stat = fs.statSync(resolved);
  if (!stat.isFile()) {
    console.error('Error: Path is not a file.');
    process.exit(1);
  }

  const config = resolveConfig(process.cwd());
  const shadowRepo = getShadowRepo(process.cwd());

  if (!shadowRepo.isInitialized()) {
    console.error('Error: Notes repo not initialized. Run "notes init" first.');
    process.exit(1);
  }

  const filename = path.basename(resolved);
  const destPath = path.join(config.shadowPath, filename);

  if (fs.existsSync(destPath)) {
    console.error(
      `Error: A note named "${filename}" already exists in the notes repo.`
    );
    process.exit(1);
  }

  const content = fs.readFileSync(resolved, 'utf-8');
  fs.writeFileSync(destPath, content);
  fs.unlinkSync(resolved);

  console.log(`Imported: ${resolved} → ${destPath}`);
}
