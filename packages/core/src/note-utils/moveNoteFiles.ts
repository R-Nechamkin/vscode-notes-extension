import * as fs from "fs";
import * as path from "path";
import { WritableVault } from "../interfaces/IVault";
import { IResponse } from "../interfaces/IResponse";
import { NoteURI } from "../model/uri";

export function moveNoteFiles(
	filePaths: string[],
	destRoot: string,
	sourceVault: WritableVault,
	destVault: WritableVault,
	label: string
): IResponse<string[], string[]> {
	if (filePaths.length === 0) {
		return { status: "error", message: ["No files selected to move."] };
	}

	const moved: string[] = [];
	const errors: string[] = [];
	for (const srcPath of filePaths) {
		if (srcPath.startsWith(path.normalize(destRoot) + path.sep)) continue;

		const fileName = path.basename(srcPath);
		const destPath = path.join(destRoot, fileName);

		try {
			fs.copyFileSync(srcPath, destPath);
			fs.unlinkSync(srcPath);
			sourceVault.delete(NoteURI.file(srcPath));
			destVault.loadFile(destPath);
			moved.push(fileName);
		} catch (err) {
			errors.push(`Failed to move "${fileName}" to ${label}: ${err}`);
		}
	}

	if (errors.length > 0) {
		return { status: "error", message: errors };
	}

	const labelMoved = moved.length === 1 ? `"${moved[0]}"` : `${moved.length} notes`;

	return { status: "success", message: [`Moved ${labelMoved} to ${label}.`], data: moved };
}
