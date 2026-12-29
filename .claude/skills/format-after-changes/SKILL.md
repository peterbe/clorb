---
name: format-after-changes
description: Format the clorb codebase with `bun fmt` after changing code. Use whenever you have created, edited, or deleted code or config files in this repo, before reporting the task as done or committing.
---

# Format after changes

Once you have finished a set of code changes, run this from the repository root:

```sh
bun fmt
```

- Run it once after the last edit, not after every individual edit. If you edit more files afterwards, run it again.
- Run it before `git add`, so that the commit contains the formatted code.
- It rewrites files in place, so re-read a file before editing it again.
- If it fails, usually because of a syntax error, fix the cause and rerun it. Don't report the task as done while it fails.
- Skip it if you didn't change any files.

The formatting options are in the `[fmt]` section of `bunfig.toml`. Don't pass style flags on the command line.
