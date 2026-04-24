import * as cp from "child_process";

export function openInEditor(filePath: string): void {
	const editorSpec = process.env.EDITOR ?? process.env.VISUAL ?? "vi";
	const editorParts = splitCommand(editorSpec);

	if (editorParts.length === 0) {
		console.error("Error: No editor command configured.");
		process.exit(1);
	}

	const [editorCommand, ...editorArgs] = editorParts;
	const result = cp.spawnSync(editorCommand, [...editorArgs, filePath], {
		stdio: "inherit",
	});

	if (result.error) {
		console.error(`Error: Failed to launch editor "${editorSpec}": ${result.error.message}`);
		process.exit(1);
	}

	if (result.status !== null && result.status !== 0) {
		process.exit(result.status);
	}

	if (result.signal) {
		console.error(`Error: Editor exited due to signal ${result.signal}.`);
		process.exit(1);
	}
}
export function splitCommand(command: string): string[] {
	const parts: string[] = [];
	let current = "";
	let quote: "single" | "double" | null = null;
	let escaping = false;

	for (const char of command) {
		if (escaping) {
			current += char;
			escaping = false;
			continue;
		}
		if (char === "\\" && quote !== "single") {
			escaping = true;
			continue;
		}
		if (char === '"' && quote !== "single") {
			quote = quote === "double" ? null : "double";
			continue;
		}
		if (char === "'" && quote !== "double") {
			quote = quote === "single" ? null : "single";
			continue;
		}
		if (/\s/.test(char) && quote === null) {
			if (current.length > 0) {
				parts.push(current);
				current = "";
			}
			continue;
		}
		current += char;
	}

	if (escaping) current += "\\";
	if (current.length > 0) parts.push(current);
	return parts;
}
