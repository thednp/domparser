import type { CompareResult } from "./utils.ts";
import {
  benchSerialize,
  CURRENT_VERSION,
  loadCurrentParser,
  loadFixture,
  loadV01Parser,
  loadV021Parser,
  printCompare,
} from "./utils.ts";

const v01 = loadV01Parser();
const v021 = loadV021Parser();
const current = loadCurrentParser();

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

  const v021Doc = v021.DomParser().parseFromString(html).root;
  const v021Result = benchSerialize("v0.2.1", v021Doc, iterations);

  const currentDoc = current.DomParser().parseFromString(html).root;
  const currentResult = benchSerialize(`v${CURRENT_VERSION}`, currentDoc, iterations);

  results.push({
    fixture: `serialize:${name}`,
    v01: v01Result,
    v021: v021Result,
    current: currentResult,
    speedup: currentResult.ms > 0 ? v01Result.ms / currentResult.ms : 0,
    speedup021: currentResult.ms > 0 ? v021Result.ms / currentResult.ms : 0,
  });
}

printCompare(results);
