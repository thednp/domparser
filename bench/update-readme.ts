// update-readme.ts
/**
 * Runs the jsdom comparison benchmark and rewrites the two benchmark blocks
 * in the root `README.md`.
 *
 * ```bash
 * node --experimental-strip-types bench/update-readme.ts
 * ```
 *
 * Build the current package first with `pnpm build`.
 */
import { runBenchmarks, updateReadme } from "./compare-parse.bench.ts";

const results = runBenchmarks();
updateReadme(results);
console.log("README jsdom benchmark blocks updated.");
