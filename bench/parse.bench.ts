import type { CompareResult } from "./utils.ts";
import {
  benchParse,
  CURRENT_VERSION,
  loadFixture,
  loadV01Parser,
  loadV02Parser,
  printCompare,
} from "./utils.ts";

const v01 = loadV01Parser();
const v02 = loadV02Parser();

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

  const v02Parser = v02.Parser();
  const v02Result = benchParse(`v${CURRENT_VERSION}`, v02Parser, html, iterations);

  results.push({
    fixture: `parse:${name}`,
    v01: v01Result,
    v02: v02Result,
    speedup: v02Result.ms > 0 ? v01Result.ms / v02Result.ms : 0,
  });
}

// Also benchmark DomParser
for (const { name, file, iterations } of fixtures) {
  const html = loadFixture(file);

  console.log(`\nDomParser ${name} (${html.length} bytes, ${iterations} iterations)...`);

  const v01Dom = v01.DomParser();
  const v01Result = benchParse("v0.1.9-DomParser", v01Dom, html, iterations);

  const v02Dom = v02.DomParser();
  const v02Result = benchParse(`v${CURRENT_VERSION}-DomParser`, v02Dom, html, iterations);

  results.push({
    fixture: `domparse:${name}`,
    v01: v01Result,
    v02: v02Result,
    speedup: v02Result.ms > 0 ? v01Result.ms / v02Result.ms : 0,
  });
}

printCompare(results);
