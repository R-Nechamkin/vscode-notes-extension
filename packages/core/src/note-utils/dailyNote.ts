import * as fs from "fs";
import * as path from "path";
import dayjs from "dayjs";
import { DailyNoteOptions } from "../notes-types";

export function getDailyNotePath(shadowPath: string, options?: DailyNoteOptions): string {
	const directory = options?.directory ?? "daily";
	const format = options?.filenameFormat ?? "YYYY-MM-DD";
	const filename = `${dayjs().format(format)}.md`;
	return path.join(shadowPath, directory, filename);
}

export function createDailyNote(shadowPath: string, options?: DailyNoteOptions): string {
	const filePath = getDailyNotePath(shadowPath, options);

	if (fs.existsSync(filePath)) {
		return filePath;
	}

	const dir = path.dirname(filePath);
	fs.mkdirSync(dir, { recursive: true });

	const today = dayjs().format("YYYY-MM-DD");
	const frontmatter = `---\ntitle: ${today}\ndate: ${today}\ntags: daily\n---\n`;
	fs.writeFileSync(filePath, frontmatter, "utf-8");
	return filePath;
}
