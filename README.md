# pivok

pivok is a TypeScript tool that checks Docker Compose files for host port collisions and prints a short report you can diff in CI.

Reports host ports used twice and risky unquoted port mappings in Docker Compose files.

## Install

```sh
git clone https://github.com/tahuq/pivok
cd pivok
```

It needs Node.js 22.18 or newer, which runs TypeScript directly; the whole tool is `index.ts`.

## Usage

```sh
node index.ts sample.yml
```

Pass several files at once, or `-` to read standard input. From your own code:

```ts
import { readFileSync } from "node:fs";
import { check } from "./index.ts";

for (const f of check(readFileSync("sample.yml", "utf8"))) console.log(f.line, f.message);
```

## What it checks

- A host port published by two services (or twice by one) on the same host address.
- An unquoted `HOST:CONTAINER` mapping where both numbers are under 60, which YAML 1.1 can read as base 60.
- A port number above 65535.

## Options

| Option | Effect |
|---|---|
| `--json` | print one JSON object per finding |
| `--quiet` | print nothing; only set the exit status |
| `--max N` | stop after N findings |

## Example

Running it on the `sample.yml` file in this repository prints:

```text
sample.yml:6: unquoted 22:22 can be read as a base-60 number; quote it
sample.yml:10: host port 8080 already published by web on line 5
sample.yml:15: port 70000 is above 65535
```

## Exit status

`0` when nothing is found, `1` when there are findings, `2` when a file cannot be read.

## Use in CI

Run `node index.ts <files>` as a build step. The job fails when pivok finds host port collisions in your Docker Compose files, and the log shows each file and line. Add `--json` if another tool reads the output.

## Design

- Findings are sorted by line, so two runs over the same input print the same report.
- Findings go to standard output and errors to standard error.
- No network access, no configuration file and no dependencies; flags only.

## FAQ

**Does it change my files?**
No. pivok only reads its input and never writes to it.

**Can it check many files at once?**
Yes. Pass them all on the command line; the exit status covers the whole run.

## Background

Compose fails to start the second service when two services publish the same host port. YAML 1.1 reads an unquoted 22:22 as a sexagesimal number, which is why the Compose docs quote ports. A mapping without a host address binds every interface, not only localhost. Container ports may repeat across services; only the host side has to be unique.

## Limitations

Only the short port syntax is read.

## License

MIT. See [LICENSE](LICENSE).
