import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { chmod, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, delimiter, join } from "node:path";

import { CLORB_PREFIX, ORBCTL_COMMAND } from "./constants";
import {
	bold,
	cloneOrb,
	deleteOrb,
	error,
	failure,
	formatBytes,
	getCurrentOrbs,
	getDefaultOrbName,
	getExecutablePath,
	getOrbNameFromName,
	green,
	grey,
	italic,
	red,
	runOrb,
	runSshCommand,
	stopOrb,
	success,
	warn,
	yellow,
} from "./utils";

const DEFAULT_ORB = "my-default-orb";

test("tests use fake-orbctl", () => {
	expect(basename(ORBCTL_COMMAND)).toBe("fake-orbctl");
});

describe("getOrbNameFromName", () => {
	test.each([
		["peterbe/foo", "peterbe-foo"],
		["contains.dots'and'apostropåes", "containsdotsandapostropes"],
		["Upper:LOWER", "upper-lower"],
		["spaces in the name", "spaces-in-the-name"],
		["snake_case", "snake-case"],
		["--trimmed--and---collapsed--", "trimmed-and-collapsed"],
	])("generate orb name from branch name %s", async (input, expected) => {
		const output = await getOrbNameFromName(input);
		expect(output).toBe(CLORB_PREFIX + expected);
	});

	test("custom prefix", async () => {
		expect(await getOrbNameFromName("foo", "other--")).toBe("other--foo");
	});

	test("long names are truncated", async () => {
		const output = await getOrbNameFromName("x".repeat(100));
		expect(output).toBe(CLORB_PREFIX + "x".repeat(63 - 6 - CLORB_PREFIX.length - 2));
	});

	test("empty name", async () => {
		await expect(getOrbNameFromName("")).rejects.toThrow("Name is required");
	});
});

describe("getCurrentOrbs", () => {
	test("info about the default orb", async () => {
		const orbs = await getCurrentOrbs();
		expect(Object.keys(orbs)).toEqual([DEFAULT_ORB]);
		expect(orbs[DEFAULT_ORB]).toMatchObject({
			record: {
				id: expect.any(String),
				name: DEFAULT_ORB,
				image: { distro: "ubuntu" },
				builtin: false,
				state: "running",
			},
			disk_size: expect.any(Number),
			ip4: expect.any(String),
			ip6: expect.any(String),
		});
	});

	test("no orbs", async () => {
		await deleteOrb(DEFAULT_ORB);
		expect(await getCurrentOrbs()).toEqual({});
	});
});

describe("getDefaultOrbName", () => {
	test("name without surrounding whitespace", async () => {
		expect(await getDefaultOrbName()).toBe(DEFAULT_ORB);
	});

	test("no default orb", async () => {
		await deleteOrb(DEFAULT_ORB);
		await expect(getDefaultOrbName()).rejects.toThrow("Failed to get default orb name");
	});
});

describe("cloneOrb", () => {
	test("the clone is a stopped copy", async () => {
		await cloneOrb(DEFAULT_ORB, "copy");
		const orbs = await getCurrentOrbs();
		expect(Object.keys(orbs).sort()).toEqual(["copy", DEFAULT_ORB]);
		expect(orbs.copy?.record.state).toBe("stopped");
		expect(orbs.copy?.record.image).toEqual(orbs[DEFAULT_ORB]!.record.image);
		expect(orbs.copy?.record.id).not.toBe(orbs[DEFAULT_ORB]!.record.id);
		expect(orbs[DEFAULT_ORB]?.record.state).toBe("running");
	});

	test("source does not exist", async () => {
		await expect(cloneOrb("nope", "copy")).rejects.toThrow(
			"Failed to clone orb: machine not found: 'nope'",
		);
	});

	test("destination already exists", async () => {
		await cloneOrb(DEFAULT_ORB, "copy");
		await expect(cloneOrb(DEFAULT_ORB, "copy")).rejects.toThrow("Failed to clone orb");
	});
});

describe("runOrb", () => {
	test("starts a stopped orb", async () => {
		await cloneOrb(DEFAULT_ORB, "copy");
		await runOrb("copy");
		const { copy } = await getCurrentOrbs();
		expect(copy?.record.state).toBe("running");
		expect(copy?.ip4).toBeString();
	});

	test("an orb that is already running", async () => {
		const before = await getCurrentOrbs();
		await runOrb(DEFAULT_ORB);
		expect(await getCurrentOrbs()).toEqual(before);
	});

	test("orb does not exist", async () => {
		await expect(runOrb("nope")).rejects.toThrow("Failed to run orb: machine not found: 'nope'");
	});

	test("empty name", async () => {
		await expect(runOrb("")).rejects.toThrow("Orb name is required");
	});
});

