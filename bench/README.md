# Benchmark Suite

Comparative benchmarks between **v0.1.9** (latest v0.1.x) and the current version.

## Latest Version Comparison Results

Current version vs `v0.1.9` — Node.js v26.15.0, higher is better:

| Benchmark     | Fixture (size)                     |         v0.1.9 |       Current |       Result |
| ------------- | ---------------------------------- | -------------: | ------------: | -----------: |
| **Parse**     | Small (~1.1 kB)                    |   11,514 ops/s |  29,863 ops/s |  ▲ **2.59x** |
| **Parse**     | Medium (~88 kB)                    |      134 ops/s |     491 ops/s |  ▲ **3.67x** |
| **Parse**     | Large (~870 kB)                    |     12.2 ops/s |    42.8 ops/s |  ▲ **3.52x** |
| **Parse**     | Deep nesting (~4.5 kB, 100 levels) |    2,491 ops/s |   9,569 ops/s |  ▲ **3.84x** |
| **Parse**     | SVG-heavy (~25 kB, 50 icons)       |      477 ops/s |   1,688 ops/s |  ▲ **3.54x** |
| **DomParse**  | Small (~1.1 kB)                    |    1,894 ops/s |   8,778 ops/s |  ▲ **4.64x** |
| **DomParse**  | Medium (~88 kB)                    |     26.5 ops/s |     168 ops/s |  ▲ **6.32x** |
| **DomParse**  | Large (~870 kB)                    |     2.56 ops/s |    14.2 ops/s |  ▲ **5.55x** |
| **DomParse**  | Deep nesting (~4.5 kB, 100 levels) |      660 ops/s |   3,557 ops/s |  ▲ **5.39x** |
| **DomParse**  | SVG-heavy (~25 kB, 50 icons)       |      164 ops/s |     802 ops/s |  ▲ **4.90x** |
| **Query**     | Medium (~88 kB, 15 selectors)      |    1,737 ops/s |  16,993 ops/s |  ▲ **9.78x** |
| **Query**     | Large (~870 kB, 15 selectors)      |     73.9 ops/s |   1,142 ops/s | ▲ **15.45x** |
| **Query**     | SVG-heavy (~25 kB, 15 selectors)   |    9,293 ops/s |  91,241 ops/s |  ▲ **9.82x** |
| **Serialize** | Small (~1.1 kB)                    |   35,643 ops/s |  66,964 ops/s |  ▲ **1.88x** |
| **Serialize** | Medium (~88 kB)                    |      382 ops/s |     895 ops/s |  ▲ **2.34x** |
| **Serialize** | Deep nesting (~4.5 kB)             |    9,658 ops/s |  20,576 ops/s |  ▲ **2.13x** |
| **Serialize** | SVG-heavy (~25 kB)                 |    2,603 ops/s |   6,567 ops/s |  ▲ **2.52x** |
| **Memory**    | Medium (~88 kB)                    |  14.74 MB heap |  2.03 MB heap |   7.25x less |
| **Memory**    | Large (~870 kB)                    | 130.29 MB heap | 16.56 MB heap |   7.87x less |

> **Parse** and **DomParse** throughput counts one `parseFromString` call; **Query** throughput counts one `querySelector` + `querySelectorAll` pair; **Serialize** throughput counts one `innerHTML`/`outerHTML`/`textContent` access.
>
> ℹ️ **Note**: _results vary by hardware and Node.js version; run the benchmarks locally on your target platform. Deep-nesting memory is omitted because GC timing makes a single heap reading unreliable._

## Setup

```bash
# From project root
pnpm build
```

## Run Benchmarks

```bash
# Version comparison benchmarks
pnpm bench

# JSDOM / selector comparison benchmarks
pnpm bench:compare-parse
pnpm bench:compare-selectors

# Refresh the jsdom blocks in the root README
pnpm bench:update-readme

# Or run directly with Node
node --experimental-strip-types bench/parse.bench.ts
node --experimental-strip-types bench/query.bench.ts
node --experimental-strip-types bench/serialize.bench.ts
node --expose-gc --experimental-strip-types bench/memory.bench.ts
node --experimental-strip-types bench/compare-parse.bench.ts
node --experimental-strip-types bench/compare-selectors.bench.ts
node --experimental-strip-types bench/update-readme.ts

# Verify tokenizer output matches v0.1.x
pnpm bench:tokenize-compare
```

## Fixtures

| File                 | Size   | Description                           |
| -------------------- | ------ | ------------------------------------- |
| `sample-small.html`  | ~1KB   | Typical web page with common elements |
| `sample-medium.html` | ~88KB  | Complex page with 200 sections        |
| `sample-large.html`  | ~870KB | Stress test with 2000 articles        |
| `sample-deep.html`   | ~4KB   | Deep nesting (100 levels)             |
| `sample-svg.html`    | ~25KB  | SVG-heavy markup (50 SVG icons)       |

## Methodology

- **Parse**: Measures `Parser` and `DomParser` parse time across iterations
- **Query**: Measures `querySelector`/`querySelectorAll` with 15 selectors
- **Serialize**: Measures `innerHTML`/`outerHTML`/`textContent` generation
- **Memory**: Measures heap delta after parsing (requires `--expose-gc`)
- **JSDOM comparison**: Measures current `Parser`/`DomParser` against `jsdom` for parse, query, and DOM generation
- **Selector cache test**: Measures uncached vs cached `querySelectorAll` throughput

Each benchmark includes warmup iterations to allow JIT compilation.
