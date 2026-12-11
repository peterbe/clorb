import { input } from "@inquirer/prompts";
import ora from "ora";

import { CLORB_PREFIX } from "../constants";
import { rememberClone } from "../memory";
import {
	bold,
	cloneOrb,
	getCurrentOrbs,
	getDefaultOrbName,
	getOrbNameFromName,
	green,
	italic,
	runOrb,
	warn,
	yellow,
} from "../utils";
import { askBoolean } from "./ask-boolean";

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

async function askName(): Promise<string> {
	const name = await input({
		message: "Enter the name:",
	});
	if (name.trim().startsWith("_")) {
		throw new Error(`Names starting with '_' are reserved`);
	}
	return name.trim();
}
