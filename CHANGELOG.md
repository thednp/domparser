# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/), and this project adheres to [Semantic Versioning](https://semver.org/).

## [0.4.0] - 2026-12-31

### Added

- **The load module** — a new isomorphic, dependency-free fetch and extraction layer, exported as `@thednp/domparser/load` and re-exported from the main entry (~1.3kB gzipped over DomParser). `parsePage(html, { url })` turns an HTML string into a lazy, memoized `Page` view; `fetchPage(url, opts)` wraps it with a guarded transport: a timeout, a streamed response-size cap, an HTML content type guard, charset resolution (header, then `meta`, then UTF-8) and a `validateUrl` policy hook for SSRF defenses.
  - `Page` accessors, all computed on first access and cached: `title`, `description`, `meta`, `links` (hrefs resolved against the page URL), `headings`, `article` (a text-density heuristic that scores `ARTICLE`/`MAIN` above their ancestors and penalizes link-dense/chrome content), `spa` and `scripts`, plus `$`/`$$` query sugar. `extract(fields)` reads the same accessors explicitly.
  - `toText({ links: "markdown" })` renders block-aware text with anchors as `[label](href)`, images as `![alt](src)`, table rows on one line, lists with bullets or their own numbers, and headings in uppercase with one blank line before and after. Same-page `#anchor` links render as their bare label only. `toText()` without options renders plain text.
  - `spa` detects an empty client-rendered shell and reports the framework footprint with its hydration payload when present: Next.js (`__NEXT_DATA__`), Nuxt (`__NUXT_DATA__`), SvelteKit (both the legacy `script[data-sveltekit]` marker and the `__sveltekit_<hash>` global), Astro (`<astro-island>` or `/_astro/` assets), TanStack Start (`script[data-tsr-stream-part]`) and Solid SSR (`data-hk` attributes or the `window._$HY` hydration script). The raw scripts stay available through `scripts` as the escape hatch.
- **`/load` pack entry** — the load module ships through its own subpath export (`@thednp/domparser/load`) which imports `DomParser` from the same `dist/dom-parser.mjs` chunk the main entry uses, instead of bundling a second copy, and the main entry re-exports it for convenience.
- **Entities decoded by default in the load module** — `parsePage` decodes the character references on parse (opt out with `decodeEntities: false`), mirroring the text-first nature of the module.
- **`/load` in the demo** — the documentation demo page has a URL/Direct input tab selector; the URL tab fetches the page with `fetchPage` and shows the HTTP status, byte size, page title and detected SPA footprint in the status line, while the pasted markup path (Direct input) is unchanged. Same-source fetching only, sites without CORS headers (e.g. github.com) cannot be read by a browser and the demo says so.

### Changed

- **Table cells in `toText`** — the cells of a table row stay on one line separated by two spaces instead of breaking every cell onto its own line.
- **Headings in `toText`** — headings render uppercase with a blank line before and after, matching common LLM-friendly documentation dumps.
- **Lists in `toText`** — ordered lists keep their own numbers, an empty list item marker is dropped instead of producing a bare `-`/`1.` line.
- **`<hr>` in `toText`** renders as a `---` separator.
- **BREAKING `textContent` now matches the native DOM API** — the property concatenates the raw text of the descendant nodes with no separators or line breaks, the script and style elements contribute their text and the comment nodes are not part of the text content. The block level boundaries and the `<br>` elements no longer insert line breaks; the previous line-oriented output is what `innerText` is for. Code that relied on the line breaks of the old `textContent` (e.g. `<p>a</p>tail<span>b</span>` producing `"a\ntailb"`) must switch to `innerText` or `toText()`.

### Security

