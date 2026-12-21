#!/usr/bin/env bun

import { Command } from "commander";

import { version } from "../package.json";
import { about } from "./actions/about";
import { clorb } from "./actions/clorb";
import { installXbar } from "./actions/install-xbar";
import { list } from "./actions/list";
import { purge } from "./actions/purge";
import { shellCompletion } from "./actions/shell-completion";
import { stop } from "./actions/stop";
import { xbar } from "./actions/xbar";
import { upgrade } from "./upgrade";
import { error } from "./utils";

const program = new Command();

program
	.name("clorb")
	.description("Clone Orbstack VMs")
	.version(version)
	.option("--debug", "Debug mode (shows traceback)")
	.argument("[name]", "name of the new orb (e.g. peterbe/foo-bar)")
	.argument("[orbname]", "name of the orb to clone from (defaults to your default orb)")
	.action(async (name: string, orbName: string, options: { debug: boolean }) => {
		wrap(clorb(name, orbName), options.debug);
	});

program
	.command("_purge")
	.description("Interactively purge all Orbstack VMs created with clorb")
	.option("--debug", "Debug mode (shows traceback)")
	.argument("[names...]", "only consider these orbs")
	.action(async (names: string[], options: { debug: boolean }) => {
		wrap(purge(names), options.debug);
	});

program
	.command("_stop")
	.description("Interactively stop all Orbstack VMs that are running")
	.option("--debug", "Debug mode (shows traceback)")
	.argument("[names...]", "only consider these orbs")
	.action(async (names: string[], options: { debug: boolean }) => {
		wrap(stop(names), options.debug);
	});

program
	.command("_list")
	.description("List all Orbstack VMs created with clorb")
	.option("--debug", "Debug mode (shows traceback)")
	.action(async (options: { debug: boolean }) => {
		wrap(list(), options.debug);
	});

program
	.command("_xbar")
	.description("Print all Orbstack VMs and their running state (for xbar)")
	.option("--debug", "Debug mode (shows traceback)")
	.action(async (options: { debug: boolean }) => {
		wrap(xbar(), options.debug);
	});

program
	.command("_install_xbar")
	.alias("_install-xbar")
	.description("Install the clorb plugin for xbar")
	.option("--debug", "Debug mode (shows traceback)")
	.action(async (options: { debug: boolean }) => {
		wrap(installXbar(), options.debug);
	});

program
	.command("_shell_completion")
	.alias("_shell-completion")
	.description("Install shell completion for clorb")
	.option("--debug", "Debug mode (shows traceback)")
	.argument("[search]", "Search input")
	.option("--list", "List all options")
	.action(async (search: string, options: { debug: boolean; list: boolean }) => {
		wrap(shellCompletion({ search, program, list: options.list }), options.debug);
	});

program
	.command("_upgrade")
	.description("Install the latest version of clorb")
	.option("--debug", "Debug mode (shows traceback)")
	.action(async (options: { debug: boolean }) => {
		wrap(upgrade(), options.debug);
	});

program
	.command("_about")
	.description("Show information about clorb")
	.option("--debug", "Debug mode (shows traceback)")
	.action(async (options: { debug: boolean }) => {
		wrap(about(), options.debug);
	});

program.parse();

function wrap(promise: Promise<void>, debug: boolean) {
	promise
		.then(() => {
			process.exit(0);
		})
		.catch((err) => {
			if (err instanceof Error && err.name === "ExitPromptError") {
				// Ctrl-C
				process.exit(0);
			}

			if (debug) {
				throw err;
			}
			error(err.message);
			process.exit(1);
		});
}
