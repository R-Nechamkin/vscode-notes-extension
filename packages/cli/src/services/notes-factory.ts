import * as path from "path";
import { Notes } from "@notes/core";

export function deriveConfig(projectPath: string): { projectPath: string; shadowPath: string } {
	const projectName = path.basename(projectPath);
	const homeDir = process.env.HOME ?? process.env.USERPROFILE ?? "";
	return {
		projectPath,
		shadowPath: path.join(homeDir, ".notes", projectName),
	};
}

export function makeNotes(projectPath = process.cwd()): Notes {
	const config = deriveConfig(projectPath);
	return new Notes({ ...config, enableCache: false });
}

export function getShadowPath(projectPath = process.cwd()): string {
	return deriveConfig(projectPath).shadowPath;
}
