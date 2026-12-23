#!/usr/bin/env node
// pivok: Reports host ports used twice and risky unquoted port mappings in Docker Compose files.
// Usage: node index.ts [--json] [--quiet] [--max N] FILE [FILE ...]
// Exit status: 0 nothing found, 1 findings, 2 a file could not be read.
// Needs Node.js 22.18 or newer (runs TypeScript directly). MIT License. See LICENSE.
import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";

export type Finding = { line: number; message: string };

const ITEM = /^\s*-\s*(["']?)((?:[\d.]+:)?\d+:\d+)(?:\/\w+)?\1\s*$/;

export function check(text: string, base = "."): Finding[] {
  const out: Finding[] = [];
  const used = new Map<string, [string, number]>();
  let service = "";
  text.split(/\r?\n/).forEach((l, i) => {
    const line = i + 1;
    const svc = l.match(/^ {2}([\w.-]+):\s*$/);
    if (svc) service = svc[1];
    const m = l.match(ITEM);
    if (!m) return;
    const parts = m[2].split(":");
    const [host, container] = parts.slice(-2).map(Number);
    const addr = parts.length === 3 ? parts[0] : "0.0.0.0";
    if (host > 65535 || container > 65535) out.push({ line, message: `port ${Math.max(host, container)} is above 65535` });
    if (!m[1] && host < 60 && container < 60) out.push({ line, message: `unquoted ${m[2]} can be read as a base-60 number; quote it` });
    const key = `${addr}:${host}`;
    const prev = used.get(key);
    if (prev) out.push({ line, message: `host port ${host} already published by ${prev[0]} on line ${prev[1]}` });
    else used.set(key, [service, line]);
  });
  return out;
}

export function main(argv: string[]): number {
  const files: string[] = [];
  let json = false;
  let quiet = false;
  let max = 0;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") json = true;
    else if (a === "--quiet") quiet = true;
    else if (a === "--max") max = Number(argv[++i] ?? "0");
    else files.push(a);
  }
  if (files.length === 0 || Number.isNaN(max)) {
    console.error("usage: node index.ts [--json] [--quiet] [--max N] FILE [FILE ...]");
    return 2;
  }
  let total = 0;
  for (const f of files) {
    let text: string;
    try {
      text = readFileSync(f === "-" ? 0 : f, "utf8");
    } catch (e) {
      console.error(`pivok: ${f}: ${(e as Error).message}`);
      return 2;
    }
    const found = check(text, f === "-" ? "." : dirname(f));
    found.sort((x, y) => x.line - y.line || (x.message < y.message ? -1 : x.message > y.message ? 1 : 0));
    for (const x of found) {
      total++;
      if (!quiet) console.log(json ? JSON.stringify({ file: f, line: x.line, message: x.message }) : `${f}:${x.line}: ${x.message}`);
      if (max && total >= max) return 1;
    }
  }
  return total ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