describe("stopOrb", () => {
	test.each([false, true])("stops a running orb (byForce=%p)", async (byForce) => {
		await stopOrb(DEFAULT_ORB, byForce);
		const orbs = await getCurrentOrbs();
		expect(orbs[DEFAULT_ORB]?.record.state).toBe("stopped");
		expect(orbs[DEFAULT_ORB]?.ip4).toBeUndefined();
	});

	test("orb does not exist", async () => {
		await expect(stopOrb("nope")).rejects.toThrow("Failed to stop orb: machine not found: 'nope'");
	});
});

describe("deleteOrb", () => {
	test("only deletes the named orb", async () => {
		await cloneOrb(DEFAULT_ORB, "copy");
		await deleteOrb("copy");
		expect(Object.keys(await getCurrentOrbs())).toEqual([DEFAULT_ORB]);
	});

	test("orb does not exist", async () => {
		await expect(deleteOrb("nope")).rejects.toThrow(
			"Failed to delete orb: machine not found: 'nope'",
		);
	});
});

describe("runSshCommand", () => {
	const originalPath = process.env.PATH;
	let directory: string | undefined;

	afterEach(async () => {
		process.env.PATH = originalPath;
		if (directory) await rm(directory, { recursive: true, force: true });
		directory = undefined;
	});

	test("runs the command over ssh", async () => {
		// Put a fake `ssh` first on the PATH
		directory = await mkdtemp(join(tmpdir(), "clorb-ssh-"));
		const ssh = join(directory, "ssh");
		await Bun.write(ssh, `#!/usr/bin/env bash\nprintf '<%s>' "$@"\necho oops >&2\nexit 3\n`);
		await chmod(ssh, 0o755);
		process.env.PATH = `${directory}${delimiter}${originalPath}`;
		// Make sure the real ssh can't be used
		expect(await getExecutablePath("ssh")).toBe(ssh);

		expect(await runSshCommand("my-orb", "echo hi")).toEqual({
			exitCode: 3,
			stdout: "<my-orb@orb><echo hi>",
			stderr: "oops\n",
		});
	});

	test.each([
		["", "ls", "Orb name is required"],
		["my-orb", "", "Command is required"],
		["my-orb@orb", "ls", "should not include '@orb'"],
		["my orb", "ls", "should not include spaces"],
	])("invalid arguments %p %p", async (orbName, command, message) => {
		await expect(runSshCommand(orbName, command)).rejects.toThrow(message);
	});
});

describe("getExecutablePath", () => {
	test("finds an executable", async () => {
		expect(await getExecutablePath("bash")).toEndWith("/bash");
	});

	test("executable does not exist", async () => {
		await expect(getExecutablePath("no-such-executable")).rejects.toThrow(
			"Unable to find the executable 'no-such-executable'",
		);
	});
});

test("interactiveInput", async () => {
	// In a separate process, to be able to type into its stdin
	const proc = Bun.spawn(
		[
			process.execPath,
			"-e",
			`import { interactiveInput } from "./utils";
			console.error(JSON.stringify(await interactiveInput("Your name?")));`,
		],
		{ cwd: import.meta.dir, stdin: new Blob(["peter\n"]), stdout: "pipe", stderr: "pipe" },
	);
	const [stdout, stderr] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
	]);
	expect(stdout).toContain("Your name?");
	expect(stderr.trim()).toBe('"peter"');
});

describe("formatBytes", () => {
	test.each([
		[0, "0 B"],
		[999, "999 B"],
		[1000, "1 KB"],
		[1234, "1.2 KB"],
		[999_950, "1 MB"], // rounds up to the next unit
		[2_434_650_112, "2.4 GB"],
		[-1500, "-1.5 KB"],
	])("%d", (bytes, expected) => {
		expect(formatBytes(bytes)).toBe(expected);
	});

	test("decimals", () => {
		expect(formatBytes(1234, 2)).toBe("1.23 KB");
		expect(formatBytes(1234, 0)).toBe("1 KB");
	});
});

describe("text styling", () => {
	// Colors are on or off depending on the terminal
	test.each([bold, italic, grey, green, red, yellow])("%p keeps the text", (style) => {
		expect(Bun.stripANSI(style("some text"))).toBe("some text");
	});
});

describe("printing", () => {
	test.each([
		["error", "error", () => error("one", "two"), ["one", "two"]],
		["warn", "warn", () => warn("one", "two"), ["one", "two"]],
		["success", "log", () => success("one"), ["one"]],
		["success with a list", "log", () => success(["one", "two"]), ["one\ntwo"]],
		["failure", "error", () => failure("one"), ["one"]],
		["failure with a list", "error", () => failure(["one", "two"]), ["one\ntwo"]],
	] as const)("%s", (_, method, print, expected) => {
		const spy = spyOn(console, method).mockImplementation(() => {});
		try {
			print();
			expect(spy).toHaveBeenCalledTimes(1);
			expect(spy.mock.calls[0]?.map((arg) => Bun.stripANSI(String(arg)))).toEqual([...expected]);
		} finally {
			spy.mockRestore();
		}
	});
});
