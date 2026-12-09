import type { CompareResult } from "./utils.ts";
import {
  benchParse,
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
  { name: "small", file: "sample-small.html", iterations: 1000 },
  { name: "medium", file: "sample-medium.html", iterations: 100 },
  { name: "large", file: "sample-large.html", iterations: 10 },
  { name: "deep", file: "sample-deep.html", iterations: 100 },
  { name: "svg", file: "sample-svg.html", iterations: 100 },
];

const results: CompareResult[] = [];

for (const { name, file, iterations } of fixtures) {
  const html = loadFixture(file);

  console.log(`\nParsing ${name} (${html.length} bytes, ${iterations} iterations)...`);

  const v01Parser = v01.Parser();
  const v01Result = benchParse("v0.1.9", v01Parser, html, iterations);

  const v021Parser = v021.Parser();
  const v021Result = benchParse("v0.2.1", v021Parser, html, iterations);

  const currentParser = current.Parser();
  const currentResult = benchParse(`v${CURRENT_VERSION}`, currentParser, html, iterations);

  results.push({
    fixture: `parse:${name}`,
    v01: v01Result,
    v021: v021Result,
    current: currentResult,
    speedup: currentResult.ms > 0 ? v01Result.ms / currentResult.ms : 0,
    speedup021: currentResult.ms > 0 ? v021Result.ms / currentResult.ms : 0,
  });
}

// Also benchmark DomParser
for (const { name, file, iterations } of fixtures) {
  const html = loadFixture(file);

  console.log(`\nDomParser ${name} (${html.length} bytes, ${iterations} iterations)...`);

  const v01Dom = v01.DomParser();
  const v01Result = benchParse("v0.1.9-DomParser", v01Dom, html, iterations);

  const v021Dom = v021.DomParser();
  const v021Result = benchParse("v0.2.1-DomParser", v021Dom, html, iterations);

  const currentDom = current.DomParser();
  const currentResult = benchParse(`v${CURRENT_VERSION}-DomParser`, currentDom, html, iterations);

  results.push({
    fixture: `domparse:${name}`,
    v01: v01Result,
    v021: v021Result,
    current: currentResult,
    speedup: currentResult.ms > 0 ? v01Result.ms / currentResult.ms : 0,
    speedup021: currentResult.ms > 0 ? v021Result.ms / currentResult.ms : 0,
  });
}

printCompare(results);