- **SSRF — redirects are re-validated** — `fetchPage` followed redirects transparently (`redirect: "follow"`), so a `validateUrl` policy that approved the entry URL (e.g. a host allowlist) could be bypassed by a `302` to an internal address. Redirects are now followed manually for up to 10 hops, and `validateUrl` runs before **every** request — the initial URL and each redirect target. Redirect targets that are not absolute http(s) URLs or that are unparsable throw `url-rejected` / `invalid-url`. Sensitive headers (`authorization`, `proxy-authorization`, `cookie`) are not forwarded across origins. Callers whose policy approved entry URLs and silently relied on unvalidated redirects must review their allowlist — the stricter behavior is the intended fix.
- The content-type check now accepts only `text/html` and `application/xhtml+xml`; other types (previously any `text/*`) throw `content-type`.

### Fixed

- **Small static pages are no longer reported as SPA shells** — the `spa.shell` heuristic threshold dropped from 250 to 50 visible characters, the static example page shipped with the docs demo (105 visible characters) no longer reports `shell: true`, while rendered shells with almost no text (e.g. bsky.app ≈ 19 characters) still do.
- **RCDATA elements** — the content of a `<title>` or a `<textarea>` element is raw text per the HTML specification: the tags inside are not parsed and the character references are decoded like any other text. Previously the markup inside those elements became real elements (e.g. a page whose embedded sample contains `<Command>` reported phantom `Command`/`some-element` components).
- **`innerText` keeps the trailing whitespace of a `<pre>` descendant** — the trailing whitespace of the last line is no longer trimmed when the line ends inside a `<pre>` (or `<textarea>`) element nested anywhere in the subtree (e.g. `<div><pre>  keep  </pre></div>` now yields `"  keep  "`). The same applies to a block separator that follows the `<pre>` element.

### Documentation

- New **Page extraction (`@thednp/domparser/load`)** section in the README (fetch/parse example, the `Page` accessor list, SPA detection notes), `llms.txt` lists the new source file and the subpath, and the architecture map in `AGENTS.md` includes the module. The demo page showcases the load module end to end.
- The README, `AGENTS.md` and `llms.txt` now describe `textContent` as a raw concatenation (native parity) and the `innerText` preformatted handling, and the features list no longer advertises `textContent` as block aware serialization.
- `SECURITY.md` and the README's **Security & Sanitization** section document the `@thednp/domparser/load` subpath: `fetchPage` makes the network request for you behind a guarded transport (30s timeout, 5MB streamed cap, `text/html`-only content-type check, per-hop redirect revalidation), never executes markup, and shows what the transport cannot defend against on its own (hostnames that resolve to internal ranges, DNS rebinding) — egress rules at the network layer are the real SSRF boundary, with `validateUrl` as the first-line check.

## [0.3.3] - 2026-12-30

### Changed

- **Faster queries** — `querySelector` and `querySelectorAll` resolve the cached matcher once per query instead of once per node, the steady state query cost drops by about a quarter (the 13 paragraph query of the benchmark document went from ~0.45µs to ~0.35µs). No API change, all selector results are identical.
- **Honest comparison benchmarks** — the query phase of the jsdom/htmlparser2/cheerio comparison now runs before the allocation heavy parse phase and takes the best of three averages with 1000 warmup runs, so GC pauses and JIT tier-up no longer distort the microsecond scale windows. `htmlparser2` and `cheerio` joined the comparison, its v0.1.x and v0.2.1 entries were dropped (the parse, query, serialize and memory benches still compare against `v0.1.9` and `v0.2.1`, loaded from npm instead of the removed vendored copies).
- **Bench dependencies moved** — the bench carries its own dependencies in `bench/package.json` (`jsdom`, `htmlparser2`, `css-select`, `cheerio` and the two comparison builds), they are removed from the root `package.json`.

### Fixed

- The tokenizer comparison and the versioned bench loaders load the current build from the ESM output again, they still pointed at the CJS build that the ESM only packaging removed.
- The deprecated `whatwg-encoding` no longer enters the development dependency tree, a workspace override pins `encoding-sniffer` to the 1.x line that uses `@exodus/bytes`.

### Documentation

