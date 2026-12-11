import type { Command } from "commander";

import { CLORB_PREFIX } from "../constants";
import completionBashScript from "../shell-completion.sh" with { type: "text" };
import { getCurrentOrbs } from "../utils";

export async function shellCompletion({
	search,
	program,
	list,
}: {
	search: string;
	program: Command;
	list: boolean;
}) {
	if (list) {
		// This search, if not undefined, will be a multi-line string always
		// starts with the word of the executable its. For example, if the user has typed
		// `gg [TAB]` what's sent here is that search === "gg\n".
		const words = (search || "").split(/\s+/);
		words.shift();

		const aliases: Record<string, string> = {};
		if (words.length === 1) {
			const word = words[0];
			const names: string[] = [];
			for (const command of program.commands) {
				if (command.name() === "_shell_completion") continue;
				names.push(command.name());
				for (const alias of command.aliases()) {
					names.push(alias);
					aliases[alias] = command.name();
				}
			}
			const underscores = Object.fromEntries(
				names.filter((name) => name.startsWith("_")).map((name) => [name.slice(1), name]),
			);
			names.push(...Object.keys(underscores));
			const foundCommands = Array.from(
				new Set([
					...names
						.filter((name) => {
							if (word) return name.startsWith(word);
							return true;
						})
						.map((name) => underscores[name] || name),
				]),
			);
			foundCommands.sort((a, b) => a.localeCompare(b));
			// Suppose it found both `_install-xbar` and `_install-xbar`,
			const removeAliases: string[] = [];
			for (const found of foundCommands) {
				if (aliases[found]) {
					removeAliases.push(found);
				}
			}
			for (const alias of removeAliases) {
				const index = foundCommands.indexOf(alias);
				if (index !== -1) {
					foundCommands.splice(index, 1);
				}
			}

			const allNames = [...foundCommands];

			if (word && !word.startsWith("_")) {
				const currentOrbs = await getCurrentOrbs();
				const clorbs = Object.keys(currentOrbs).filter((name) => name.startsWith(CLORB_PREFIX));

				function escapeRegex(string: string) {
					return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
				}

				const wordRegex = new RegExp(`\\b${escapeRegex(word)}`);

				allNames.push(
					...clorbs.filter((name) => {
						if (name.startsWith(word)) return true;
						if (wordRegex.test(name)) return true;
						return false;
					}),
				);
			}

			console.log(allNames.join("\n"));
		} else {
			// Currently not supported :(
		}
	} else {
		console.log(completionBashScript);
	}
}
