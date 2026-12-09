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
  v021: BenchResult;
  current: BenchResult;
  speedup: number;
  speedup021: number;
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

export function loadV021Parser() {
  const v021 = require("./fixtures/v0.2.1/dist/index.cjs");
  return { Parser: v021.Parser, DomParser: v021.DomParser };
}

export function loadCurrentParser() {
  const current = require("../dist/index.cjs");
  return { Parser: current.Parser, DomParser: current.DomParser };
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
  console.log(`BENCHMARK COMPARISON: v0.1.9 vs v0.2.1 vs v${CURRENT_VERSION}`);
  console.log("=".repeat(80));

  for (const r of results) {
    const speedup = r.current.ms > 0 ? r.v01.ms / r.current.ms : 0;
    const speedup021 = r.current.ms > 0 ? r.v021.ms / r.current.ms : 0;
    const arrow = speedup > 1 ? "▲" : speedup < 1 ? "▼" : "=";
    const arrow021 = speedup021 > 1 ? "▲" : speedup021 < 1 ? "▼" : "=";
    const pct = ((speedup - 1) * 100).toFixed(1);
    const pct021 = ((speedup021 - 1) * 100).toFixed(1);

    console.log(`\n${r.fixture}`);
    console.log(`  ${r.v01.name}: ${formatMs(r.v01.ms)} (${formatOps(r.v01.ops)} ops)`);
    console.log(`  ${r.v021.name}: ${formatMs(r.v021.ms)} (${formatOps(r.v021.ops)} ops)`);
    console.log(`  ${r.current.name}: ${formatMs(r.current.ms)} (${formatOps(r.current.ops)} ops)`);
    console.log(`  ${arrow} vs v0.1.9: ${speedup.toFixed(2)}x (${speedup > 1 ? "+" : ""}${pct}%)`);
    console.log(
      `  ${arrow021} vs v0.2.1: ${speedup021.toFixed(2)}x (${speedup021 > 1 ? "+" : ""}${pct021}%)`,
    );
  }

  console.log("\n" + "=".repeat(80));
}
