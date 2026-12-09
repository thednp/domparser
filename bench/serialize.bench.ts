import type { CompareResult } from "./utils.ts";
import {
  benchSerialize,
  CURRENT_VERSION,
  loadFixture,
  loadV01Parser,
  loadV02Parser,
  printCompare,
} from "./utils.ts";

const v01 = loadV01Parser();
const v02 = loadV02Parser();

const fixtures = [
  { name: "small", file: "sample-small.html", iterations: 500 },
  { name: "medium", file: "sample-medium.html", iterations: 50 },
  { name: "deep", file: "sample-deep.html", iterations: 50 },
  { name: "svg", file: "sample-svg.html", iterations: 50 },
];

const results: CompareResult[] = [];

for (const { name, file, iterations } of fixtures) {
  const html = loadFixture(file);

  console.log(`\nSerialize ${name} (${iterations} iterations)...`);

  const v01Doc = v01.DomParser().parseFromString(html).root;
  const v01Result = benchSerialize("v0.1.9", v01Doc, iterations);

  const v02Doc = v02.DomParser().parseFromString(html).root;
  const v02Result = benchSerialize(`v${CURRENT_VERSION}`, v02Doc, iterations);

  results.push({
    fixture: `serialize:${name}`,
    v01: v01Result,
    v02: v02Result,
    speedup: v02Result.ms > 0 ? v01Result.ms / v02Result.ms : 0,
  });
}

printCompare(results);
