import { existsSync } from "node:fs";
import { chmod, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

import { checkbox, confirm, input } from "@inquirer/prompts";
import type { Command } from "commander";
import { formatDistance } from "date-fns";
import ora from "ora";

import { version } from "../package.json";
import { CLORB_PREFIX } from "./constants";
import { LOGO } from "./logo";
import { forgetClone, getMemory, type Memory, rememberClone } from "./memory";
import completionBashScript from "./shell-completion.sh" with { type: "text" };
import {
	bold,
	cloneOrb,
	deleteOrb,
	formatBytes,
	getCurrentOrbs,
	getDefaultOrbName,
	getExecutablePath,
	getOrbNameFromName,
	green,
	grey,
	italic,
	type Orb,
	runOrb,
	stopOrb,
	warn,
	yellow,
} from "./utils";

export async function clorb(name?: string, orbName?: string): Promise<void> {
	if (name?.startsWith("_")) {
		throw new Error(`Names starting with '_' are reserved`);
	}
	const currentOrbs = await getCurrentOrbs();
	if (orbName) {
		if (!currentOrbs[orbName]) {
			throw new Error(`Orb '${orbName}' does not exist`);
		}
	}
	const source = orbName || (await getDefaultOrbName());

	const interactiveName = name || (await askName());

	const finalName = name || interactiveName;
	let destination = await getOrbNameFromName(finalName);

	if (currentOrbs[finalName]) {
		console.log(yellow(`There is already a clorb named ${bold(finalName)}`));
		console.log(""); // additional space
		destination = finalName;
	} else {
		if (finalName.startsWith(CLORB_PREFIX)) {
			throw new Error(`Names starting with '${CLORB_PREFIX}' are reserved`);
		}

		const currentOrb = currentOrbs[destination];
		if (currentOrb) {
			warn(`Orb ${bold(destination)} already exists`);
			console.log(`It is currently ${bold(currentOrb.record.state)}.`);
			console.log("");
			if (currentOrb.record.state !== "running") {
				await askToRunOrb(destination);
			}
		} else {
			console.log(green(`Orb ${bold(destination)} does not exist and will be created.`));
			console.log("");
			const spinner = ora(`Cloning ${bold(source)} to ${bold(destination)}`).start();
			await cloneOrb(source, destination);
			await rememberClone(destination, source, { name: finalName });
			spinner.succeed(`Cloned ${bold(source)} to ${bold(destination)}`);
			await askToRunOrb(destination);
		}
	}

	console.log(`To go into this orb, use:\n\n\t${bold(`orbctl run -m ${destination}`)}`);

	console.log("");
}

async function askToRunOrb(orbName: string): Promise<void> {
	if (await askBoolean(`Do you want to run the orb ${italic(orbName)} now?`)) {
		await runOrb(orbName);
	}
}

export async function askBoolean(message: string, defaultValue = true): Promise<boolean> {
	return await confirm({
		message,
		default: defaultValue,
	});
}

async function askName(): Promise<string> {
	const name = await input({
		message: "Enter the name:",
	});
	if (name.trim().startsWith("_")) {
		throw new Error(`Names starting with '_' are reserved`);
	}
	return name.trim();
}

export async function purge() {
	const spinner = ora(`Gathering information`).start();
	const orbs = await getCurrentOrbs();

	const clorbs = Object.keys(orbs).filter((name) => name.startsWith(CLORB_PREFIX));

	spinner.succeed(`Found ${clorbs.length} clorb${clorbs.length === 1 ? "" : "s"}`);
	if (clorbs.length === 0) {
		return;
	}
	const memory = await getMemory();
	const toDelete: string[] = [];
	for (const orb of clorbs) {
		if (orbs[orb]) {
			const metadata = memory[orb];
			prettyPrintOrb(orbs[orb], metadata);
			if (await askBoolean(`Do you want to delete the orb ${italic(orb)}?`)) {
				toDelete.push(orb);
			}
		}
	}
	const spinner2 = ora(
		`Deleting ${toDelete.length} orb${toDelete.length === 1 ? "" : "s"}`,
	).start();
	for (const orb of toDelete) {
		await deleteOrb(orb);
		await forgetClone(orb);
	}
	spinner2.succeed(`Deleted ${toDelete.length} orb${toDelete.length === 1 ? "" : "s"}`);
	console.log("");
}

export async function list() {
	const orbs = await getCurrentOrbs();
	const memory = await getMemory();
	const clorbs = Object.keys(orbs).filter((name) => name.startsWith(CLORB_PREFIX));
	if (clorbs.length === 0) {
		console.log("No clorbs found");
		return;
	}

	// Sort by newest first
	clorbs.sort((a, b) => {
		const dateA = new Date(memory[a]?.date || 0);
		const dateB = new Date(memory[b]?.date || 0);
		return dateB.getTime() - dateA.getTime();
	});

	for (const orbName of clorbs) {
		const orb = orbs[orbName];
		if (orb) {
			const metadata = memory[orbName];
			prettyPrintOrb(orb, metadata);
		}
	}
}

export async function stop() {
	const orbs = Object.fromEntries(
		Object.entries(await getCurrentOrbs()).filter(([, orb]) => orb.record.state === "running"),
	);
	const memory = await getMemory();
	const clorbs = Object.keys(orbs);
	if (clorbs.length === 0) {
		console.log("No running orbs");
		return;
	}

	// Sort by newest first
	clorbs.sort((a, b) => {
		const dateA = new Date(memory[a]?.date || 0);
		const dateB = new Date(memory[b]?.date || 0);
		return dateB.getTime() - dateA.getTime();
	});

	console.log(bold("Orbs currently running:"));
	for (const orbName of clorbs) {
		const orb = orbs[orbName];
		if (orb) {
			const metadata = memory[orbName];
			prettyPrintOrb(orb, metadata);
		}
	}

	console.log(""); // some space between
	const toStop = await checkbox({
		message: "Select which ones to stop",
		choices: [...clorbs.map((orbName) => ({ name: orbName, value: orbName }))],
	});

	if (toStop.length) {
		const spinner = ora(`Stopping ${toStop.length} orb${toStop.length === 1 ? "" : "s"}`).start();
		for (const orbName of toStop) {
			await stopOrb(orbName);
		}
		spinner.succeed(`Stopped ${toStop.length} orb${toStop.length === 1 ? "" : "s"}`);
	}
}

export async function xbar() {
	const orbs = await getCurrentOrbs();
	const countRunning = Object.values(orbs).filter((orb) => orb.record.state === "running").length;
	console.log(`${countRunning} running orb${countRunning === 1 ? "" : "s"}`);
	console.log("---");
	for (const [name, orb] of Object.entries(orbs)) {
		const icon = orb.record.state === "running" ? "🟢" : "◾";
		console.log(`${icon} ${name}`);
	}
}

export async function installXbar() {
	const pluginsDir = join(homedir(), "Library", "Application Support", "xbar", "plugins");
	if (!existsSync(pluginsDir)) {
		throw new Error("xbar is currently not installed on this mac");
	}
	const orbctlDir = dirname(await getExecutablePath("orbctl"));
	const filePath = join(pluginsDir, "clorb.1m.sh");
	await writeFile(
		filePath,
		`#!/usr/bin/env bash\n\nexport PATH="${orbctlDir}:$PATH"\n\nclorb _xbar\n`,
	);
	await chmod(filePath, 0o755);
	console.log(green(`Wrote ${bold(filePath)}`));
}

function prettyPrintOrb(orb: Orb, metadata?: Memory) {
	const state = orb.record.state;
	let created = "";
	if (metadata) {
		const date = new Date(metadata.date);
		created = `created ${formatDistance(date, new Date())}`;
	}
	let size = "";
	if (orb.disk_size) {
		size = `(${formatBytes(orb.disk_size)})`;
	}
	console.log(
		`${orb.record.name.padEnd(60)} ${state.padEnd(10)} ${grey(created.padEnd(20))} ${grey(size)}`,
	);
}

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

export async function about() {
	console.log(LOGO);
	console.log("clorb - Clone Orbstack VMs");
	console.log("Version:", version);
	console.log("");

	const memory = await getMemory();
	const currentOrbs = await getCurrentOrbs();
	const defaultOrbName = await getDefaultOrbName();

	console.log(
		`You currently have ${Object.keys(currentOrbs).length} orb${Object.keys(currentOrbs).length === 1 ? "" : "s"}.`,
	);
	const notInMemory = Object.keys(currentOrbs).filter(
		(name) => !memory[name] && name !== defaultOrbName,
	);
	if (notInMemory.length > 0) {
		console.log(
			`${notInMemory.length} orb${notInMemory.length === 1 ? "" : "s"} created outside of clorb`,
		);
	}
	if (Object.keys(memory).length > 0) {
		const oldest = Object.entries(memory).sort(
			(a, b) => new Date(a[1].date).getTime() - new Date(b[1].date).getTime(),
		)[0];
		if (oldest) {
			console.log(
				`Oldest orb in memory: ${oldest[0]} (created at ${formatDistance(new Date(oldest[1].date), new Date())})`,
			);
		}
	}
}
