# Benchmark Suite

Comparative benchmarks between **v0.1.9** (latest v0.1.x), **v0.2.1** (the previous stable release) and the current version. The `vs v0.2.1` column is the gain of the current release over the previous stable one.

## Latest Version Comparison Results

Current version vs `v0.2.1` (and `v0.1.9`) — Node.js v26.15.0, higher is better:

| Benchmark     | Fixture (size)                     |         v0.1.9 |         v0.2.1 |       Current |   vs v0.2.1 |
| ------------- | ---------------------------------- | -------------: | -------------: | ------------: | ----------: |
| **Parse**     | Small (~1.1 kB)                    |   11,674 ops/s |   13,902 ops/s |  30,441 ops/s | ▲ **2.19x** |
| **Parse**     | Medium (~88 kB)                    |      138 ops/s |      183 ops/s |     491 ops/s | ▲ **2.68x** |
| **Parse**     | Large (~870 kB)                    |     12.6 ops/s |     14.9 ops/s |    44.0 ops/s | ▲ **2.95x** |
| **Parse**     | Deep nesting (~4.5 kB, 100 levels) |    2,587 ops/s |    3,854 ops/s |   9,990 ops/s | ▲ **2.59x** |
| **Parse**     | SVG-heavy (~25 kB, 50 icons)       |      465 ops/s |      744 ops/s |   1,611 ops/s | ▲ **2.17x** |
| **DomParse**  | Small (~1.1 kB)                    |    2,126 ops/s |    2,043 ops/s |   9,255 ops/s | ▲ **4.53x** |
| **DomParse**  | Medium (~88 kB)                    |     27.4 ops/s |     26.8 ops/s |     172 ops/s | ▲ **6.43x** |
| **DomParse**  | Large (~870 kB)                    |      2.6 ops/s |      2.7 ops/s |    14.3 ops/s | ▲ **5.34x** |
| **DomParse**  | Deep nesting (~4.5 kB, 100 levels) |      653 ops/s |      796 ops/s |   3,400 ops/s | ▲ **4.27x** |
| **DomParse**  | SVG-heavy (~25 kB, 50 icons)       |      166 ops/s |      194 ops/s |     728 ops/s | ▲ **3.76x** |
| **Query**     | Medium (~88 kB, 15 selectors)      |    1,690 ops/s |    6,125 ops/s |  15,507 ops/s | ▲ **2.53x** |
| **Query**     | Large (~870 kB, 15 selectors)      |     74.3 ops/s |      148 ops/s |   1,170 ops/s | ▲ **7.90x** |
| **Query**     | SVG-heavy (~25 kB, 15 selectors)   |    9,004 ops/s |   36,828 ops/s |  80,300 ops/s | ▲ **2.18x** |
| **Serialize** | Small (~1.1 kB)                    |   35,621 ops/s |   51,688 ops/s |  60,048 ops/s | ▲ **1.16x** |
| **Serialize** | Medium (~88 kB)                    |      399 ops/s |      515 ops/s |     850 ops/s | ▲ **1.65x** |
| **Serialize** | Deep nesting (~4.5 kB)             |    9,881 ops/s |   16,287 ops/s |  15,106 ops/s | ▼ **0.93x** |
| **Serialize** | SVG-heavy (~25 kB)                 |    2,932 ops/s |    4,926 ops/s |   6,125 ops/s | ▲ **1.24x** |
| **Memory**    | Medium (~88 kB)                    |  14.73 MB heap |  14.52 MB heap |  2.04 MB heap |  7.13x less |
| **Memory**    | Large (~870 kB)                    | 130.07 MB heap | 128.63 MB heap | 16.56 MB heap |  7.77x less |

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

# Verify tokenizer output matches v0.1.x and v0.2.1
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
- **JSDOM/htmlparser2/cheerio comparison**: Measures current `Parser`/`DomParser` against `jsdom`, `htmlparser2` and `cheerio` for parse and query (the third-party parsers have no comparable DOM generation API)
- **Comparison methodology**: The query numbers are the best of three averages with 1000 warmup runs, measured before the allocation heavy parse phase, so GC pauses and JIT tier-up do not distort the microsecond scale query windows
- **Selector cache test**: Measures uncached vs cached `querySelectorAll` throughput

Each benchmark includes warmup iterations to allow JIT compilation.
