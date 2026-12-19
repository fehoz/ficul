# ficul

This repository holds ficul, a dependency-free TypeScript helper that makes pbkdf iter on checksums and digests predictable.

ficul: compact hash utility for pbkdf iter (typescript)


## Documentation

- [Usage guide](./USAGE.md): commands, flags and exit codes
- [Design notes](./DESIGN.md): scope and the decisions behind the output format
- [FAQ](./FAQ.md): common questions about pbkdf iter
- [Changelog](./CHANGELOG.md): what changed in each release
- [Examples](./EXAMPLES.md): sample inputs and the reports they produce
- [Releases](https://github.com/fehoz/ficul/releases) and [wiki](https://github.com/fehoz/ficul/wiki)

## Why

Two details cause most bugs here. First, the same file hashed in text mode on Windows can differ. Second, line-ending conversion changes the hash of a text file.

A checksum list that has been pasted between tools tends to collect other small problems too: digests in upper case, SRI strings in base64url instead of base64, and values cut short by a UI. ficul reads a list of digests, one per line, and says which ones are fine, which can be normalised automatically, and which are wrong.

## Install

```sh
npm install github:fehoz/ficul
```

No runtime dependencies. Tested with Node 20+.

The source is a single TypeScript file, `src/index.ts`. On a Node version that can strip types you can run it directly:

```sh
node --experimental-strip-types src/index.ts input.hash
```

## Usage

Put one digest per line in a file. Blank lines and lines starting with `#` are ignored.

```text
# release digests
d41d8cd98f00b204e9800998ecf8427e
D41D8CD98F00B204E9800998ECF8427E
d41d8cd9
sha256-47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU=
sha256-AAAA
```

Run it on the file:

```sh
node --experimental-strip-types src/index.ts input.hash
```

It prints one line per digest, numbered from 1, and exits with status 1 because not every digest passed:

```text
ficul: digest 1: ok - d41d8cd98f00b204e9800998ecf8427e
ficul: digest 2: fix - D41D8CD98F00B204E9800998ECF8427E
ficul: digest 3: warn - d41d8cd9
ficul: digest 4: fix - sha256-47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU=
ficul: digest 5: warn - sha256-AAAA
```

The text after the dash is the digest itself, cut to 70 characters.

What the three statuses mean:

- `ok`: lower-case hex of a standard length (32, 40, 56, 64, 96 or 128 characters), or an SRI string (`sha256-`, `sha384-` or `sha512-`) in standard base64 that decodes to the right number of bytes.
- `fix`: the digest is valid but not in canonical form. Upper-case hex becomes lower case, and base64url characters (`-` and `_`) in an SRI string become `+` and `/`.
- `warn`: ficul cannot repair it. Hex of a non-standard length (usually a truncated digest), an SRI string whose payload has the wrong length, or anything that is not a digest at all.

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
| `--fix` | write the normalised digests to `FILE.fixed` |

`--max` needs a positive integer. `--report` only accepts `json`. Any other flag starting with `--` is rejected with exit status 2.

### JSON report

```sh
node --experimental-strip-types src/index.ts --report json --max 3 input.hash
```

```text
{"digest":1,"status":"ok","text":"d41d8cd98f00b204e9800998ecf8427e"}
{"digest":2,"status":"fix","text":"D41D8CD98F00B204E9800998ECF8427E"}
{"digest":3,"status":"warn","text":"d41d8cd9"}
```

Unlike the text report, the `text` field is not shortened.

### Fixing

```sh
node --experimental-strip-types src/index.ts --fix --quiet input.hash
cat input.hash.fixed
```

```text
d41d8cd98f00b204e9800998ecf8427e
d41d8cd98f00b204e9800998ecf8427e
d41d8cd9
sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=
sha256-AAAA
```

The input file is never modified. The `.fixed` copy has one digest per line, comments and blank lines removed, and `warn` entries copied through unchanged, so review them by hand. `--fix` is ignored when reading from standard input.

## Reading from standard input

`--stdin` (or a lone `-` as the file name) reads the list from standard input, which suits shell pipelines:

```sh
sed -n 3p input.hash | node --experimental-strip-types src/index.ts --stdin
```

```text
ficul: digest 1: fix - D41D8CD98F00B204E9800998ECF8427E
```

## In CI

The exit code is the contract, so a job can gate on it. With `--quiet` nothing is printed, and with `--report json` the findings can be parsed by another tool:

```sh
if ! node --experimental-strip-types src/index.ts --quiet checksums.txt; then
  echo "checksums.txt needs attention" >&2
  exit 1
fi
```

## Edge cases it handles

- SRI strings prefix the algorithm name, which plain digests lack.
- Hex digests may be upper or lower case for the same value.
- Base64 and base64url encodings differ in two characters and padding.
- An empty file, or one with only comments, produces no output and exits 0.
- Windows line endings (`\r\n`) are accepted.
- Leading and trailing whitespace on a line is trimmed before checking.

## Troubleshooting

A missing or unreadable file prints a message on standard error and exits with 2:

```text
ficul: cannot read input: ENOENT: no such file or directory, open 'missing.hash'
```

A bad `--max` value is also reported on standard error with status 2:

```text
ficul: --max needs a positive integer
```

If every line comes back `warn`, check that the file holds bare digests. A line like `d41d8cd98f00b204e9800998ecf8427e  file.txt` (the output format of `md5sum`) is not a digest on its own and is reported as `warn`.

## Using it from code

`src/index.ts` exports the pieces `run` is built from, so you can check digests without going through the command line:

```ts
import { analyze, classify } from "./index";

console.log(classify("D41D8CD98F00B204E9800998ECF8427E"));
// { status: "fix", fixed: "d41d8cd98f00b204e9800998ecf8427e" }

for (const f of analyze("d41d8cd9\nsha256-AAAA\n")) {
  console.log(f.digest, f.status);
}
```

`classify(digest)` returns the status and the normalised form. `analyze(text, max)` splits text into lines, skips blanks and comments, and returns one finding per digest with `digest` (the 1-based number), `status`, `text` and `fixed`. `run(argv)` takes the same arguments as the command line and returns the exit code instead of exiting, so it is safe to call from a test.

## Exit codes

| Code | Meaning |
|---|---|
| 0 | every digest is `ok`, or there were none |
| 1 | at least one digest is `fix` or `warn` |
| 2 | bad input: unknown flag, bad `--max`, unreadable file, or no file given |

Note that `--quiet` and `--fix` do not change the exit code. A run that writes a `.fixed` file still exits 1 if the original needed fixing, so a CI job notices that the committed list is out of date.

## Limitations

It favours predictable behaviour over speed on pathological inputs. ficul checks the shape of a digest, not whether it matches any file: it never hashes anything. Algorithms other than the hex lengths and SRI prefixes listed above are not recognised.

## FAQ

**Does it change my checksums and digests?**
Only with `--fix`, and then it writes a new file; the input is never modified in place.

**Can it run in CI?**
Yes. The exit codes are the contract; `--report json` gives machine-readable details.

**Why not use a bigger library?**
Use one if you already depend on it. This is for scripts and CI jobs where a single file is easier to audit.

**Does `--max` count comments?**
No. Only digests are counted, so `--max 3` reports the first three digests.

## Testing

The file contains an exported `selfTest()` function that checks classification, normalisation, comment handling and `--max`. Run it with:

```sh
node --experimental-strip-types src/index.ts --self-test
```

It prints `self-test ok` and exits 0 on success. Add a case for every bug you fix.

## Contributing

Issues with a minimal failing input are the most useful kind of report.

## Design choices

Defaults are strict; flags relax them. There is no configuration file, only flags. The parser never guesses silently; it reports ambiguity.

## Changelog

- 0.1.0: first release.
