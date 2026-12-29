import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";

import { subDays } from "date-fns";

import { version } from "../../package.json";
import { LOGO } from "../logo";
import * as memoryModule from "../memory";
import { cloneOrb, deleteOrb } from "../utils";
import { about } from "./about";

const DEFAULT_ORB = "my-default-orb";

let log: ReturnType<typeof spyOn<Console, "log">>;
// Never read the real ~/.clorbs.json
let getMemory: ReturnType<typeof spyOn<typeof memoryModule, "getMemory">>;

beforeEach(() => {
	log = spyOn(console, "log").mockImplementation(() => {});
	getMemory = spyOn(memoryModule, "getMemory").mockResolvedValue({});
});

afterEach(() => {
	log.mockRestore();
	getMemory.mockRestore();
});

function remember(daysAgo: Record<string, number>) {
	getMemory.mockResolvedValue(
		Object.fromEntries(
			Object.entries(daysAgo).map(([name, days]) => [
				name,
				{ source: DEFAULT_ORB, date: subDays(new Date(), days).toISOString() },
			]),
		),
	);
}

/** The lines printed after the logo, name, and version */
async function getSummary(): Promise<string[]> {
	await about();
	const lines = log.mock.calls.map((args) => args.join(" "));
	expect(lines.slice(0, 5)).toEqual([
		LOGO,
		"",
		"clorb - Clone Orbstack VMs",
		`Version: ${version}`,
		"",
	]);
	return lines.slice(5);
}

test("only the default orb", async () => {
	expect(await getSummary()).toEqual(["You currently have 1 orb."]);
});

test("one orb created outside of clorb", async () => {
	await cloneOrb(DEFAULT_ORB, "outside");
	expect(await getSummary()).toEqual([
		"You currently have 2 orbs.",
		"1 orb created outside of clorb",
	]);
});

test("multiple orbs created outside of clorb", async () => {
	await cloneOrb(DEFAULT_ORB, "outside-1");
	await cloneOrb(DEFAULT_ORB, "outside-2");
	expect(await getSummary()).toEqual([
		"You currently have 3 orbs.",
		"2 orbs created outside of clorb",
	]);
});

test("oldest orb in memory", async () => {
	await cloneOrb(DEFAULT_ORB, "newer");
	await cloneOrb(DEFAULT_ORB, "older");
	remember({ newer: 1, older: 3 });
	expect(await getSummary()).toEqual([
		"You currently have 3 orbs.",
		"Oldest orb in memory: older (created at 3 days)",
	]);
});

test("remembered orbs that no longer exist are ignored", async () => {
	await cloneOrb(DEFAULT_ORB, "existing");
	remember({ deleted: 10, existing: 2 });
	expect(await getSummary()).toEqual([
		"You currently have 2 orbs.",
		"Oldest orb in memory: existing (created at 2 days)",
	]);
});

test("none of the remembered orbs exist", async () => {
	remember({ deleted: 10 });
	expect(await getSummary()).toEqual(["You currently have 1 orb."]);
});

test("no default orb", async () => {
	await deleteOrb(DEFAULT_ORB);
	await expect(about()).rejects.toThrow("Failed to get default orb name");
});
