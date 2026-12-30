// compare-selectors.bench.ts
/**
 * Benchmarks the selector cache behavior of `DomParser`.
 *
 * ```bash
 * node --experimental-strip-types bench/compare-selectors.bench.ts
 * ```
 */
import { DomParser, selectorCache } from "../dist/index.mjs";

const ITEMS = 1000;
const RUNS = 1000;

const html = `
<div class="container">
  ${Array(ITEMS).fill('<p class="text">Item</p>').join("\n")}
</div>
`.trim();

const doc = DomParser().parseFromString(html).root;

console.log(`Benchmarking DomParser selector cache (${RUNS} runs)`);

// Warm up both uncached and cached paths.
selectorCache.clear();
doc.querySelectorAll("p.text");

console.time("uncached");
selectorCache.clear();
for (let i = 0; i < RUNS; i++) {
  doc.querySelectorAll("p.text");
}
console.timeEnd("uncached");

console.time("cached");
for (let i = 0; i < RUNS; i++) {
  doc.querySelectorAll("p.text");
}
console.timeEnd("cached");

console.log("Cache stats:", selectorCache.getStats());
