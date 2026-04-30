import * as cp from "child_process";
import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";
import { Notes } from "@notes/core";
import dayjs from "dayjs";

export async function pasteImage(_getNotes: () => Notes) {
	const editor = vscode.window.activeTextEditor;
	if (!editor) return;

	const docPath = editor.document.uri.fsPath;
	const noteDir = path.dirname(docPath);
	const assetsDir = path.join(noteDir, "assets");

	let imageData: Buffer | null;
	try {
		imageData = await getClipboardImageBuffer();
	} catch {
		vscode.window.showErrorMessage(
			"Notes: Could not read clipboard image. Install xclip (X11) or ensure wl-paste is available (Wayland)."
		);
		return;
	}

	if (!imageData || imageData.length === 0) {
		vscode.window.showInformationMessage("Notes: No image found in clipboard.");
		return;
	}

	fs.mkdirSync(assetsDir, { recursive: true });

	const timestamp = dayjs().format("YYYYMMDD-HHmmss");
	const filename = `image-${timestamp}.png`;
	const filePath = path.join(assetsDir, filename);
	fs.writeFileSync(filePath, imageData);

	const relPath = path.posix.join("assets", filename);
	const markdown = `![](${relPath})`;

	await editor.edit(editBuilder => {
		editBuilder.replace(editor.selection, markdown);
	});
}

function getClipboardImageBuffer(): Promise<Buffer | null> {
	return new Promise((resolve, reject) => {
		let cmd: string;
		if (process.platform === "darwin") {
			// macOS: use osascript + pngpaste trick via temp file
			const tmp = "/tmp/notes-clipboard-image.png";
			cmd = `osascript -e 'set theData to (the clipboard as «class PNGf»)' -e 'set fp to open for access POSIX file "${tmp}" with write permission' -e 'set eof of fp to 0' -e 'write theData to fp' -e 'close access fp' 2>/dev/null && cat "${tmp}"`;
		} else if (process.platform === "win32") {
			// Windows: PowerShell
			cmd = `powershell -NoProfile -Command "Add-Type -Assembly System.Windows.Forms; $img = [System.Windows.Forms.Clipboard]::GetImage(); if ($img) { $ms = New-Object System.IO.MemoryStream; $img.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png); [Console]::OpenStandardOutput().Write($ms.ToArray(), 0, $ms.Length) }"`;
		} else {
			// Linux: try wl-paste (Wayland) then xclip (X11)
			cmd = `wl-paste --type image/png 2>/dev/null || xclip -selection clipboard -t image/png -o 2>/dev/null`;
		}

		cp.exec(cmd, { encoding: "buffer", maxBuffer: 50 * 1024 * 1024 }, (err, stdout) => {
			if (err || !stdout || stdout.length === 0) {
				resolve(null);
				return;
			}
			// Validate it's a PNG (starts with PNG magic bytes)
			if (stdout[0] === 0x89 && stdout[1] === 0x50 && stdout[2] === 0x4e && stdout[3] === 0x47) {
				resolve(stdout);
			} else {
				resolve(null);
			}
		});

		setTimeout(() => reject(new Error("clipboard read timed out")), 5000);
	});
}
