# Benchmark Suite

Comparative benchmarks between **v0.1.9** (latest v0.1.x) and the current version.

## Latest Version Comparison Results

Current version vs `v0.1.9` — Node.js v26.14.0, higher is better:

| Benchmark     | Fixture (size)                     |         v0.1.9 |        Current |      Result |
| ------------- | ---------------------------------- | -------------: | -------------: | ----------: |
| **Parse**     | Small (~1.1 kB)                    |   10,214 ops/s |   13,016 ops/s | ▲ **1.27x** |
| **Parse**     | Medium (~88 kB)                    |      131 ops/s |      181 ops/s | ▲ **1.38x** |
| **Parse**     | Large (~870 kB)                    |     11.6 ops/s |     14.8 ops/s | ▲ **1.28x** |
| **Parse**     | Deep nesting (~4.5 kB, 100 levels) |    2,608 ops/s |    4,068 ops/s | ▲ **1.56x** |
| **Parse**     | SVG-heavy (~25 kB, 50 icons)       |      502 ops/s |      691 ops/s | ▲ **1.38x** |
| **Query**     | Medium (~88 kB, 15 selectors)      |    1,697 ops/s |    5,796 ops/s | ▲ **3.41x** |
| **Query**     | Large (~870 kB, 15 selectors)      |     78.7 ops/s |      147 ops/s | ▲ **1.86x** |
| **Query**     | SVG-heavy (~25 kB, 15 selectors)   |    9,740 ops/s |   37,381 ops/s | ▲ **3.84x** |
| **Serialize** | Small (~1.1 kB)                    |   35,229 ops/s |   58,027 ops/s | ▲ **1.65x** |
| **Serialize** | Medium (~88 kB)                    |    4,045 ops/s |    5,595 ops/s | ▲ **1.38x** |
| **Serialize** | Deep nesting (~4.5 kB)             |   98,168 ops/s |  158,730 ops/s | ▲ **1.62x** |
| **Serialize** | SVG-heavy (~25 kB)                 |   28,307 ops/s |   48,109 ops/s | ▲ **1.70x** |
| **Memory**    | Medium (~88 kB)                    |  14.74 MB heap |  14.52 MB heap |  1.02x less |
| **Memory**    | Large (~870 kB)                    | 130.29 MB heap | 128.56 MB heap |  1.01x less |

> **Parse** throughput counts one `parseFromString` call; **Query** throughput counts one `querySelector` + `querySelectorAll` pair; **Serialize** throughput counts one `innerHTML`/`outerHTML`/`textContent` access.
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
