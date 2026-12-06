# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/), and this project adheres to [Semantic Versioning](https://semver.org/).

## Unreleased

## [0.2.1] - 2026-12-06

### Fixed

- **Empty/pseudo selectors match nothing** — Selector strings that parse to no parts (e.g. `":"`, `"::deep"` with no recognized name) no longer match every node; they now return `null`/`[]`.
- **Root registry stale after subtree removal/replacement** — `removeChild()`, `remove()`, and `replaceChildren()` now deregister the removed element and all of its element descendants from the root flat registry. Previously only the direct child was removed, so `doc.querySelector()` and `doc.all` could still return detached descendants.
- **Build output free of coverage directives** — Removed remaining `istanbul ignore`/`@preserve` comments from source and covered their branches with tests, so `dist/` contains no `istanbul ignore` markers.

### Added

- **CLAUDE.md** — Claude Code agent instructions file (includes `AGENTS.md`).
- **Comparative benchmark suite** — `bench/` directory with `bench/fixtures/` (small/medium/large/deep/SVG HTML fixtures and a vendored `v0.1-latest` copy), plus `pnpm bench` scripts for parse, query, serialization, and memory runs.
- **JSDOM benchmark scripts** — `bench/compare-parse.bench.ts` compares `Parser`, `DomParser`, and `jsdom`; `bench/compare-selectors.bench.ts` benchmarks cached vs uncached selector queries; both moved from `demo/`.
- **README benchmark updater** — `bench/update-readme.ts` regenerates the jsdom parse/query benchmark blocks in `README.md` from a fresh benchmark run.
- **Tokenizer regression check** — `bench/tokenize-compare.cjs` verifies current tokenizer output is identical to `v0.1.x` across all fixtures and edge cases.
- **Benchmark docs consolidated** — Detailed v0.1.x → current version comparison tables moved to `bench/README.md`; the root README now links there for the full result set.
- **Demo page redesign** — `demo/index.html` now uses a modern dark/technical layout with live parse timing, keyboard-accessible controls, and prominent GitHub/npm/Releases links.

### Changed

- **Selectors: allocation-free matching** — Tag selectors compare pre-uppercased `nodeName` against a cached value, and class selectors use padded-string `includes` instead of `split(/\s+/)` per node.
- **Query methods: flat registry + tree traversal** — Root queries use a flat `ALL` registry maintained by root `register`/`deregister`; element queries traverse their subtree via `collectSubtree()`.
- **Tokenizer: index-based slicing** — Token/script text is accumulated via start-index slicing into `html` instead of per-character string concatenation and per-character `endsWith(token, ...)` scans. Malformed-quote handling, CDATA escaping, `<pre>` preservation, doctype stripping, and script/style 128KB limits are preserved.
- **Serialization: single-pass loops** — `textContent`, `innerHTML`, and `outerHTML` avoid `filter`, `map`, `some`, and `Array.from(attributes)` intermediate arrays; attribute strings are built with direct `Map` iteration.
- **createNode non-strict `this` guard** — `ownerDocument` only binds when `this` is the document root, preventing accidental global-object `.register` access when `createDocument()` is called with `this === null` in sloppy mode.
- **Logical-and expressions replaced with `if` statements** — Fixed `no-unused-expressions` lint warnings in `parser.ts`, `dom-parser.ts`, and `util.ts` by converting `&&` short-circuit statements to `if` blocks.

## [0.2.0] - 2026-09-16

### Fixed

- **DomParser: case-insensitive tag matching** — `<DIV></div>`, `<BR>`, `<META charset="utf-8">` now handled correctly. Tag names are lowercased once and compared consistently across self-closing detection, unsafe tag filtering, and tag stack matching.
- **DomParser: case-insensitive filterTags/filterAttrs** — `filterTags: ["script"]` now blocks `<SCRIPT>`; `filterAttrs: ["DISABLED"]` now filters `disabled`.
- **SelectorCacheMap: miss() counter** — `miss()` was incrementing `hits` instead of `misses`, producing incorrect cache statistics.
- **convertToNode: empty string crash** — `tokenize("")` returned `[]` causing `undefined` destructure. Replaced with simple `startsWith("<!--")` heuristic.

### Changed

