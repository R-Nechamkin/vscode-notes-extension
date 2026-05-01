import * as fs from "fs";
import * as path from "path";
import dayjs from "dayjs";
import { IResponse } from "../interfaces/IResponse";

export interface CreateNoteOptions {
	dir?: string;
	global?: boolean;
	insertH1Title?: boolean;
}

export function createNote(
	shadowPath: string,
	title: string,
	options?: CreateNoteOptions
): IResponse<{ filePath: string }> {
	const slug = title
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");

	const base = options?.dir || shadowPath;
	try {
		fs.mkdirSync(base, { recursive: true });
	} catch (err) {
		return {
			status: "error",
			message: `Failed to create note directory: ${err instanceof Error ? err.message : String(err)}`,
		};
	}

	const filePath = path.join(base, `${slug}.md`);

	if (fs.existsSync(filePath)) {
		return {
			status: "success",
			data: { filePath },
			message: `Note "${title}" already exists.`,
		};
	}

	const today = dayjs().format("YYYY-MM-DD");
	const body = options?.insertH1Title ? `\n# ${title}\n` : "";
	const frontMatter = `---\ntitle: ${title}\ndate: ${today}\ntags: \n---\n${body}`;

	fs.writeFileSync(filePath, frontMatter, "utf-8");

	return {
		status: "success",
		data: { filePath },
		message: `Note "${title}" created successfully.`,
	};
}
