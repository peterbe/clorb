import ora from "ora";

import { CLORB_PREFIX } from "../constants";
import { forgetClone, getMemory } from "../memory";
import { deleteOrb, getCurrentOrbs, italic } from "../utils";
import { askBoolean } from "./ask-boolean";
import { prettyPrintOrb } from "./pretty-print-orb";

export async function purge(specifiedNames: string[] = []) {
	const orbs = await getCurrentOrbs();

	const clorbs = Object.keys(orbs).filter((name) => name.startsWith(CLORB_PREFIX));

	const memory = await getMemory();

	if (specifiedNames.length === 0) {
		if (clorbs.length === 0) {
			console.log(`Found 0 clorbs that can be purged`);
			return;
		}
		console.log(
			`Found ${clorbs.length} clorb${clorbs.length === 1 ? "" : "s"}. Showing oldest first.`,
		);
		// Oldest first; clorbs not in memory go last.
		clorbs.sort((a, b) => {
			const dateA = memory[a] ? new Date(memory[a].date).getTime() : Number.POSITIVE_INFINITY;
			const dateB = memory[b] ? new Date(memory[b].date).getTime() : Number.POSITIVE_INFINITY;
			if (dateA === dateB) return 0;
			return dateA < dateB ? -1 : 1;
		});
		// Print them all first, before asking about each one.
		for (const orb of clorbs) {
			if (orbs[orb]) {
				prettyPrintOrb(orbs[orb], memory[orb]);
			}
		}
		console.log("");
	} else {
		console.log(`Found the orb${specifiedNames.length === 1 ? "" : "s"}`);
	}
	const toDelete: string[] = [];
	for (const orb of clorbs) {
		if (specifiedNames.length > 0 && !specifiedNames.includes(orb)) {
			continue;
		}
		if (orbs[orb]) {
			if (specifiedNames.length > 0) {
				prettyPrintOrb(orbs[orb], memory[orb]);
			}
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
	spinner2.succeed(
		toDelete.length === 0
			? "Nothing to delete"
			: `Deleted ${toDelete.length} orb${toDelete.length === 1 ? "" : "s"}`,
	);
	console.log("");
}
