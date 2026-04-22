import path from "path";
import * as fs from "fs";
import { IResponse } from "../interfaces/IResponse";

export interface IImportMarkdownOptions {
	sourcePath: string;
	onOverwrite?: () => Promise<boolean>;
}

export async function importMarkdown(
	{ sourcePath, onOverwrite }: IImportMarkdownOptions,
	notesRoot: string
): Promise<IResponse<{ fileName: string }>> {
	if (!sourcePath.endsWith(".md")) {
		return {
			status: "error",
			message: "Only .md files can be imported into notes.",
		};
	}

	const filename = path.basename(sourcePath);
	const destPath = path.join(notesRoot, filename);

	if (!fs.existsSync(sourcePath)) {
		return {
			status: "error",
			message: `File not found: ${sourcePath}`,
		};
	}

	const stat = fs.statSync(sourcePath);
	if (!stat.isFile()) {
		return {
			status: "error",
			message: "Path is not a file.",
		};
	}

	if (fs.existsSync(destPath)) {
		if (onOverwrite && !(await onOverwrite())) {
			return {
				status: "error",
				message: "Import cancelled.",
			};
		}
	}

	const content = fs.readFileSync(sourcePath, "utf-8");
	fs.writeFileSync(destPath, content);
	fs.unlinkSync(sourcePath);

	return {
		status: "success",
		message: `Imported "${filename}" into notes.`,
		data: {
			fileName: destPath,
		},
	};
}
