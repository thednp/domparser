// compare-parse.bench.ts
/**
 * Compares the current `Parser`/`DomParser`, their v0.2.1 and v0.1.x
 * counterparts, and `jsdom` for parsing and querying.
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
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DomParser, Parser } from "../dist/index.js";

const requireV01 = createRequire(import.meta.url);
const v01 = requireV01("./fixtures/v0.1-latest/dist/index.cjs") as {
  Parser: () => { parseFromString(source: string): { root: Doc } };
  DomParser: () => { parseFromString(source: string): { root: Doc } };
};
const v021 = requireV01("./fixtures/v0.2.1/dist/index.cjs") as {
  Parser: () => { parseFromString(source: string): { root: Doc } };
  DomParser: () => { parseFromString(source: string): { root: Doc } };
};

export const RUNS = 1000;
const WARMUPS = 100;
export const QUERY_RUNS = 1000;
const QUERY_WARMUPS = 200;
const GENERATE_RUNS = 50;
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
const parseV021Parser = (): Doc => v021.Parser().parseFromString(html).root;
const parseV021DomParser = (): Doc => v021.DomParser().parseFromString(html).root;
const parseV01Parser = (): Doc => v01.Parser().parseFromString(html).root;
const parseV01DomParser = (): Doc => v01.DomParser().parseFromString(html).root;
const parseJsdom = (): Doc => new JSDOM(html).window.document;

function average(fn: () => void, runs = RUNS, warmups = WARMUPS): number {
  for (let i = 0; i < warmups; i++) fn();
  const start = performance.now();
  for (let i = 0; i < runs; i++) fn();
  return (performance.now() - start) / runs;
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
    { label: "Parser (0.2.1)", value: average(() => parseV021Parser()) },
    { label: "DomParser (0.2.1)", value: average(() => parseV021DomParser()) },
    { label: "Parser (0.1.x)", value: average(() => parseV01Parser()) },
    { label: "DomParser (0.1.x)", value: average(() => parseV01DomParser()) },
    { label: "jsdom", value: average(() => parseJsdom()) },
  ];

  const domParserDoc = parseDomParser();
  const v021DomParserDoc = parseV021DomParser();
  const v01DomParserDoc = parseV01DomParser();
  const jsdomDoc = parseJsdom();

  const query: Measurement[] = [
    {
      label: "DomParser",
      value: average(() => benchmarkQuery(domParserDoc), QUERY_RUNS, QUERY_WARMUPS),
    },
    {
      label: "DomParser (0.2.1)",
      value: average(() => benchmarkQuery(v021DomParserDoc), QUERY_RUNS, QUERY_WARMUPS),
    },
    {
      label: "DomParser (0.1.x)",
      value: average(() => benchmarkQuery(v01DomParserDoc), QUERY_RUNS, QUERY_WARMUPS),
    },
    {
      label: "jsdom",
      value: average(() => benchmarkQuery(jsdomDoc), QUERY_RUNS, QUERY_WARMUPS),
    },
  ];

  const domParserDocs = Array.from({ length: GENERATE_RUNS }, () => parseDomParser());
  const v021DomParserDocs = Array.from({ length: GENERATE_RUNS }, () => parseV021DomParser());
  const jsdomDocs = Array.from({ length: GENERATE_RUNS }, () => parseJsdom());
  const startDomParser = performance.now();
  for (const doc of domParserDocs) benchmarkGenerate(doc, doc.createElement.bind(doc));
  const domParserGenerate = (performance.now() - startDomParser) / GENERATE_RUNS;

  const startV021DomParser = performance.now();
  for (const doc of v021DomParserDocs) benchmarkGenerate(doc, doc.createElement.bind(doc));
  const v021DomParserGenerate = (performance.now() - startV021DomParser) / GENERATE_RUNS;

  const startJsdom = performance.now();
  for (const doc of jsdomDocs) benchmarkGenerate(doc, doc.createElement.bind(doc));
  const jsdomGenerate = (performance.now() - startJsdom) / GENERATE_RUNS;

  const generate: Measurement[] = [
    { label: "DomParser", value: domParserGenerate },
    { label: "DomParser (0.2.1)", value: v021DomParserGenerate },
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
  if (value < 1) return value.toFixed(3);
  return value < 10 ? value.toFixed(2) : value.toFixed(1);
}

function barLine(
  item: Measurement,
  nameWidth: number,
  maxValue: number,
  scale: number,
  unit: string,
): string {
  const value = item.value * scale;
  const width = maxValue === 0 ? 0 : Math.max(1, Math.round((value / maxValue) * BAR_WIDTH));
  return `${item.label.padEnd(nameWidth)} ${"█".repeat(width)} ${formatValue(value)}${unit}`;
}

function tickLine(maxValue: number, unit: string): string {
  const left = `0${unit}`;
  const mid = `${formatValue(maxValue / 2)}${unit}`;
  const right = `${formatValue(maxValue)}${unit}`;
  const midSpaces = Math.max(2, Math.floor(BAR_WIDTH / 2) - Math.floor(mid.length / 2));
  const rightSpaces = Math.max(
    2,
    BAR_WIDTH - Math.floor(BAR_WIDTH / 2) - Math.ceil(mid.length / 2) - Math.ceil(right.length / 2),
  );

  return `${left}${" ".repeat(midSpaces)}${mid}${" ".repeat(rightSpaces)}${right}`;
}

export function renderChart(title: string, items: Measurement[], unit: "ms" | "µs" = "ms"): string {
  const scale = unit === "µs" ? 1000 : 1;
  const sorted = [...items].sort((a, b) => a.value - b.value);
  const nameWidth = Math.max(...sorted.map((item) => item.label.length));
  const maxValue = Math.max(...sorted.map((item) => item.value * scale));
  const generated = new Date().toISOString().replace("T", " ").replace(/\..+$/, " UTC");

  const lines = [
    title,
    "",
    ...sorted.map((item) => barLine(item, nameWidth, maxValue, scale, unit)),
    "",
    tickLine(maxValue, unit),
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
    `Query Performance (${QUERY_RUNS} runs average, per querySelectorAll call of ${results.paragraphs} paragraphs)`,
    results.query,
    "µs",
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
  const labelWidth = (values: Measurement[]): number =>
    Math.max(...values.map((item) => item.label.length));

  console.log(`\nJSDOM comparison (${RUNS} runs average)\n`);
  console.log(`HTML markup: ${results.htmlLength} characters`);
  console.log(`Paragraphs found: ${results.paragraphs}\n`);

  console.log("Parsing:");
  const parseWidth = labelWidth(results.parse);
  for (const item of results.parse) {
    const ratio = item.label === "jsdom" ? "" : ` (${speedup(results.parse, item.label)})`;
    console.log(`  ${item.label.padEnd(parseWidth)} ${formatValue(item.value)}ms${ratio}`);
  }

  console.log(`\nQuerying ${results.paragraphs} paragraphs (per querySelectorAll call):`);
  const queryWidth = labelWidth(results.query);
  for (const item of results.query) {
    const ratio = item.label === "jsdom" ? "" : ` (${speedup(results.query, item.label)})`;
    console.log(`  ${item.label.padEnd(queryWidth)} ${formatValue(item.value * 1000)}µs${ratio}`);
  }

  console.log(`\nGenerating and appending ${GENERATE_DIVS} divs:`);
  const generateWidth = labelWidth(results.generate);
  for (const item of results.generate) {
    const ratio = item.label === "jsdom" ? "" : ` (${speedup(results.generate, item.label)})`;
    console.log(`  ${item.label.padEnd(generateWidth)} ${formatValue(item.value)}ms${ratio}`);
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
