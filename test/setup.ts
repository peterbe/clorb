import { afterAll, beforeEach } from "bun:test";
// Preloaded by `bun test` (see bunfig.toml), so that this runs before
// src/constants.ts is imported and no test can reach the real orbctl.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const directory = mkdtempSync(join(tmpdir(), "clorb-test-"));
const stateFile = join(directory, "fake-orbctl.json");

process.env.ORBCTL_COMMAND = join(import.meta.dir, "fake-orbctl");
process.env.FAKE_ORBCTL_STATE = stateFile;

// Every test starts with only `my-default-orb`
beforeEach(() => {
	rmSync(stateFile, { force: true });
});

afterAll(() => {
	rmSync(directory, { recursive: true, force: true });
});
