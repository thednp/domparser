// compare-parse.bench.ts
/**
 * Compares `Parser`, `DomParser`, and `jsdom` for parsing, querying, and
 * DOM generation.
 *
 * ```bash
 * node --experimental-strip-types bench/compare-parse.bench.ts
 * ```
 *
 * The README benchmark blocks can be regenerated with
 * `bench/update-readme.ts`.
 */
import { JSDOM } from "jsdom";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DomParser, Parser } from "../dist/index.js";

export const RUNS = 5;
const WARMUPS = 2;
const GENERATE_DIVS = 200;
const BAR_WIDTH = 50;

const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="description" content="A simple HTML5 page with metadata, comments, headings, and paragraphs.">
    <meta name="author" content="Your Name">
    <!-- This is a comment in the head section -->
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <main>
        <section>
            <h2>About This Page</h2>
            <p>This is a simple HTML5 page designed to demonstrate the use of metadata, comments, headings, and paragraphs.</p>
            <p>HTML5 provides a rich set of semantic elements that help in structuring content and improving accessibility and SEO.</p>
            <p>This is the first additional paragraph. You can use the p tag to define individual paragraphs in HTML.</p>
            <p>The second paragraph introduces more content. Each paragraph starts on a new line and stretches out to the full width available.</p>
            <p>Here is the third additional paragraph, demonstrating how to organize content into manageable blocks.</p>
            <p>The fourth paragraph helps to separate content visually and semantically, indicating new thoughts or topics.</p>
            <p>The fifth paragraph shows how to use the p tag to create paragraphs in HTML documents.</p>
            <p>The sixth paragraph illustrates the use of CSS to control the appearance of paragraphs, such as adding margins or padding.</p>
            <p>The seventh paragraph demonstrates the importance of paragraphs in organizing content for better readability.</p>
            <p>The eighth paragraph can be used to add more information or details to your webpage.</p>
            <p>The ninth paragraph further emphasizes the role of paragraphs in HTML for structuring content.</p>
            <p>The tenth paragraph concludes this set, showing how to effectively use the p tag to create paragraphs.</p>
            <p>Finally, the eleventh paragraph is here so the query benchmark has a meaningful result set.</p>
        </section>
    </main>
