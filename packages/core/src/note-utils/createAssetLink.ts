import path from "path";
import fs from "fs";
import dayjs from "dayjs";

interface CreateAssetLinkOptions {
	suffix?: string;
}

export function createAssetLink(
	notePath: string,
	notesRoot: string,
	imageData: Buffer,
	options?: CreateAssetLinkOptions
): { markdown: string; filePath: string } {
	const imagesDir = path.join(notesRoot, "images");

	fs.mkdirSync(imagesDir, { recursive: true });

	const timestamp = dayjs().format("YYYYMMDD-HHmmss");
	const filename = `image-${timestamp}.${options?.suffix || "png"}`;
	const filePath = path.join(imagesDir, filename);
	fs.writeFileSync(filePath, imageData);

	// Relative path from the note's directory to the images folder
	const relPath = path.relative(path.dirname(notePath), filePath);
	const markdown = `![](${relPath.split(path.sep).join(path.posix.sep)})`;
	return { markdown, filePath };
}
