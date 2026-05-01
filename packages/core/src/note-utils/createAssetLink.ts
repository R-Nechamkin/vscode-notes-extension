import path from "path";
import fs from "fs";
import dayjs from "dayjs";

interface CreateAssetLinkOptions {
	suffix?: string;
}

export function createAssetLink(
	notePath: string,
	imageData: Buffer,
	options?: CreateAssetLinkOptions
): { markdown: string; filePath: string } {
	const noteDir = path.dirname(notePath);
	const assetsDir = path.join(noteDir, "assets");

	fs.mkdirSync(assetsDir, { recursive: true });

	const timestamp = dayjs().format("YYYYMMDD-HHmmss");
	const filename = `image-${timestamp}.${options?.suffix || "png"}`;
	const filePath = path.join(assetsDir, filename);
	fs.writeFileSync(filePath, imageData);

	const relPath = path.posix.join("assets", filename);
	const markdown = `![](${relPath})`;
	return { markdown, filePath };
}