</body>
</html>
`.trim();

interface Measurement {
  label: string;
  value: number;
}

interface BenchmarkResults {
  htmlLength: number;
  paragraphs: number;
  parse: Measurement[];
  query: Measurement[];
  generate: Measurement[];
}

type Doc = any;

const parseParser = (): Doc => Parser().parseFromString(html).root;
const parseDomParser = (): Doc => DomParser().parseFromString(html).root;
const parseJsdom = (): Doc => new JSDOM(html).window.document;

function average(fn: () => void): number {
  for (let i = 0; i < WARMUPS; i++) fn();
  const start = performance.now();
  for (let i = 0; i < RUNS; i++) fn();
  return (performance.now() - start) / RUNS;
}

function benchmarkQuery(doc: Doc): void {
  Array.from(doc.querySelectorAll("p"));
}

function benchmarkGenerate(doc: Doc, generator: Doc["createElement"]): void {
  const section = doc.querySelector("section");
  for (let i = 0; i < GENERATE_DIVS; i++) {
    section.append(generator("div"));
  }
}

export function runBenchmarks(): BenchmarkResults {
  const parse: Measurement[] = [
    { label: "Parser", value: average(() => parseParser()) },
    { label: "DomParser", value: average(() => parseDomParser()) },
    { label: "jsdom", value: average(() => parseJsdom()) },
  ];

  const domParserDoc = parseDomParser();
  const jsdomDoc = parseJsdom();

  const query: Measurement[] = [
    { label: "DomParser", value: average(() => benchmarkQuery(domParserDoc)) },
    { label: "jsdom", value: average(() => benchmarkQuery(jsdomDoc)) },
  ];

  const domParserDocs = Array.from({ length: RUNS }, () => parseDomParser());
  const jsdomDocs = Array.from({ length: RUNS }, () => parseJsdom());
  const startDomParser = performance.now();
  for (const doc of domParserDocs) benchmarkGenerate(doc, doc.createElement.bind(doc));
  const domParserGenerate = (performance.now() - startDomParser) / RUNS;

  const startJsdom = performance.now();
  for (const doc of jsdomDocs) benchmarkGenerate(doc, doc.createElement.bind(doc));
  const jsdomGenerate = (performance.now() - startJsdom) / RUNS;

  const generate: Measurement[] = [
    { label: "DomParser", value: domParserGenerate },
    { label: "jsdom", value: jsdomGenerate },
  ];

  return {
    htmlLength: html.length,
    paragraphs: domParserDoc.querySelectorAll("p").length,
    parse,
    query,
    generate,
  };
}

function formatValue(value: number): string {
  return value < 10 ? value.toFixed(2) : value.toFixed(1);
}

function barLine(item: Measurement, nameWidth: number, maxValue: number): string {
  const width = maxValue === 0 ? 0 : Math.max(1, Math.round((item.value / maxValue) * BAR_WIDTH));
  return `${item.label.padEnd(nameWidth)} ${"█".repeat(width)} ${formatValue(item.value)}ms`;
}

function tickLine(maxValue: number): string {
  const left = `0ms`;
  const mid = `${formatValue(maxValue / 2)}ms`;
  const right = `${formatValue(maxValue)}ms`;
  const midSpaces = Math.max(2, Math.floor(BAR_WIDTH / 2) - Math.floor(mid.length / 2));
  const rightSpaces = Math.max(
    2,
    BAR_WIDTH - Math.floor(BAR_WIDTH / 2) - Math.ceil(mid.length / 2) - Math.ceil(right.length / 2),
  );

  return `${left}${" ".repeat(midSpaces)}${mid}${" ".repeat(rightSpaces)}${right}`;
}

export function renderChart(title: string, items: Measurement[]): string {
  const sorted = [...items].sort((a, b) => a.value - b.value);
  const nameWidth = Math.max(...sorted.map((item) => item.label.length));
  const maxValue = Math.max(...sorted.map((item) => item.value));
  const generated = new Date().toISOString().replace("T", " ").replace(/\..+$/, " UTC");

  const lines = [
    title,
    "",
    ...sorted.map((item) => barLine(item, nameWidth, maxValue)),
    "",
    tickLine(maxValue),
    "",
    `Generated on ${generated}`,
  ];

  return ["```", ...lines, "```"].join("\n");
}

export function replaceBlock(source: string, kind: "parse" | "query", content: string): string {
  const startMarker = `<!-- jsdom-benchmark:${kind}:start -->`;
  const endMarker = `<!-- jsdom-benchmark:${kind}:end -->`;
  const startIndex = source.indexOf(startMarker);
  const endIndex = source.indexOf(endMarker, startIndex);

  if (startIndex === -1 || endIndex === -1) {
    throw new Error(`Missing jsdom-benchmark:${kind} markers in README.md`);
  }

  return [
    source.slice(0, startIndex + startMarker.length),
    "",
    content,
    "",
    source.slice(endIndex),
  ].join("\n");
}

export function updateReadme(results: BenchmarkResults): void {
  const rootPath = fileURLToPath(new URL("../", import.meta.url));
  const readmePath = resolve(rootPath, "README.md");
  const current = readFileSync(readmePath, "utf8");

  const parseBlock = renderChart(
    `HTML Parsing Performance (${RUNS} runs average) (HTML ${results.htmlLength} characters)`,
    results.parse,
  );
  const queryBlock = renderChart(
    `Query Performance (${RUNS} runs average) (query ${results.paragraphs} paragraphs)`,
    results.query,
  );

  const updated = replaceBlock(
    replaceBlock(current, "parse", `### Parsing Benchmarks\n\n${parseBlock}`),
    "query",
    `### Query Benchmarks\n\n${queryBlock}`,
  );

  writeFileSync(readmePath, updated);
  console.log(`\nUpdated ${readmePath}`);
}

export function printResults(results: BenchmarkResults): void {
  const speedup = (values: Measurement[], ourLabel: string): string => {
    const ours = values.find((item) => item.label === ourLabel)?.value ?? 1;
    const theirs = values.find((item) => item.label === "jsdom")?.value ?? 1;
    return `${(theirs / ours).toFixed(1)}x faster than jsdom`;
  };

  console.log(`\nJSDOM comparison (${RUNS} runs average)\n`);
  console.log(`HTML markup: ${results.htmlLength} characters`);
  console.log(`Paragraphs found: ${results.paragraphs}\n`);

  console.log("Parsing:");
  for (const item of results.parse) {
    const ratio = item.label === "jsdom" ? "" : ` (${speedup(results.parse, item.label)})`;
    console.log(`  ${item.label.padEnd(9)} ${formatValue(item.value)}ms${ratio}`);
  }

  console.log(`\nQuerying ${results.paragraphs} paragraphs:`);
  for (const item of results.query) {
    const ratio = item.label === "jsdom" ? "" : ` (${speedup(results.query, item.label)})`;
    console.log(`  ${item.label.padEnd(9)} ${formatValue(item.value)}ms${ratio}`);
  }

  console.log(`\nGenerating and appending ${GENERATE_DIVS} divs:`);
  for (const item of results.generate) {
    const ratio = item.label === "jsdom" ? "" : ` (${speedup(results.generate, item.label)})`;
    console.log(`  ${item.label.padEnd(9)} ${formatValue(item.value)}ms${ratio}`);
  }
}

const isDirectRun =
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const results = runBenchmarks();
  printResults(results);
  console.log("\nRun `pnpm bench:update-readme` to refresh the README benchmark blocks.");
}