- New **Security & Sanitization** section in the README with the threat model, per use case risk levels and resource limits, a `SECURITY.md` with the reporting policy and the security model summary in `llms.txt`.

## [0.3.2] - 2026-12-10

### Fixed

- **Self dependency removed** — The published `0.3.1` package carried a `link:` self dependency (`@thednp/domparser`) in its `dependencies`. It served no purpose and is removed now, the package is dependency-free again as it was before `0.3.1`.

## [0.3.1] - 2026-12-10

### Added

- **Opt-in entity decoding** — `decodeEntities: true` on `DomParser`, on the lightweight `Parser` and on `tokenize` decodes the character references of the text nodes and the attribute values: the named XML entities (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&apos;`) and the numeric references (decimal and hexadecimal), invalid code points become `�` the same way a browser replaces them. The content of `script` and `style` elements is raw text and is not decoded. The option is off by default, the references are passed through as they are, and named HTML entities outside the XML set (such as `&copy;`) are kept as they are. The `decodeEntities` helper is exported for consumers that generate code or text from parsed values.
- **Parser options** — The lightweight `Parser` accepts options now: `Parser({ decodeEntities: true })` and `Parser({ preserveWhitespace: true })`. The factory took no options before and always dropped the whitespace only text nodes, the option is forwarded to the tokenizer and to the attribute scanner. The `ParserOptions` type is exported.
- **Attribute helper decoding** — `getBaseAttributes(token, true)` and `getAttributes(token, { decodeEntities: true })` decode the character references of the attribute values.

### Changed

- Nothing by default — with `decodeEntities` off, the tokenizer output and both parser outputs are byte-identical to `0.3.0`.

## [0.3.0] - 2026-12-09

### Added

- **Lenient parsing mode** — `DomParser({ lenient: true })` repairs imbalanced markup instead of throwing: a closing tag that matches an ancestor implicitly closes the tags below it, a closing tag without an open tag is discarded, tags left open at the end of the input are closed implicitly and tags without a name are skipped.
- **Repair diagnostics** — The parse result carries a `repairs` array with one entry per repair (`implicit-close`, `discard-closer`, `unclosed-eof`, `invalid-tag`), the `onRepair` option receives every repair as it happens.
- **Repair warnings** — Every repair is reported with `console.warn`, the first 10 repairs are printed one by one and the remaining ones are summarized in a single line. Passing `onRepair` replaces the console output.
- **`innerText` accessor** — The rendered text of a node, the way a browser renders it: block level elements break the text flow, inline elements do not, whitespace runs collapse into a single space, `<br>` breaks the line, `<script>`/`<style>`/comments are not rendered and the whitespace of `<pre>` elements and their descendants is kept.
- **`preformatted` accessor** — `true` for the nodes of a `<pre>`/`<textarea>` element and for their descendants, it tells the consumers that the whitespace of a node is meaningful.
- **Whitespace preservation** — `DomParser({ preserveWhitespace: true })` and `tokenize(html, { preserveWhitespace: true })` keep the whitespace only text nodes and the original whitespace of the text nodes, the default behavior is unchanged.

### Changed

- **Serializer: block aware output** — `innerHTML` and `outerHTML` no longer fabricate indentation and line breaks around inline children, only block level children are placed on their own line. The markup of a document is reproduced as it was parsed.
- **`textContent`: block aware output** — A line break is only added at block level boundaries and at `<br>` elements, the text of inline elements is no longer split into multiple lines.
- **`textContent`: no comments** — The comment nodes are no longer part of the text content, the same way the native DOM API does it.
- **Tag matching: stack depths** — The open tags keep the depth of the node stack they were opened at, so a closing tag restores the tree to the exact state of its matching open tag, even when filtered or unsafe tags are involved.
- **Tokenizer: allocation-free hot path** — Removed per-tag array allocations and closures: `COM_START.find`/`specialTags.find` replaced with direct `startsWith` checks, `token.split(/\s/)` replaced by an index scan, and the `!doctype` check no longer lowercases the full token.
- **Tokenizer: direct source indexing** — The chunk loop reads characters from the source string directly instead of slicing every 64KB chunk, and exported helpers are no longer called per character.
- **Tokenizer: text run jump** — Text between tags is skipped with a single `indexOf("<")` instead of a character-by-character scan. Text runs are the bulk of a typical document, this removes most of the tokenizer iterations.
- **Tokenizer: inert character fast path** — Inside a tag only `"`, `'`, `<`, `=` and `>` can change the tokenizer state, every other character is now skipped by a single table lookup.
- **Tokenizer: per-tag dispatch by first character** — The `pre`, `script`, `style` and `!doctype` checks are guarded by the first character code of the token, and the tag name is only extracted for malformed quoted tags.
- **`getBaseAttributes`: index-based scanner** — Attribute names and values are scanned by index instead of running a regular expression over a whitespace-split string. Output is unchanged, including malformed quotes, unquoted values, and `/` separators.
- **`getBaseAttributes`: whitespace table** — Whitespace detection uses a 256 entry `Uint8Array` table plus explicit range checks for the exotic code points above `0xFF`.
- **`getTagCase` cache** — Tag name case variants (lower case, upper case, component flag) are cached in a bounded `Map`, removing three string allocations per tag.
- **`getTagName` helper** — `Parser` and `DomParser` extract tag names with an index scan instead of `value.split(/[\s/>]/)[0]`.
- **`getAttributes` iteration** — Uses `for...in` over the base attributes object instead of `Object.entries()`, and returns the base attributes directly when no unsafe attributes are configured.
- **`DomParser` shared node prototypes** — Element, root, and text/comment nodes now inherit methods and non-enumerable accessors from shared prototypes. Per-node closures and repeated `Object.defineProperties()` calls are replaced with a few symbol-backed state fields, removing the dominant allocation cost of `createElement`/`appendChild`.
- **`DomParser` registry state** — The document a node registers with is tracked separately from its public `ownerDocument`, so direct children of the root still register in `root.all` and `remove()`/`replaceChildren()` keep the flat registry in sync.
- **`DomParser` attribute map** — The attribute object is converted to the node `Map` with a single `Object.keys()` pass instead of `new Map(Object.entries(...))`, which allocated an array of pairs per element.
- **`DomParser` property definitions** — The four per-node accessors are defined with `Object.defineProperty` instead of `Object.defineProperties`, which is measurably cheaper per element.
- **Node shape note** — Own enumerable data properties (`nodeName`, `tagName`, `attributes`, `childNodes`, `children`, `id`, `className`, etc.) and JSON output are unchanged. Methods and lifecycle accessors are now inherited, so `Object.keys()` no longer lists method names.
- **Bundle size** — The minified and gzipped size of the entry points grew with the feature set and the tokenizer fixes: `Parser` ~1.5kB → ~2.1kB, `DomParser` ~4.1kB → ~6.1kB, `DOM` ~2.6kB → ~3.7kB. The growth is the spec accurate tokenizer (raw text elements, quoted attribute values, the whitespace and tag character tables), the index based attribute scanner that replaced the regular expression and the new DOM API features.

Performance on the benchmark fixtures vs `v0.1.9`: `Parser` ~2.6–3.9× faster, `DomParser` ~4.4–6.3× faster, queries ~8.9–15.8× faster, serialization ~1.5–2.1× faster, and retained heap ~7–8× lower. Against the previous stable release `v0.2.1` (see `bench/README.md` for the three-way tables): `Parser` ~2.2–3.0× faster, `DomParser` ~3.8–6.4× faster, queries ~2.2–7.9× faster and retained heap ~7–8× lower.

### Fixed

- **Raw text elements** — The content of a `<script>` or a `<style>` element is raw text, only the matching closing tag ends it. The quotes and the backticks inside the content have no meaning, an unbalanced one no longer swallows the rest of the document. A `</style>` inside a `<script>` no longer ends the script, the closing tag is matched case insensitively and the character that follows it is no longer dropped.
- **Raw text closing tags** — The name of the closing tag must end at a delimiter, `</scriptx>` does not close a `<script>` element. A raw text element that is never closed keeps the rest of the source as its content, the same way a browser does. The attributes of the closing tag are ignored, a `>` inside a quoted value of the closing tag does not end it.
- **Quoted attribute values** — A `>` inside a quoted attribute value no longer ends the tag, the attributes of the tag are kept. The value of an attribute is quoted only when the quote follows the equals sign, a quote inside an unquoted value is a part of that value. An unterminated quoted value drops the tag, the same way a browser does.
- **Tag names** — The name of a tag is compared case insensitively, `<SCRIPT>` is a script element and `<scripture>` is not. The whitespace of a `<PRE>` element is preserved, the same way the whitespace of a `<pre>` element is.
- **`before()`/`after()` child types** — Signatures now accept `string`/`number` children (`MaybeChildNodeList`), matching the runtime conversion to text/comment nodes. `append()`/`appendChild()` still require real nodes.
- **`isNode()` root arguments** — Accepts `RootNode`/`RootLike` values, which the guard already handled at runtime.
- **Test file type safety** — Catch variables are narrowed before reading `message`, and `null` guard probes use explicit casts.
- **Invalid tag names** — `<></>` and `< />` no longer throw a `TypeError` while reading `toUpperCase` of an empty tag name. `DomParser` reports `DomParserError: Invalid tag name.`, the lightweight `Parser` skips the token.
- **Empty text nodes** — An empty `<script></script>` or `<style></style>` block no longer creates an empty text node, in the `DomParser` and in the lightweight `Parser`, the same way a browser does not.
- **Closing tags with attributes** — The attributes of a closing tag are ignored, `</div class="y">` closes the `<div>` element, the same way a browser does it. The strict mode does not throw for it anymore.
- **Chunk boundaries** — The raw text closing tag of a `<script>` or a `<style>` element can end after the current chunk, the source that was consumed with it is no longer read again. The output of the tokenizer does not depend on the `chunkSize` option anymore.
- **Text runs without a tag** — A source that holds no more tags is scanned once, the tokenizer does not search the rest of the source for every chunk anymore.
- **Compound selectors** — `div.card`, `p.text` and `div#id` selectors never matched anything, the selector parser glued a compound selector into a single tag name. Every part of a compound selector is parsed separately now. The universal selector `*` matches every element and the attribute operators `*=`, `^=`, `$=`, `~=` and `|=` are supported.
- **Serializer escaping** — A quote inside an attribute value is serialized as `&quot;` and a `<` inside a text node as `&lt;`, so serialized markup cannot break out of an attribute or be re-parsed as a tag. The content of `script` and `style` elements stays raw text.
- **Deep documents** — The serializer (`innerHTML`, `outerHTML`, `textContent`, `innerText`) and the subtree collection of the registry walk the tree iteratively now. Documents nested tens of thousands of levels deep no longer overflow the call stack when they are serialized or queried.
- **Node accessors** — The node accessors (`tagName`, `attributes`, `id`, `className`, `innerHTML`, `outerHTML`, `textContent`, `innerText`) are not configurable anymore, they cannot be deleted from a node.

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

[Unreleased]: https://github.com/thednp/domparser/compare/0.4.0...HEAD
[0.4.0]: https://github.com/thednp/domparser/compare/0.3.3...0.4.0
[0.3.3]: https://github.com/thednp/domparser/compare/0.3.2...0.3.3
[0.3.2]: https://github.com/thednp/domparser/compare/0.3.1...0.3.2
[0.3.1]: https://github.com/thednp/domparser/compare/0.3.0...0.3.1
[0.3.0]: https://github.com/thednp/domparser/compare/v0.2.1...0.3.0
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
