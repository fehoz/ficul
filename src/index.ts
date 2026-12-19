// ficul: pbkdf iter
// Classifies checksum/digest lines as ok, fix or warn.
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const VERSION = "0.3.6";

export type Status = "ok" | "fix" | "warn";
export interface Finding { digest: number; status: Status; text: string; fixed: string }

const HEX_LENGTHS = [32, 40, 56, 64, 96, 128];
const SRI_BYTES: Record<string, number> = { sha256: 32, sha384: 48, sha512: 64 };

/** Classify one digest string and give its normalised form. */
export function classify(d: string): { status: Status; fixed: string } {
  if (/^[0-9a-fA-F]+$/.test(d)) {
    if (!HEX_LENGTHS.includes(d.length)) return { status: "warn", fixed: d }; // truncated
    const lower = d.toLowerCase();
    return { status: lower === d ? "ok" : "fix", fixed: lower };
  }
  const m = /^(sha256|sha384|sha512)-([A-Za-z0-9+/_-]+={0,2})$/.exec(d);
  if (m) {
    const std = m[2].replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Buffer.from(std, "base64").length;
    if (bytes !== SRI_BYTES[m[1]]) return { status: "warn", fixed: d };
    const fixed = m[1] + "-" + std;
    return { status: fixed === d ? "ok" : "fix", fixed };
  }
  return { status: "warn", fixed: d };
}

/** Analyse text with one digest per line; blank lines and # comments are skipped. */
export function analyze(text: string, max = Infinity): Finding[] {
  const out: Finding[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (out.length >= max) break;
    const c = classify(line);
    out.push({ digest: out.length + 1, status: c.status, text: line, fixed: c.fixed });
  }
  return out;
}

export function run(argv: string[]): number {
  let quiet = false, stdin = false, fix = false, json = false, max = Infinity;
  const paths: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--quiet") quiet = true;
    else if (a === "--stdin") stdin = true;
    else if (a === "--fix") fix = true;
    else if (a === "--max") {
      max = Number(argv[++i]);
      if (!Number.isInteger(max) || max < 1) { console.error("ficul: --max needs a positive integer"); return 2; }
    } else if (a === "--report") {
      if (argv[++i] !== "json") { console.error("ficul: --report only supports json"); return 2; }
      json = true;
    } else if (a === "-") stdin = true;
    else if (a.startsWith("--")) { console.error("ficul: unknown flag " + a); return 2; }
    else paths.push(a);
  }
  if (!stdin && paths.length !== 1) { console.error("usage: ficul [--quiet] [--stdin] [--fix] [--max N] [--report json] FILE"); return 2; }
  let text: string;
  try { text = readFileSync(stdin ? 0 : paths[0], "utf8"); }
  catch (e) { console.error("ficul: cannot read input: " + (e as Error).message); return 2; }
  const findings = analyze(text, max);
  if (!quiet) {
    for (const f of findings) {
      if (json) console.log(JSON.stringify({ digest: f.digest, status: f.status, text: f.text }));
      else console.log(`ficul: digest ${f.digest}: ${f.status} - ${f.text.slice(0, 70)}`);
    }
  }
  if (fix && !stdin) writeFileSync(paths[0] + ".fixed", findings.map((f) => f.fixed + "\n").join(""));
  return findings.some((f) => f.status !== "ok") ? 1 : 0;
}

export function selfTest(): void {
  const eq = (a: unknown, b: unknown) => { if (a !== b) throw new Error(`expected ${String(b)}, got ${String(a)}`); };
  eq(classify("d41d8cd98f00b204e9800998ecf8427e").status, "ok");
  eq(classify("D41D8CD98F00B204E9800998ECF8427E").fixed, "d41d8cd98f00b204e9800998ecf8427e");
  eq(classify("D41D8CD98F00B204E9800998ECF8427E").status, "fix");
  eq(classify("d41d8cd9").status, "warn");
  eq(classify("sha256-47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU=").status, "fix");
  eq(classify("sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=").status, "ok");
  eq(classify("sha256-AAAA").status, "warn");
  eq(analyze("# c\n\nzz\nd41d8cd98f00b204e9800998ecf8427e\n").length, 2);
  eq(analyze("a\nb\nc\n", 2).length, 2);
  eq(run([]), 2);
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  if (process.argv.includes("--self-test")) { selfTest(); console.log("self-test ok"); process.exit(0); }
  process.exit(run(process.argv.slice(2)));
}
