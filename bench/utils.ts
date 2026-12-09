import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";

export interface BenchResult {
  name: string;
  ops: number;
  ms: number;
  ratio: number;
}

export interface CompareResult {
  fixture: string;
  v01: BenchResult;
  v02: BenchResult;
  speedup: number;
}

const FIXTURES_DIR = join(import.meta.dirname, "fixtures");
const require = createRequire(import.meta.url);

/** The version of the library under test. */
export const CURRENT_VERSION: string = require("../package.json").version;

export function loadFixture(name: string): string {
  return readFileSync(join(FIXTURES_DIR, name), "utf-8");
}

export function loadV01Parser() {
  const v01 = require("./fixtures/v0.1-latest/dist/index.cjs");
  return { Parser: v01.Parser, DomParser: v01.DomParser };
}

export function loadV02Parser() {
  const v02 = require("../dist/index.cjs");
  return { Parser: v02.Parser, DomParser: v02.DomParser };
}

export function benchParse(
  name: string,
  parser: { parseFromString(html: string): unknown },
  html: string,
  iterations: number,
): BenchResult {
  // warmup
  for (let i = 0; i < Math.min(10, iterations); i++) {
    parser.parseFromString(html);
  }

  const start = performance.now();
  for (let i = 0; i < iterations; i++) {
    parser.parseFromString(html);
  }
  const elapsed = performance.now() - start;

  return {
    name,
    ops: iterations,
    ms: elapsed,
    ratio: iterations / elapsed,
  };
}

export function benchQuery(
  name: string,
  doc: { querySelector(sel: string): unknown; querySelectorAll(sel: string): unknown },
  selectors: string[],
  iterations: number,
): BenchResult {
  // warmup
  for (const sel of selectors) {
    doc.querySelector(sel);
    doc.querySelectorAll(sel);
  }

  const start = performance.now();
  for (let i = 0; i < iterations; i++) {
    for (const sel of selectors) {
      doc.querySelector(sel);
      doc.querySelectorAll(sel);
    }
  }
  const elapsed = performance.now() - start;

  return {
    name,
    ops: iterations * selectors.length * 2,
    ms: elapsed,
    ratio: (iterations * selectors.length * 2) / elapsed,
  };
}

export function benchSerialize(
  name: string,
  doc: { documentElement?: { innerHTML: string; outerHTML: string; textContent: string } },
  iterations: number,
): BenchResult {
  if (!doc.documentElement) {
    return { name, ops: 0, ms: 0, ratio: 0 };
  }

  // warmup
  void doc.documentElement.innerHTML;
  void doc.documentElement.outerHTML;
  void doc.documentElement.textContent;

  const start = performance.now();
  for (let i = 0; i < iterations; i++) {
    void doc.documentElement!.innerHTML;
    void doc.documentElement!.outerHTML;
    void doc.documentElement!.textContent;
  }
  const elapsed = performance.now() - start;

  return {
    name,
    ops: iterations * 3,
    ms: elapsed,
    ratio: (iterations * 3) / elapsed,
  };
}

export function formatMs(ms: number): string {
  if (ms < 1) return `${(ms * 1000).toFixed(0)}µs`;
  return `${ms.toFixed(2)}ms`;
}

export function formatOps(ops: number): string {
  if (ops >= 1000) return `${(ops / 1000).toFixed(1)}k`;
  return ops.toFixed(0);
}

export function printCompare(results: CompareResult[]) {
  console.log("\n" + "=".repeat(80));
  console.log(`BENCHMARK COMPARISON: v0.1.9 vs v${CURRENT_VERSION}`);
  console.log("=".repeat(80));

  for (const r of results) {
    const speedup = r.v02.ms > 0 ? r.v01.ms / r.v02.ms : 0;
    const arrow = speedup > 1 ? "▲" : speedup < 1 ? "▼" : "=";
    const deltaPct = (speedup - 1) * 100;
    const pct = deltaPct.toFixed(1);

    console.log(`\n${r.fixture}`);
    console.log(`  ${r.v01.name}: ${formatMs(r.v01.ms)} (${formatOps(r.v01.ops)} ops)`);
    console.log(`  ${r.v02.name}: ${formatMs(r.v02.ms)} (${formatOps(r.v02.ops)} ops)`);
    console.log(`  ${arrow} ${speedup.toFixed(2)}x (${deltaPct > 0 ? "+" : ""}${pct}%)`);
  }

  console.log("\n" + "=".repeat(80));
}
