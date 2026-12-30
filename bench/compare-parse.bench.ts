// compare-parse.bench.ts
/**
 * Compares the current `Parser`/`DomParser` against `jsdom`,
 * `htmlparser2` and `cheerio` for parsing and querying.
 * `htmlparser2` is queried through `css-select`, the query engine of its
 * ecosystem, and `cheerio` through its own selector API. None of the
 * third-party parsers is part of the generation benchmark: they are parsers
 * without a document creation API.
 *
 * ```bash
 * node --experimental-strip-types bench/compare-parse.bench.ts
 * ```
 *
 * The README benchmark blocks can be regenerated with
 * `bench/update-readme.ts`.
 */
import { selectAll } from "css-select";
import { JSDOM } from "jsdom";
import * as cheerio from "cheerio";
import * as htmlparser2 from "htmlparser2";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DomParser, Parser } from "../dist/index.mjs";

export const RUNS = 1000;
const WARMUPS = 100;
export const QUERY_RUNS = 1000;
const QUERY_WARMUPS = 1000;
const QUERY_ATTEMPTS = 3;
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
const parseJsdom = (): Doc => new JSDOM(html).window.document;
const parseHtmlparser2 = (): Doc => htmlparser2.parseDocument(html);
const parseCheerio = (): Doc => cheerio.load(html);

function average(fn: () => void, runs = RUNS, warmups = WARMUPS): number {
  for (let i = 0; i < warmups; i++) fn();
  const start = performance.now();
  for (let i = 0; i < runs; i++) fn();
  return (performance.now() - start) / runs;
}

function benchmarkQuery(doc: Doc): void {
  Array.from(doc.querySelectorAll("p"));
}

function benchmarkQueryHtmlparser2(doc: Doc): void {
  Array.from(selectAll("p", doc));
}

function benchmarkQueryCheerio(doc: Doc): void {
  Array.from(doc("p"));
}

function queryAllParagraphs(doc: Doc): number {
  return doc.querySelectorAll("p").length;
}

function benchmarkGenerate(doc: Doc, generator: Doc["createElement"]): void {
  const section = doc.querySelector("section");
  for (let i = 0; i < GENERATE_DIVS; i++) {
    section.append(generator("div"));
  }
}

// The query measurements run first and take the best of three averages:
// the parse benchmarks allocate megabytes of garbage (a thousand jsdom
// parses alone), the GC pauses of that phase would land inside the
// microsecond scale query windows if they ran before it.
export function runBenchmarks(): BenchmarkResults {
  const domParserDoc = parseDomParser();
  const jsdomDoc = parseJsdom();
  const htmlparser2Doc = parseHtmlparser2();
  const cheerioDoc = parseCheerio();

  const bestQuery = (measure: () => void): number => {
    let best = Number.POSITIVE_INFINITY;
    for (let i = 0; i < QUERY_ATTEMPTS; i++) {
      best = Math.min(best, average(measure, QUERY_RUNS, QUERY_WARMUPS));
    }
    return best;
  };

  const query: Measurement[] = [
    {
      label: "DomParser",
      value: bestQuery(() => benchmarkQuery(domParserDoc)),
    },
    {
      label: "jsdom",
      value: bestQuery(() => benchmarkQuery(jsdomDoc)),
    },
    {
      label: "htmlparser2",
      value: bestQuery(() => benchmarkQueryHtmlparser2(htmlparser2Doc)),
    },
    {
      label: "cheerio",
      value: bestQuery(() => benchmarkQueryCheerio(cheerioDoc)),
    },
  ];

  const parse: Measurement[] = [
    { label: "Parser", value: average(() => parseParser()) },
    { label: "DomParser", value: average(() => parseDomParser()) },
    { label: "jsdom", value: average(() => parseJsdom()) },
    { label: "htmlparser2", value: average(() => parseHtmlparser2()) },
    { label: "cheerio", value: average(() => parseCheerio()) },
  ];

  const domParserDocs = Array.from({ length: GENERATE_RUNS }, () => parseDomParser());
  const jsdomDocs = Array.from({ length: GENERATE_RUNS }, () => parseJsdom());
  const startDomParser = performance.now();
  for (const doc of domParserDocs) benchmarkGenerate(doc, doc.createElement.bind(doc));
  const domParserGenerate = (performance.now() - startDomParser) / GENERATE_RUNS;

  const startJsdom = performance.now();
  for (const doc of jsdomDocs) benchmarkGenerate(doc, doc.createElement.bind(doc));
  const jsdomGenerate = (performance.now() - startJsdom) / GENERATE_RUNS;

  const generate: Measurement[] = [
    { label: "DomParser", value: domParserGenerate },
    { label: "jsdom", value: jsdomGenerate },
  ];

  return {
    htmlLength: html.length,
    paragraphs: queryAllParagraphs(domParserDoc),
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
    `Query Performance (${QUERY_RUNS} runs average, per query call of ${results.paragraphs} paragraphs)`,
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

  console.log(`\nJSDOM/htmlparser2/cheerio comparison (${RUNS} runs average)\n`);
  console.log(`HTML markup: ${results.htmlLength} characters`);
  console.log(`Paragraphs found: ${results.paragraphs}\n`);

  console.log("Parsing:");
  const parseWidth = labelWidth(results.parse);
  for (const item of results.parse) {
    const ratio = item.label === "jsdom" ? "" : ` (${speedup(results.parse, item.label)})`;
    console.log(`  ${item.label.padEnd(parseWidth)} ${formatValue(item.value)}ms${ratio}`);
  }

  console.log(`\nQuerying ${results.paragraphs} paragraphs (per query call):`);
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
