import { CURRENT_VERSION, loadFixture, loadV01Parser, loadV02Parser } from "./utils.ts";

const v01 = loadV01Parser();
const v02 = loadV02Parser();

function getHeapUsed(): number {
  if (globalThis.gc) {
    globalThis.gc();
  }
  return process.memoryUsage().heapUsed / 1024 / 1024;
}

function formatMB(mb: number): string {
  return `${mb.toFixed(2)} MB`;
}

console.log("\n" + "=".repeat(80));
console.log(`MEMORY BENCHMARK: v0.1.9 vs v${CURRENT_VERSION}`);
console.log("=".repeat(80));

const fixtures = [
  { name: "medium", file: "sample-medium.html" },
  { name: "large", file: "sample-large.html" },
  { name: "deep", file: "sample-deep.html" },
];

for (const { name, file } of fixtures) {
  const html = loadFixture(file);

  // v0.1.9
  const v01Before = getHeapUsed();
  const v01Doc = v01.DomParser().parseFromString(html).root;
  const v01After = getHeapUsed();
  const v01Used = v01After - v01Before;

  // v0.2.x
  const v02Before = getHeapUsed();
  const v02Doc = v02.DomParser().parseFromString(html).root;
  const v02After = getHeapUsed();
  const v02Used = v02After - v02Before;

  const ratio = v01Used > 0 ? v01Used / v02Used : 0;

  console.log(`\n${name} (${html.length} bytes)`);
  console.log(`  v0.1.9 heap: ${formatMB(v01Used)}`);
  console.log(`  v${CURRENT_VERSION} heap: ${formatMB(v02Used)}`);
  console.log(`  Ratio: ${ratio.toFixed(2)}x ${ratio > 1 ? "(less memory)" : "(more memory)"}`);

  // Keep references alive
  v01Doc;
  v02Doc;
}

console.log("\n" + "=".repeat(80));
