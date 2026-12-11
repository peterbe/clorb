import ora from "ora";

import { CLORB_PREFIX } from "../constants";
import { forgetClone, getMemory } from "../memory";
import { deleteOrb, getCurrentOrbs, italic } from "../utils";
import { askBoolean } from "./ask-boolean";
import { prettyPrintOrb } from "./pretty-print-orb";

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
