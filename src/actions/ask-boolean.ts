import { confirm } from "@inquirer/prompts";

export async function askBoolean(message: string, defaultValue = true): Promise<boolean> {
	return await confirm({
		message,
		default: defaultValue,
	});
}
