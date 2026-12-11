import { existsSync } from "node:fs";
import { chmod, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

import { bold, getExecutablePath, green } from "../utils";

export async function installXbar() {
	const pluginsDir = join(homedir(), "Library", "Application Support", "xbar", "plugins");
	if (!existsSync(pluginsDir)) {
		throw new Error("xbar is currently not installed on this mac");
	}
	const orbctlDir = dirname(await getExecutablePath("orbctl"));
	const filePath = join(pluginsDir, "clorb.1m.sh");
	await writeFile(
		filePath,
		`#!/usr/bin/env bash\n\nexport PATH="${orbctlDir}:$PATH"\n\nclorb _xbar\n`,
	);
	await chmod(filePath, 0o755);
	console.log(green(`Wrote ${bold(filePath)}`));
}
