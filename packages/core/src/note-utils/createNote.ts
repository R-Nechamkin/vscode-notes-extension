import * as fs from "fs";
import * as path from "path";
import dayjs from "dayjs";

export function createNote(shadowPath: string, title: string): string {
	const slug = title
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");
	const filePath = path.join(shadowPath, `${slug}.md`);

	if (fs.existsSync(filePath)) {
		return filePath;
	}

	const today = dayjs().format("YYYY-MM-DD");
	const frontmatter = `---\ntitle: ${title}\ndate: ${today}\ntags: \n---\n`;
	fs.writeFileSync(filePath, frontmatter, "utf-8");
	return filePath;
}
