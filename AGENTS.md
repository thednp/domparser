# AGENTS.md

This file contains information for AI agents working on this codebase.

## Project Overview

`@thednp/domparser` is a lightweight TypeScript HTML parser for isomorphic applications. It provides three main components:

- **Parser** — Fast, minimal DOM tree creation (~2.1kB gzipped)
- **DomParser** — Full DOM-like API with selectors, attributes, and manipulation (~6.1kB gzipped)
- **DOM** — `Document`-like creation API (~3.7kB gzipped)
- **load** — Isomorphic, dependency-free fetch and extraction layer, `@thednp/domparser/load` (~1.3kB over DomParser)

## Architecture

```
src/
  index.ts          — Main entry, re-exports all public API
  parts/
    util.ts         — Tokenizer, attribute parser, type guards, escape, constants
    types.d.ts      — All TypeScript type definitions
    parser.ts       — Lightweight Parser implementation
    dom-parser.ts   — DomParser with filtering and DOM API
    prototype.ts    — DOM node creation, tree manipulation, serialization
    selectors.ts    — CSS selector engine with LRU cache
    load.ts          — Isomorphic fetch + extraction layer (parsePage/fetchPage, lazy Page)
test/
  index.test.ts     — Main test suite (100% coverage)
  load.test.ts      — Load module tests
bench/
  compare-parse.bench.ts    — Parser/DomParser vs jsdom, htmlparser2 and cheerio comparison
  compare-selectors.bench.ts — selector cache benchmark
  update-readme.ts          — regenerates the jsdom/htmlparser2/cheerio blocks in README.md
  package.json              — bench-only dependencies (jsdom, htmlparser2, css-select, cheerio, the v0.1.9/v0.2.1 comparison builds)
  fixtures/*.html   — parse/query/serialize/memory fixtures
  *.bench.ts        — parse / query / serialize / memory benchmarks
  tokenize-compare.mjs — tokenizer output diff vs v0.1.9 and v0.2.1 (loaded from npm via bench/package.json)
```

## Build & Test Commands

```bash
pnpm test           # Run tests (vitest, node environment)
pnpm build          # Build the library with vp pack (IIFE + ESM)
pnpm dev            # Serve demo on port 3000
pnpm bench          # Run all benchmarks (parse, query, serialize, memory)
pnpm bench:compare-parse    # Compare Parser/DomParser against jsdom, htmlparser2 and cheerio
pnpm bench:compare-selectors # Compare cached vs uncached selector queries
pnpm bench:update-readme # Refresh the jsdom/htmlparser2/cheerio benchmark blocks in README.md
```

**Always run `pnpm test && vp check` before committing.** `vp check` runs the formatter, the linter and the type check.

## Code Conventions

- **No inline comments** — JSDoc on public APIs only. The IIFE bundle strips all comments, the ESM build keeps JSDoc and legal comments.
- **No classes** — Everything uses factory functions (`Parser()`, `DomParser()`, `createNode()`) with closures and `Object.defineProperties`.
- **Character codes** — Tokenizer uses `charCodeAt()` and numeric comparisons (e.g., `60` for `<`, `62` for `>`) instead of string comparisons.
- **Chunking** — Tokenizer processes HTML in 64KB chunks to prevent memory overload.
- **Immutable accessors** — DOM properties use `Object.defineProperties` with getters; no direct mutation.
- **Set-based filtering** — `selfClosingTags`, `unsafeTags`, `unsafeAttrs` use `Set` for O(1) lookup.

## Key Patterns

### Lazy Page flow

`fetchPage`/`parsePage` build a `RootNode` first, then a `Page` whose accessors are memoized through `Object.defineProperties` getters. All extractors (links, headings, article, spa) share the same tree; `toText` walks the raw text nodes.

### Node creation flow

```
createElement() → createNode() → setupChildNode() → appendChild()
```

### Selector matching flow

```
matchesSelector() → selectorCache.getMatchFunction() → matchParts(node, preParsedParts)
```

### Tokenizer flow

```
tokenize() → chunk loop → char-by-char state machine (index-sliced) → HTMLToken[]
```

### Root/DOM registry

Root nodes maintain a flat `ALL` array via `register`/`deregister` for fast root-level
queries (`querySelector`, `getElementsByTagName`, etc.). Element-level queries traverse
via `collectSubtree` because elements do not keep descendant registries.

### Tag matching flow

`DomParser` keeps two stacks: the tag stack (the names of the open tags) and the node
stack (the open elements). Every tag stack entry also stores the depth of the node stack
it was opened at (`tagDepths`), so a closing tag restores the tree to the exact state of
its matching open tag, even when filtered or unsafe tags were skipped. The `lenient`
option repairs the imbalances instead of throwing, every repair is reported through the
`repairs` array and the `onRepair` callback.

