# Using ficul

This usage guide shows how to run ficul on checksums and digests, from a one-off pbkdf iter check to a step in a CI job.

```sh
npx ficul input.hash
```

Or from code:

```ts
import { run } from "./index";

const status = run(["--fix", "data.hash"]);
console.log(status);
```

Exit status is 0 when every digest passes, 1 when something needs attention, 2 on bad input.

## Options

| Flag | What it does |
|---|---|
| `--quiet` | print nothing, only set the exit code |
| `--stdin` | read from standard input instead of a file |
| `--max N` | stop after N digests |
| `--report json` | print findings as one JSON object per line |
