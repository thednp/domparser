import type { CompareResult } from "./utils.ts";
import {
  benchQuery,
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
  { name: "medium", file: "sample-medium.html" },
  { name: "large", file: "sample-large.html" },
  { name: "svg", file: "sample-svg.html" },
];

const selectors = [
  "div",
  ".card",
  "#content",
  "section",
  "p",
  "[data-id]",
  "h2",
  "a",
  "button",
  "span",
  "ul",
  "li",
  "article",
  "svg",
  "circle",
];

const results: CompareResult[] = [];

for (const { name, file } of fixtures) {
  const html = loadFixture(file);
  const iterations = 50;

  console.log(`\nQuery ${name} (${selectors.length} selectors, ${iterations} iterations)...`);

  const v01Doc = v01.DomParser().parseFromString(html).root;
  const v01Result = benchQuery("v0.1.9", v01Doc, selectors, iterations);

  const v021Doc = v021.DomParser().parseFromString(html).root;
  const v021Result = benchQuery("v0.2.1", v021Doc, selectors, iterations);

  const currentDoc = current.DomParser().parseFromString(html).root;
  const currentResult = benchQuery(`v${CURRENT_VERSION}`, currentDoc, selectors, iterations);

  results.push({
    fixture: `query:${name}`,
    v01: v01Result,
    v021: v021Result,
    current: currentResult,
    speedup: currentResult.ms > 0 ? v01Result.ms / currentResult.ms : 0,
    speedup021: currentResult.ms > 0 ? v021Result.ms / currentResult.ms : 0,
  });
}

printCompare(results);
