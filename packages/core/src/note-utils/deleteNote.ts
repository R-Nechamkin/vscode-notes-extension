import * as fs from "fs";
import * as path from "path";

export function deleteNote(shadowPath: string, filePath: string): void {
	const resolvedShadow = path.resolve(shadowPath);
	const resolvedFile = path.resolve(filePath);

	if (!resolvedFile.startsWith(resolvedShadow + path.sep) && resolvedFile !== resolvedShadow) {
		throw new Error(`Cannot delete file outside notes directory: ${filePath}`);
	}

	if (!fs.existsSync(resolvedFile)) {
		throw new Error(`File not found: ${filePath}`);
	}

	fs.unlinkSync(resolvedFile);
}
