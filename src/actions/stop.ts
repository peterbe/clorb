import { checkbox } from "@inquirer/prompts";
import ora from "ora";

import { getMemory } from "../memory";
import { bold, getCurrentOrbs, stopOrb } from "../utils";
import { prettyPrintOrb } from "./pretty-print-orb";

export async function stop(specifiedNames: string[] = []) {
	const orbs = Object.fromEntries(
		Object.entries(await getCurrentOrbs()).filter(([, orb]) => orb.record.state === "running"),
	);
	const memory = await getMemory();
	const clorbs = Object.keys(orbs).filter(
		(name) => specifiedNames.length === 0 || specifiedNames.includes(name),
	);
	if (clorbs.length === 0) {
		console.log(
			specifiedNames.length ? "None of the specified orbs are running" : "No running orbs",
		);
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
		choices: [
			...clorbs.map((orbName) => ({
				name: orbName,
				value: orbName,
				checked: specifiedNames.length > 0,
			})),
		],
	});

	if (toStop.length) {
		const spinner = ora(`Stopping ${toStop.length} orb${toStop.length === 1 ? "" : "s"}`).start();
		for (const orbName of toStop) {
			await stopOrb(orbName);
		}
		spinner.succeed(`Stopped ${toStop.length} orb${toStop.length === 1 ? "" : "s"}`);
	}
}
