import {
  CURRENT_VERSION,
  loadCurrentParser,
  loadFixture,
  loadV01Parser,
  loadV021Parser,
} from "./utils.ts";

const v01 = loadV01Parser();
const v021 = loadV021Parser();
const current = loadCurrentParser();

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
console.log(`MEMORY BENCHMARK: v0.1.9 vs v0.2.1 vs v${CURRENT_VERSION}`);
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

  // v0.2.1
  const v021Before = getHeapUsed();
  const v021Doc = v021.DomParser().parseFromString(html).root;
  const v021After = getHeapUsed();
  const v021Used = v021After - v021Before;

  // current
  const currentBefore = getHeapUsed();
  const currentDoc = current.DomParser().parseFromString(html).root;
  const currentAfter = getHeapUsed();
  const currentUsed = currentAfter - currentBefore;

  const ratio = v01Used > 0 ? v01Used / currentUsed : 0;
  const ratio021 = v021Used > 0 ? v021Used / currentUsed : 0;

  console.log(`\n${name} (${html.length} bytes)`);
  console.log(`  v0.1.9 heap: ${formatMB(v01Used)}`);
  console.log(`  v0.2.1 heap: ${formatMB(v021Used)}`);
  console.log(`  v${CURRENT_VERSION} heap: ${formatMB(currentUsed)}`);
  console.log(
    `  Ratio vs v0.1.9: ${ratio.toFixed(2)}x ${ratio > 1 ? "(less memory)" : "(more memory)"}`,
  );
  console.log(
    `  Ratio vs v0.2.1: ${ratio021.toFixed(2)}x ${ratio021 > 1 ? "(less memory)" : "(more memory)"}`,
  );

  // Keep references alive
  v01Doc;
  v021Doc;
  currentDoc;
}

console.log("\n" + "=".repeat(80));
