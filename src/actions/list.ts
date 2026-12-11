import { CLORB_PREFIX } from "../constants";
import { getMemory } from "../memory";
import { bold, getCurrentOrbs, getDefaultOrbName } from "../utils";
import { prettyPrintOrb } from "./pretty-print-orb";

export async function list() {
	const orbs = await getCurrentOrbs();
	const defaultOrbName = await getDefaultOrbName();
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
	const defaultOrb = orbs[defaultOrbName];
	if (defaultOrb) {
		const metadata = memory[defaultOrbName];
		prettyPrintOrb(defaultOrb, metadata, { suffix: bold("  DEFAULT") });
	}
}