### Serialization flow

`innerHTML`/`outerHTML`/`innerText` are block aware: only the block level
children (`BLOCK_TAGS`) break the text flow and start their own line, the inline
children are serialized without any whitespace between them. `textContent`
matches the native DOM API: the text of the descendant nodes is concatenated,
with no separators, the script and style elements contribute their text and
the comment nodes are not part of the text content.

### Tokenizer states

The tokenizer keeps three states that decide how a character is read:

- **raw text** — the content of a `<script>` or a `<style>` element ends at its matching
  closing tag only, the quotes and the backticks inside the content have no meaning. The
  content of a `<title>` or a `<textarea>` element (RCDATA) works the same way, the tags
  inside are not parsed and the character references are decoded like any other text;
- **tag** — inside a tag only `"`, `'`, `<`, `=` and `>` can change the state, the rest is
  inert;
- **attribute value** — the value of an attribute is quoted only when the quote follows the
  equals sign, a `>` inside a quoted value does not end the tag.

## Testing

- Single test file: `test/index.test.ts`
- Framework: Vitest, node environment (run through `vp test`)
- Coverage: Istanbul, 100% statements/branches/functions/lines target
- All tests run against both `Parser` and `DomParser`
- Edge cases include malformed HTML, self-closing tags, CDATA, comments, script/style content limits, RCDATA elements

## Dependencies

**Zero runtime dependencies.** All devDependencies are for build/test tooling only.

Key devDependencies:

- `vite-plus` — Toolchain (VP): lint, format, test, pack
- `typescript` — Type checking
- `jsdom`, `htmlparser2`, `css-select`, `cheerio` — Used in the bench comparison (carried in `bench/package.json`)

## Common Pitfalls

1. **`this` binding** — `createElement`, `getElementById`, etc. must be called on the root node instance. Destructuring detaches `this`.
2. **Tag case** — `nodeName` is always uppercase; `tagName` preserves original case. Use `toLowerCase()` for comparisons.
3. **Self-closing tags** — Check both `isSC` flag AND `selfClosingTags` set. SVG `<path />` is valid but `<div />` is not.
4. **Raw text content** — Tokenized as raw text up to 128KB limit. Content beyond limit is silently skipped. The raw text ends at the matching closing tag, the quotes inside the content have no meaning. The name of the closing tag must end at a delimiter, `</scriptx>` does not close a script. The content of a `<title>` or a `<textarea>` element (RCDATA) works the same way, the tags inside are not parsed and the character references are decoded like any other text.
5. **Attribute quotes** — The value of an attribute is quoted only when the quote follows the equals sign. A `>` inside a quoted value does not end the tag, an unterminated quoted value drops the tag.
6. **Whitespace** — The tokenizer drops the whitespace only text nodes and trims the text nodes, use `preserveWhitespace` to keep them.
7. **Serializer** — The serializer never fabricates whitespace, the output of a document is not the source markup anymore, it is the tree. Attribute quotes and the `<` of text nodes are escaped on serialize (`&quot;`, `&lt;`), the content of `script`/`style` stays raw. The parser is not a sanitizer.

## Publish Check

Run this checklist before every release / publish:

1. **No `istanbul ignore` comments in `/dist` js files** — Grep `dist/**/*.js` and `dist/**/*.mjs` for `istanbul ignore` / `@preserve` markers. Build output must be clean of coverage directives.
2. **Docs sync** — `wiki/` folder (if any), `README.md`, `AGENTS.md`, and `llms.txt` are all up to date with the current implementation. Confirm examples, API signatures, and feature lists match source.
3. **package.json** — Version bumped (semver) and all dependencies / devDependencies are current. `prepublishOnly` runs `vp up --latest && vpr build && vp check --fix`.
4. **Tests pass with 100% coverage** — `pnpm test` exits clean and Istanbul reports 100% statements / branches / functions / lines.
5. **GitHub workflows** — `.github/workflows/ci.yml` and `.github/workflows/publish.yml` are functional. `playwright install` step must appear **only if** `playwright` is listed in `package.json` dependencies (not devDependencies). Currently neither workflow uses playwright — do not add it unless it becomes a declared dependency.
6. **No Deno tooling** — Remove all `deno fmt`, `deno lint`, `deno lint --fix` references from `package.json` scripts and CI workflows. Confirm no `deno` entries remain in devDependencies or workflow setup steps.
7. **Installation order in docs** — `README.md` and every `*.md` doc must list package managers in this exact order: **npm**, **pnpm**, **bun**, **vp (vite+)**. Do not reorder or omit any.

## Harness Information

- use `TMP` folder to create special harness needed for testing.
- never use `/tmp` at root, we might break the operating system functionality.
