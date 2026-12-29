import { formatDistance } from "date-fns";

import { version } from "../../package.json";
import { LOGO } from "../logo";
import { getMemory } from "../memory";
import { getCurrentOrbs, getDefaultOrbName } from "../utils";

export async function about() {
	console.log(LOGO);
	console.log("");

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
	const existingInMemory = Object.entries(memory).filter(([name]) => currentOrbs[name]);
	if (existingInMemory.length > 0) {
		const oldest = existingInMemory.sort(
			(a, b) => new Date(a[1].date).getTime() - new Date(b[1].date).getTime(),
		)[0];
		if (oldest) {
			console.log(
				`Oldest orb in memory: ${oldest[0]} (created at ${formatDistance(new Date(oldest[1].date), new Date())})`,
			);
		}
	}
}