- **Selectors: pre-parsed SelectorPart[][]** — Selector parsing (regex `match`, `slice`, `replace`) moved from per-node to once-per-selector in cache. Per-node matcher now uses pre-parsed parts with pre-lowercased tag names.
- **Query methods: tree traversal** — Removed O(n²) `stack.slice(1,-1).map(registerChild)` ancestor registration. `querySelector`, `querySelectorAll`, `getElementsByTagName`, `getElementsByClassName`, `getElementById`, and `all` now traverse subtrees via `collectSubtree()`. Removed `registerChild` from `ElementAPI` type.
- **Tokenizer: hasEquals flag** — `token.includes("=")` per-char (O(m) per char) replaced with a `hasEquals` boolean flag set on `=` char code.
- **getElementsByTagName: nodeName comparison** — Compares against `nodeName` (already uppercase) instead of `toLowerCase` both sides.
- **getElementsByClassName: includes check** — Uses `" "+classAttr+" "` includes instead of `split(/\s+/)`.
- **isRoot check removed** — `isRoot({nodeName} as RootNode)` temp object allocation replaced with `nodeName === "#document"`.
- **Array.alloc removed** — `["text","comment"].includes(tokenType)` replaced with `tokenType === "text" || tokenType === "comment"` (no array alloc per token).
- **escape() hoisted** — Map object hoisted outside function; dead `str.toString()` removed.

### Removed

- `registerChild` method from DOMNode/ElementAPI (no longer needed with tree traversal).
- Unused `TextToken` and `tokenize` imports from prototype.ts.

## [0.1.10] - 2026-03-26

### Changed

- Updated dependencies.
- Updated tsdown config.
- Removed npmignore.
- Removed badges workflow.
- Updated README.

## [0.1.9] - 2025-12-26

### Fixed

- Reverted to v0.1.7 base.

### Changed

- Updated publish workflow.

## [0.1.8] - 2025-09-26

### Fixed

- Attempt to fix issue #1.

### Changed

- Updated dependencies.
- Updated tooling config.

## [0.1.7] - 2025-06-25

### Added

- `before` and `after` methods for inserting sibling nodes.
- Modularized node creation and parent relationship registration.

### Changed

- Updated README.

## [0.1.6] - 2025-06-06

### Fixed

- README typos.

## [0.1.5] - 2025-05-28

### Fixed

- Test page.

## [0.1.4] - 2025-05-28

### Changed

- Improved `innerHTML` and `outerHTML` to filter out comments.
- Improved tsup build tool settings.
- Unified tokenizer handler for comments (regular and CDATA).
- Improved handling of `<pre>` tags to preserve formatting.
- Updated tests.

## [0.1.3] - 2025-05-25

### Fixed

- Framework-specific hydration comments (e.g.: `<!--[!-->`).

## [0.1.0] - 2025-05-25

### Added

- Robust parsing implementation with chunking strategy (64KB chunks).
- Tokenizer handles malformed HTML attributes (missing quotes strip all attributes).
- Tree-shaking friendly build with separate bundles.
- DOM creation API (`createElement`, `createElementNS`, `createComment`, `createTextNode`).
- Node API (`append`, `appendChild`, `before`, `after`, `removeChild`, `replaceChildren`, `remove`).
- Selector engine (`querySelector`, `querySelectorAll`, `getElementById`, `getElementsByClassName`, `getElementsByTagName`, `closest`, `matches`).
- Attribute API (`hasAttribute`, `getAttribute`, `setAttribute`, `removeAttribute`, namespaced variants).
- Content exports (`innerHTML`, `outerHTML`, `textContent`).
- `contains` method for ancestor relationship checking.
- `filterTags` and `filterAttrs` options for XSS sanitization.
- `onNodeCallback` for custom node processing.

[Unreleased]: https://github.com/thednp/domparser/compare/v0.2.1...HEAD
[0.2.1]: https://github.com/thednp/domparser/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/thednp/domparser/compare/v0.1.9...v0.2.0
[0.1.10]: https://github.com/thednp/domparser/compare/v0.1.9...v0.1.10
[0.1.9]: https://github.com/thednp/domparser/compare/v0.1.8...v0.1.9
[0.1.8]: https://github.com/thednp/domparser/compare/v0.1.7...v0.1.8
[0.1.7]: https://github.com/thednp/domparser/compare/v0.1.6...v0.1.7
[0.1.6]: https://github.com/thednp/domparser/compare/v0.1.5...v0.1.6
[0.1.5]: https://github.com/thednp/domparser/compare/v0.1.4...v0.1.5
[0.1.4]: https://github.com/thednp/domparser/compare/v0.1.3...v0.1.4
[0.1.3]: https://github.com/thednp/domparser/compare/v0.1.0...v0.1.3
[0.1.0]: https://github.com/thednp/domparser/releases/tag/v0.1.0
