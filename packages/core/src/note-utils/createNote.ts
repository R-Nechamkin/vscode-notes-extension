import * as fs from "fs";
import * as path from "path";
import dayjs from "dayjs";
import { IResponse } from "../interfaces/IResponse";
import { CreateNoteOptions } from "../notes-types";

export function createNote(
	shadowPath: string,
	title: string,
	{ dir, extension = "md", insertH1Title }: CreateNoteOptions
): IResponse<{ filePath: string }> {
	const slug = title
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");

	const base = dir || shadowPath;
	try {
		fs.mkdirSync(base, { recursive: true });
	} catch (err) {
		return {
			status: "error",
			message: `Failed to create note directory: ${err instanceof Error ? err.message : String(err)}`,
		};
	}

	const filePath = path.join(base, `${slug}.${extension}`);

	if (fs.existsSync(filePath)) {
		return {
			status: "success",
			data: { filePath },
			message: `Note "${title}" already exists.`,
		};
	}

	let content: string;
	if (extension === "md") {
		const today = dayjs().format("YYYY-MM-DD");
		const body = insertH1Title ? `\n# ${title}\n` : "";
		content = `---\ntitle: ${title}\ndate: ${today}\ntags: \n---\n${body}`;
	} else if (extension === "canvas") {
		content = JSON.stringify({ nodes: [], edges: [] }, null, 2);
	} else {
		content = "";
	}

	fs.writeFileSync(filePath, content, "utf-8");

	return {
		status: "success",
		data: { filePath },
		message: `Note "${title}" created successfully.`,
	};
}
