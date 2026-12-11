import { getCurrentOrbs } from "../utils";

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
