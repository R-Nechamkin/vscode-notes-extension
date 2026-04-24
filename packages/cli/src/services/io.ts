import * as readline from "readline";

export function prompt(question: string): Promise<string> {
	const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
	return new Promise(resolve => {
		rl.question(question, answer => {
			rl.close();
			resolve(answer.trim());
		});
	});
}

export async function confirmYesNo(question: string): Promise<boolean> {
	const answer = await prompt(`${question} [y/N] `);
	return answer.toLowerCase() === "y";
}
