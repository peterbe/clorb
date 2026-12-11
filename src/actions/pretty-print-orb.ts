import { formatDistance } from "date-fns";

import type { Memory } from "../memory";
import { formatBytes, grey, type Orb } from "../utils";

export function prettyPrintOrb(
	orb: Orb,
	metadata?: Memory,
	{ prefix = "", suffix = "" }: { prefix?: string; suffix?: string } = {},
) {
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
	const start = `${prefix}${orb.record.name}`;
	console.log(
		`${start.padEnd(60)} ${state.padEnd(10)} ${grey(created.padEnd(20))} ${grey(size)}${suffix}`,
	);
}
