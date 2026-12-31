## DomParser

[![Coverage Status](https://coveralls.io/repos/github/thednp/domparser/badge.svg)](https://coveralls.io/github/thednp/domparser)
[![NPM Version](https://img.shields.io/npm/v/@thednp/domparser.svg)](https://www.npmjs.com/package/@thednp/domparser)
[![ci](https://github.com/thednp/domparser/actions/workflows/ci.yml/badge.svg)](https://github.com/thednp/domparser/actions/workflows/ci.yml)

A TypeScript-based [HTML parser](https://developer.mozilla.org/en-US/docs/Web/API/DOMParser) available in two versions: a lightweight **Parser** focused on speed and memory efficiency (using 64kB chunks), and a feature-rich **DomParser** that provides a DOM-like API with additional capabilities like tag validation.

At just ~2.1kB gzipped, the core parser is perfect for both server and client-side applications especially where bundle size matters. The more comprehensive version is ideal for development environments where markup validation and DOM manipulation are needed. Both parsers rely on a versatile tokenizer which implements a chunking strategy to avoid memory overload and prevent a wide range of issues.

While not a direct replacement for the browser's native DOMParser, its modular architecture makes it versatile for various use cases. The library also includes a powerful DOM creation API that improves upon the native `Document` interface, offering a more intuitive and efficient way to build DOM trees programmatically.

Unlike alternatives such as [jsdom](https://github.com/jsdom/jsdom) or [cheerio](https://cheerio.js.org) that attempt to replicate the entire DOM specification, this library focuses on essential DOM features, resulting in significantly better performance and memory efficiency. In the [compare-parse.bench.ts](https://github.com/thednp/domparser/blob/master/bench/compare-parse.bench.ts) file we're comparing **Parser** and **DomParser** against **jsdom**, **htmlparser2** (queried with `css-select`) and **cheerio**, here are some results:

<!-- jsdom-benchmark:parse:start -->

### Parsing Benchmarks

```
HTML Parsing Performance (1000 runs average) (HTML 2132 characters)

Parser      █ 0.022ms
htmlparser2 █ 0.044ms
DomParser   █ 0.056ms
cheerio     █ 0.129ms
jsdom       ██████████████████████████████████████████████████ 4.32ms

0ms                      2.16ms                   4.32ms

Generated on 2026-12-31 15:59:27 UTC
```

<!-- jsdom-benchmark:parse:end -->

<!-- jsdom-benchmark:query:start -->

### Query Benchmarks

```
Query Performance (1000 runs average, per query call of 13 paragraphs)

DomParser   ████ 0.729µs
htmlparser2 █████████████████████████████ 5.28µs
cheerio     █████████████████████████████████████████████████ 8.85µs
jsdom       ██████████████████████████████████████████████████ 9.05µs

0µs                      4.53µs                   9.05µs

Generated on 2026-12-31 15:59:27 UTC
```

<!-- jsdom-benchmark:query:end -->

> ℹ️ **Note**: _these results come from NodeJS v26.14.0, your results may vary._

```bash
pnpm bench:compare    # compare Parser/DomParser against jsdom, htmlparser2 and cheerio
```

### Performance: 0.1.x → 0.3

Compared to the latest `v0.1.x` release, the `0.3` parser is faster on parse throughput, substantially faster on selector queries, faster at serialization, and slightly lighter on heap usage across medium/large fixtures.

Full benchmark tables, fixtures, methodology, and exact numbers live in [`bench/README.md`](./bench/README.md).

```bash
pnpm build
pnpm bench
```

### Features

- **Minimal Size with Maximum Flexibility** (~2.1kB core parser, ~6.1kB parser with DOM API, ~3.7kB DOM API)
- **Modern Tree-Shaking Friendly Architecture** (both versions packaged in separate bundles)
- **Isomorphic by Design** (Works in Node.js, Deno, Bun, browsers; No DOM dependencies)
- **High Performance** (Sub-millisecond parsing for typical HTML templates; very fast `match` based queries)
- **Lenient Mode** (repairs imbalanced markup instead of throwing, with repair diagnostics)
- **Block Aware Serialization** (no fabricated whitespace, `innerHTML` and `outerHTML`)
- **HTML Accurate Tokenizer** (raw text elements and quoted attribute values are handled the way a browser handles them)
- **TypeScript Support** (First-class TypeScript support with full types).
- **Tested with Vitest** (full 100% code coverage).

### Main Components

- **Parser** - the core parser which creates a basic DOM tree very fast and very memory efficient;
- **DomParser** - everything the basic **Parser** comes with, but also allows you to generate a DOM tree that can be manipulated and queried; it can even validate open and closing tags;
- **DOM** - a separate module that allows you to create a `Document` like object with similar API;
- **load** - the isomorphic fetch and extraction layer, `@thednp/domparser/load`, see [Page Extraction](#page-extraction).

## Which apps can use it

- plugins that transform SVG files/markup to components for UI frameworks like [React](https://github.com/thednp/vite-react-svg), [Solid](https://github.com/thednp/vite-solid-svg), [VanJS](https://github.com/thednp/vite-vanjs-svg);
- plugins that manage a website's metadata;
- plugins that implement unit testing in a virtual/isolated environment;
- apps that perform web research and/or web-scrapping;
- apps that support server side rendering (SSR);
- apps that require HTML markup validation;
- generally all apps that rely on a very fast runtime.

## Installation

```bash
npm install @thednp/domparser
```

```bash
pnpm add @thednp/domparser
```

```bash
bun add @thednp/domparser
```

```bash
vp add @thednp/domparser
```

## Parser Basic Usage

### Source markup

Let's take a sample HTML source for this example. We want to showcase all the capabilities and especially how the **Parser** handles special tags, comment and text nodes.

<details>
<summary>Click to expand</summary>

```html
<!doctype html>
<html>
  <head>
    <meta charset="UTF-8" />
    <title>Example</title>
  </head>
  <body>
    <h1>Hello World!</h1>
    <p class="example" aria-hidden="true">This is an example.</p>
    <custom-element />
    <!-- some comment -->
    <![CDATA[
          /*
            This content is treated as a #text node and
            could contain unescaped chars like < or &
          */
        ]]>
    Some text node.
    <Counter count="0" />
  </body>
</html>
```

> ℹ️ **Notes**
>
> - the `<!doctype html>` tag will not be included in the resulting DOM tree, but **DomParser** will add it to the `root.doctype` property;
> - the `charset` value of the `<meta>` tag will also be added to the `root.charset` property;
> - if attributes of a node aren't valid (missing opening or closing quotes), they are completely removed, this is to prevent crashes or invalid tree structure;
> - both comment and CDATA nodes are registered as `#comment` nodes.

</details>

### Initialize Parser

First let's import and initialize the **Parser** and designate the source to be parsed:

```ts
import { Parser } from "@thednp/domparser";

// initialize
const parser = Parser();

// source
const html = source.trim();
/* 
// or dynamically import it on your server side
const html = (await fs.readFile("/path-to/index.html", "utf-8")).trim();
*/
```

Next let's parse the source:

```ts
// parse the source
const { components, tags, root } = parser.parseFromString(html);
```

### Parse Results - tags and components

First let's talk about the `components`. All tags with a special pattern will be added to the components results:

```ts
// list all components
console.log(components);
/*
[
  // this looks like a CustomElement,
  // you can get it via customElements.get('custom-element')
  "custom-element",
  // this looks like a UI framework component
  // handle it accordingly
  "Counter"
]
*/
```

Next let's talk about the `tags`. Basically all valid elements found in the given HTML markup, in order of appearence:

```ts
// list all tags
console.log(tags);
// ['html',  'head', 'meta',  'title', 'body',  'h1', 'p']
```

### Parse Results - DOM tree

Lastly and most importantly, we can finally talk about the real result of the parser, the DOM tree:

```ts
// work with the root
console.log(root);

/*
{
  "nodeName": "#document",
  "children": []
}
*/
```

Below we have a near complete representation of the given HTML markup, keep in mind that the contents of the `children` property is not included to shorten the DOM tree.

> ℹ️ **IMPORTANT** - The light **Parser** will not distinguish nodes like `Element`, `SVGElement` from `TextNode` or `CommentNode` nodes, they are all included in the `children` property.

<details>
<summary>Click to expand</summary>

```ts
// the DOM tree output
/*
{
  "nodeName": "#document",
  "children": [
    {
      "tagName": "html",
      "nodeName": "HTML",
      "attributes": {},
      "children": [
        {
          "tagName": "head",
          "nodeName": "HEAD",
          "attributes": {},
          "children": [
            {
              "tagName": "meta",
              "nodeName": "META",
              "attributes": {
                "charset": "UTF-8"
              },
              "children": [],
            },
            {
              "tagName": "title",
              "nodeName": "TITLE",
              "attributes": {},
              "children": [
                {
                  "nodeName": "#text",
                  "nodeValue": "Example"
                }
              ]
            }
          ]
        },
        {
          "tagName": "body",
          "nodeName": "BODY",
          "attributes": {},
          "children": [
            {
              "tagName": "h1",
              "nodeName": "H1",
              "attributes": {},
              "children": [],
              "children": [
                {
                  "nodeName": "#text",
                  "nodeValue": "Hello World!"
                }
              ]
            },
            {
              "tagName": "p",
              "nodeName": "P",
              "attributes": {
                "class": "example",
                "aria-hidden": "true"
              },
              "children": [
                {
                  "nodeName": "#text",
                  "nodeValue": "This is an example."
                }
              ],
            },
            {
              "tagName": "custom-element",
              "nodeName": "CUSTOM-ELEMENT",
              "attributes": {},
              "children": []
            },
            {
              "nodeName": "#comment",
              "nodeValue": "<!-- some comment -->"
            },
            {
              "nodeName": "#comment",
              "nodeValue": "<![CDATA[...]]>"
            },
            {
              "nodeName": "#text",
              "nodeValue": "Some text node."
            },
            {
              "tagName": "Counter",
              "nodeName": "COUNTER",
              "attributes": {
                "count": "0"
              },
              "children": []
            }
          ]
        }
      ]
    }
  ]
}
*/
```

</details>

## DomParser Usage

The **DomParser** returns a similar result as the basic **Parser**, however it also allows you to manipulate the DOM tree or create one similar to how `Document` API works, if no starting HTML markup is provided, you only have a basic `Document` like you can manipulate.

> ℹ️ Unlike the lighter **Parser** this version _will_ distinguish nodes like `Element`, `SVGElement` from `TextNode` or `CommentNode` nodes, which means that the `children` property contains `Element` and `SVGElement` nodes while the `childNodes` property contains all types of nodes.

### Initialize DomParser

First let's import and initialize **DomParser** and get to build a DOM tree from scratch:

```ts
import { DomParser } from "@thednp/domparser";

// initialize
const doc = DomParser().parseFromString().root;
```

Now we can use `Document` like methods to create a DOM tree structure:

```ts
const html = doc.createElement(
  "html", // tagName
  { class: "html-class" }, // attributes
  doc.createElement("head"), // childNodes
  // ...other child nodes
);
```

### DomParser - Selector Engine

The API allows you to perform various queries: `getElementById` (exclusive to the root node), `getElementsByClassName` or `querySelector`. The selector engine uses cache to store common `match` based selectors and prevent re-processing of selectors and drastically increase performance.

```ts
// exclusive to the root node
console.log(doc.getElementById("my-id"));
```

Check below for more examples.

<details>
<summary>Click to expand</summary>

```ts
import { DomParser } from "@thednp/domparser/dom-parser";

const { root: doc } = DomParser().parseFromString();

// exclusive to the root node
console.log(doc.getElementById("my-id"));
// returns node with id="my-id" or null otherwise

console.log(doc.getElementsByTagName("*"));
// returns nodes with all tag names

console.log(doc.getElementsByTagName("head"));
// returns an array with only <head> node in this case

console.log(doc.getElementsByClassName("html-head"));
// returns an array with only <head> node in this case

console.log(doc.body.querySelectorAll("h1, p"));
// handles multiple selectors and returns all Heading1 and Paragraphs
// found in the children of the body

// parent-child relationship
console.log(doc.body.contains(svg));
// returns true

console.log(doc.head.contains(svg));
// returns false

console.log(svg.closest("#my-body"));
// returns the `body` object
```

> ℹ️ **Note** - tag, class, id, universal (`*`) and attribute selectors (`[attr]`, `[attr=value]`, `[attr*=value]`, `[attr^=value]`, `[attr$=value]`, `[attr~=value]`, `[attr|=value]`) are supported, including compounds such as `div.card`. Combinators (descendant, `>`, `+`, `~`) and pseudo selectors (`:nth-child`, etc.) are not supported and are ignored.

</details>

### DomParser - Create DOM from HTML

**DomParser** has its own logic for handling the parsed tokens, a logic that can be configured to remove potentially harmful tags and/or attributes. Here's a quick example:

```ts
import { DomParser } from "@thednp/domparser/dom-parser";

const doc = DomParser({ filterTags: ["script"] }).parseFromString(
  `<html><script src="some-url"></script></html>`,
).root;
```

Check below a more detailed example:

<details>
<summary>Click to expand</summary>

```ts
import { DomParser } from "@thednp/domparser/dom-parser";

const parserOptions = {
  // sets a callback to call on every new node
  onNodeCallback: (node, parent, root) => {
    // apply any validation, sanitization to your node
    // and return the SAME node reference
    doSomeFunctionWith(node, parent, root);
    return node;
  },

  // Common dangerous tags that could lead to XSS attacks
  filterTags: [
    "script",
    "style",
    "iframe",
    "object",
    "embed",
    "base",
    "form",
    "input",
    "button",
    "textarea",
    "select",
    "option",
  ],

  // Unsafe attributes that could lead to XSS attacks
  filterAttrs: [
    "onerror",
    "onload",
    "onunload",
    "onclick",
    "ondblclick",
    "onmousedown",
    "onmouseup",
    "onmouseover",
    "onmousemove",
    "onmouseout",
    "onkeydown",
    "onkeypress",
    "onkeyup",
    "onchange",
    "onsubmit",
    "onreset",
    "onselect",
    "onblur",
    "onfocus",
    "formaction",
    "href",
    "xlink:href",
    "action",
  ],
};

const { root: doc } = DomParser(parserOptions).parseFromString(
  "<!doctype html><html><body>This is a basic body</body></html>",
);
// > the doctype will be added to `doc` as a property;
// > all configured tags and attributes will be removed
// from the resulted parseResult.root object tree.
```

</details>

### DomParser - Lenient Mode

By default **DomParser** validates the markup and throws when an open tag is not closed by a matching closing tag. Real world markup is rarely well formed, so the `lenient` option turns the validation into a repair:

```ts
import { DomParser } from "@thednp/domparser/dom-parser";

const { root: doc, repairs } = DomParser({ lenient: true }).parseFromString(
  "<div><span>text</div>",
);

// the tree is complete, the span was closed by the div
console.log(doc.documentElement?.outerHTML);
// > "<div><span>text</span></div>"

// every repair is reported
console.log(repairs);
// > [{ type: "implicit-close", tag: "span" }]
```

The following repairs are applied:

| Repair           | Description                                                      |
| ---------------- | ---------------------------------------------------------------- |
| `implicit-close` | a closing tag matched an ancestor, the tags below it were closed |
| `discard-closer` | a closing tag had no matching open tag and was ignored           |
| `unclosed-eof`   | an open tag was never closed before the end of the input         |
| `invalid-tag`    | a tag without a name was ignored                                 |

Every repair is also reported with `console.warn`, the first 10 repairs are printed one by one and the remaining ones are summarized in a single line. Use the `onRepair` option to collect the repairs yourself, it replaces the console output:

```ts
const repairs: DomParserRepair[] = [];

DomParser({
  lenient: true,
  onRepair: (repair) => repairs.push(repair),
}).parseFromString("<div><span>text</div>");
```

> ℹ️ **Note** - programmer errors still throw in lenient mode, a non string markup or a non object configuration is not a markup problem.

### DomParser - Preserve Whitespace

The tokenizer drops the whitespace only text nodes and trims the text nodes, which keeps the tree compact. Pass `preserveWhitespace` to keep the markup as it was written:

```ts
const { root: doc } = DomParser({ preserveWhitespace: true }).parseFromString(
  "<div>\n  <span>text</span>\n</div>",
);

console.log(doc.documentElement?.innerHTML);
// > "\n  <span>text</span>\n"
```

The same option is available for the tokenizer: `tokenize(html, { preserveWhitespace: true })`.

### DomParser - Decode Entities

By default the character references are passed through as they are: a text node or an attribute value keeps its `&amp;` references. Pass `decodeEntities` to decode them instead — the named XML entities (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&apos;`) and the numeric references (decimal and hexadecimal), with invalid code points replaced by `�`:

```ts
const { root: doc } = DomParser({ decodeEntities: true }).parseFromString(
  `<p title="Tom &amp; Jerry">Fish &amp; Chips</p>`,
);

console.log(doc.querySelector("p")?.getAttribute("title"));
// > "Tom & Jerry"
console.log(doc.querySelector("p")?.textContent);
// > "Fish & Chips"
```

The content of `script` and `style` elements is raw text and is not decoded, the content of `title` and `textarea` elements is RCDATA and the references are decoded like any other text, and named HTML entities outside the XML set (such as `&copy;`) are kept as they are. The same option is available for the lightweight `Parser`, for the tokenizer (`tokenize(html, { decodeEntities: true })`, text tokens only) and as the exported `decodeEntities` helper.

### Some caveats

- Methods like `createElement`, `getElementById`, etc., are designed to be called on the root node instance (`doc.createElement(...)`) and rely on `this` being bound to the root node object. Destructuring (e.g., `const { createElement } = DomParser.parseFromString()`) will detach these methods from their intended `this` context and cause errors; a workaround would be `createElement.call(yourRootNode, ...arguments)` but that would be detrimental to the readability of the code.
- If you call `DomParser` with an invalid HTML parameter or invalid parser options, it will throw a specific error.
- The serializer escapes the quote of an attribute value and the `<` of a text node, so serialized markup cannot break out of an attribute or be re-parsed as a tag. The other characters are passed through as they are, because the parser does not decode entities by default (see the opt-in `decodeEntities` option). The parser is **not** an HTML sanitizer: `filterTags`/`filterAttrs` only remove the configured names, URL schemes such as `javascript:` are not filtered and untrusted values that you set through the API (`setAttribute`, text nodes) are your responsibility to encode before serving the serialized output.

Examples:

```ts
DomParser("invalid");
// > DomParserError: 1st parameter is not an object

DomParser.parserFromString({});
// > DomParserError: 1st parameter is not a string
```

### Page Extraction

`@thednp/domparser/load` is an isomorphic, dependency-free fetch and extraction layer built on the DomParser. It is the fastest way to get _readable_ content out of a web page — title, description, links, outline, article text and SPA hydration payloads — without shipping a headless browser. It is exported both from the main entry and from the `@thednp/domparser/load` subpath. ~1.3kB gzipped over DomParser.

```ts
import { fetchPage, parsePage } from "@thednp/domparser/load";

// fetch + parse in one call (guarded transport: timeout, size cap, charset, content type, per-hop redirect validation)
const page = await fetchPage("https://example.com/docs", { timeout: 15000 });
// the URL comes from untrusted input? see the SSRF note in the Security & Sanitization section below

page.title; // lazy, memoized
page.description; // <meta name="description"> or og:description
page.text; // block-aware text; page.toText({ links: "markdown" }) wraps anchors in [label](href)
page.links; // [{ href, text, rel }], hrefs resolved against the page URL
page.headings; // outline [{ level, text, id }]
page.article; // best-scoring text-dense block { title, text, wordCount } or null
page.meta; // flat meta map (name/property/itemprop) + canonical + lang
page.spa; // { shell, framework, data } — see below
page.scripts; // raw <script> sources/contents, the escape hatch
page.$("a"); // query sugar; page.$$("table") for every match
page.extract(["title", "article"]); // { title, article }
```

`parsePage(html, { url })` is the pure core (no network), `fetchPage` wraps it with a streamed download cap, charset resolution (header, then `meta`, then UTF-8) and a content type check.

**SPA support is detection, not execution.** The module never runs scripts. `page.spa.shell` is `true` for an empty client-rendered shell. When the served HTML carries a hydration payload, `page.spa.framework` names it and `page.spa.data` holds the parsed payload: Next.js (`__NEXT_DATA__`), Nuxt (`__NUXT_DATA__`), SvelteKit (both the legacy `script[data-sveltekit]` marker and the `__sveltekit_<hash>` global), Astro (`<astro-island>` or `/_astro/` assets), TanStack Start (`script[data-tsr-stream-part]`) and Solid SSR (`data-hk` attributes or the `window._$HY` hydration script). Everything else stays available through `page.scripts`.

The documentation site ships a live demo on its front page: paste markup in the **Direct input** tab, or fetch a page in the **URL** tab and see the extracted status line update.

### Security & Sanitization

**Threat model.** The core parser is inert: it never executes scripts, never touches the network or a live DOM, and contains no `eval`. A parsed tree is plain data, so parsing and querying untrusted markup is safe within the resource limits below. Risk starts where the tree is turned back into something executable or rendered — serialized markup served to a browser, values copied into generated code, or URLs followed by your application. The `@thednp/domparser/load` module never executes markup either, but `fetchPage` makes the network request for you — if the URL comes from untrusted input, treat it as an SSRF risk (see below).

**The parser is not a sanitizer.** Nothing is filtered by default. `filterTags`/`filterAttrs` remove only the names you configure (see the example in [DomParser - Create DOM from HTML](#domparser---create-dom-from-html) for a denylist of common XSS vectors), and a denylist is never complete protection on its own. For markup that came from untrusted sources and will be served or inserted into a page, sanitize with an allowlist at that layer (for example DOMPurify on the serving side, or an allowlist check in `onNodeCallback`). URL schemes are not filtered either: `javascript:` and `data:text/html` hrefs pass through unless you remove the attributes or validate the schemes yourself.

| Use                                | Risk        | Guidance                                                                                                                                                                                                                                                                  |
| ---------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Parse + query / extract text       | Low         | Safe on untrusted input.                                                                                                                                                                                                                                                  |
| Parse + re-serialize to serve HTML | Medium–High | Filter with `filterTags`/`filterAttrs` **and** sanitize with an allowlist before serving. The serializer escapes `"` in attribute values and `<` in text nodes, but passes `&` through (entities are not decoded by default), so it is not a substitute for sanitization. |
| Generate code from parsed values   | Medium      | Quote and escape every value you emit (for example `JSON.stringify`), decode entities with the opt-in `decodeEntities` option or the exported helper where decoded text is expected, and validate URL schemes.                                                            |

**SSRF.** `fetchPage` (`@thednp/domparser/load`) follows redirects manually for up to 10 hops. The `validateUrl` policy hook runs before **every** request — the initial URL and each redirect target — and rejects the URL (`url-rejected`) when it returns `false`; redirect targets that are not absolute http(s) URLs or that are unparsable are rejected the same way. Sensitive headers (`authorization`, `proxy-authorization`, `cookie`) are not forwarded across origins. If the URL derives from untrusted input, this is still not a complete defense on its own: the hook sees hostnames, not resolved addresses, so DNS rebinding (TOCTOU between validation and connect) and hostnames that resolve to internal ranges are out of its reach — enforce egress rules at the network layer (ideally a host allowlist you control) and treat `validateUrl` as a first-line check, not as the whole defense. The transport enforces a timeout (30s default), a streamed response-size cap (5MB default), a content-type check (`text/html` and `application/xhtml+xml` are accepted, other types throw `content-type`) and an optional URL policy hook — tunable via `timeout` and `maxBytes`. Fetched content is untrusted markup: it is parsed inertly, but the same sanitization rules apply when you re-serve it or hand extracted values to a renderer.

**Resource limits.** The tokenizer reads the source in 64KB chunks and caps raw text element content (`script`, `style`, `title`, `textarea`) at 128KB (`maxScriptSize`), the selector cache is bounded (100 entries) and lenient-mode warnings are capped (the first 10 repairs, then one summary line). There is no built-in limit on the total input size or the resulting node count — impose your own size limit on untrusted input before parsing.

See [SECURITY.md](https://github.com/thednp/domparser/blob/master/SECURITY.md) for how to report a vulnerability.

## API Reference

### Document API

When you create a new **DomParser** instance, you immediately get access to a [Document-like API](https://developer.mozilla.org/en-US/docs/Web/API/Document), but only the essentials. On that note, you are provided with methods to create and remove nodes, check if nodes are added to the DOM tree, or apply queries.

#### Document - Create Root Node

Currently there are 2 methods to create a `Document` like root node:

- by invoking `DomParser(options).parseFromString("with starting html markup")` or with no arguments at all;
- by invoking `createDocument()`.

Example with first method:

```ts
import { DomParser } from "@thednp/domparser/dom-parser";

// create a root node
const doc = DomParser.parseFromString().root;
```

Example with second method:

```ts
import { createDocument } from "@thednp/domparser/dom";

// create a root node
const doc = createDocument();
```

#### Document - Create Element / Node

The root node exposes all known `Document` like methods for creating new nodes, specifically `createElement`, `createElementNS`, `createComment` and `createTextNode` however the `<!doctype html>` node is not supported.

In most cases you'll be using something like this:

```ts
import { createDocument } from "@thednp/domparser/dom";

// create a root node
const doc = createDocument();

// create an Element like node
const html = doc.createElement("html");
```

Check the example below for a more detailed workflow.

<details>
<summary>Click to expand</summary>

```ts
import { createDocument } from "@thednp/domparser/dom";

// create a root document
const doc = createDocument();

// create `Element` like nodes
const html = doc.createElement(
  "html",
  // define an attributes object as second parameter
  // and/or define multiple child nodes as additional parameters
);
// => <html>

// create `SVGElement` like nodes or namespace
const svg = doc.createElementNS(
  "http://www.w3.org/2000/svg", // namespace
  "svg", // tagName
  {
    // attributes
    xmlns: "http://www.w3.org/2000/svg",
    viewBox: "0 0 24 24",
  },
  // define multiple child nodes as additional parameters
);
// => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
```

</details>

---

#### Document - Create Text and Comment Nodes

The API provides methods for creating text nodes and comment nodes, similar to the standard DOM:

- `createTextNode(text: string)` - creates a new text node with the given text content.
- `createComment(text: string)` - creates a new comment node with the given text content.

Examples:

<details>
<summary>Click to expand</summary>

```ts
import { createDocument } from "@thednp/domparser/dom";

// Create a root document
const doc = createDocument();

// Create a text node
const textNode = doc.createTextNode("This is some text.");

// Create a comment node
const commentNode = doc.createComment("This is a comment.");

// Create an element to hold the nodes
const paragraph = doc.createElement("p");

// Append the text and comment nodes to the element
paragraph.append(textNode, commentNode);

// Append the element to the document body
doc.body.append(paragraph);

// Access the child nodes, including the text and comment
console.log(paragraph.childNodes);
// Output:
/*
[
  { nodeName: '#text', nodeValue: 'This is some text.' },
  { nodeName: '#comment', nodeValue: '<!-- This is a comment. -->' }
]
*/
```

</details>

You can also create text and comment nodes by simply providing a string as a child for the `createElement` method, which will handle it by converting it to a text or comment node accordingly.

<details>
<summary>Click to expand</summary>

```ts
import { createDocument } from "@thednp/domparser/dom";

// Create a root document.
const doc = createDocument();

// Create a new paragraph element with text and comment nodes.
const paragraph = doc.createElement(
  "p",
  "This is text content.", // Automatically creates a text node.
  "<!-- This is a comment. -->", // Automatically creates a comment node
);

console.log(paragraph.childNodes);
// Output:
/*
[
  { nodeName: '#text', nodeValue: 'This is text content.' },
  { nodeName: '#comment', nodeValue: '<!-- This is a comment. -->' }
]
*/
```

</details>

---

#### Document - Append Child Nodes

The Document API provides 2 methods to append nodes to the root node: `append`, which allows adding multiple nodes and `appendChild` which only adds a single node.

<details>
<summary>Click to expand</summary>

```ts
import { createDocument } from "@thednp/domparser/dom";

// Create a root document.
const doc = createDocument();

// Create a element and append new nodes to it
const html = doc.createElement("html");
html.append(doc.createElement("head"), doc.createElement("body"));

// Append the new element to the root node
doc.appendChild(html);
```

</details>

---

#### One syntax DOM tree

As showcased in the above example, this API is a different from the native API to greatly improve your workflow. In that sense that you can create an entire DOM tree with a single call, with node attributes and children relationships, without having to define a variable for each node, append each node to another.

Also you might not need to use `DomParser` in this case because we don't need a starting HTML markup, you can just import and use `createDocument` and get to create the DOM tree:

<details>
<summary>Click to expand</summary>

```ts
import { createDocument } from "@thednp/domparser/dom";

// create a root document
const doc = createDocument();

// create the entire page if you like
doc.createElement(
  "html", // tagName
  { class: "html-class" }, // attributes
  doc.createElement(
    "head", // childNodes
    // the following syntax call will automatically create a `#text` node
    doc.createElement("title", "This is a title"),
    doc.createElement("meta", {
      name: "description",
      content: "Some description",
    }),
  ),
  doc.createElement(
    "body",
    // attributes can be optional
    doc.createElement("h1", "This is a heading"),
    doc.createElement("p", "This is a paragraph"),
  ),
);
```

</details>

---

#### Document - Ancestor Relationship

The API allows you to `append` nodes to the root node and later you can check if your nodes are present within the DOM tree via the `contains` method.

The `append` method is important for some reasons:

- we shouldn't be able to just splice or push into the stored objects, it needs to be consistent in keeping track of which node contains which;
- it's the only method available to add nodes to the DOM tree, which is a recommended practice to make sure selectors and other methods or properties work properly.

<details>
<summary>Click to expand</summary>

```ts
const doc = createDocument();

// create a target node
const childNode = document.createElement("div");

// check if root node contains a specific node
doc.contains(childNode);
// in this case returns `false` because it hasn't been appended
// to any existing node in the DOM tree

// if we append the node
doc.append(childNode);
doc.contains(childNode);
// this now returns `true`
```

</details>

---

#### Document - Children Relationship

The API exposes `Node` like `readonly` properties to access child nodes:

- `children` - all `Element` like nodes;
- `childNodes` - all nodes including `#text` and `#comment` nodes.

Along with these properties, the root node also provides accessors for `documentElement`, `head` and `body`, however the root node comes with an exclusive accessor for `all` which lists all existing `Element` like nodes in the DOM tree.

<details>
<summary>Click to expand</summary>

```ts
const doc = createDocument();

// create a target node
const childNode = document.createElement("html");

// now we append the node
doc.append(childNode);

// children accessor
console.log(doc.children);
// => [html]

// childNodes accessor
console.log(doc.childNodes);
// => [html]

// all accessor
console.log(doc.all);
// => [html]

// documentElement accessor
console.log(doc.documentElement);
// => html

// similarly we would have document.head and document.body
// if these nodes have been created and appended
```

</details>

---

#### Document - Remove / Replace Child Nodes

The Node like API also allows you to remove or replace one or more child nodes via `removeChild` and `replaceChildren` methods. Check examples below for more details.

<details>
<summary>Click to expand</summary>

```ts
import { createDocument } from "@thednp/domparser/dom";

// create a root document
const doc = createDocument();

// create a child node
const html = doc.createElement("html");

// append a child to the root node
doc.append(html);

// remove a child from the root node
doc.removeChild(html);

// remove all children of the root node
doc.replaceChildren();

// replace children of the root node
doc.replaceChildren(
  doc.createElement("html", doc.createElement("head"), doc.createElement("body")),
);

/* root only methods, internally used */
const html = doc.createElement("html");
```

> ℹ️ **Note** - `register` and `deregister` are internally used when you call `node.append` and `node.removeChild` respectively. Generally you don't need to use these methods unless you want to override the entire prototype.

</details>

---

#### Document - Selector Engine

The Document API exposes all known methods to query the DOM tree, namely `getElementById`, `querySelector`, `querySelectorAll` ,`getElementsByClassName` and `getElementsByTagName`. Unlike the real DOM, instead of `NodeList` or live collections `HTMLCollection`, the results here are `Array` where applicable.

It should support multiple selectors comma separated and attribute selectors, however direct selectors and pseudo-selectors are not implemented. Also it caches up to 100 most used matching functions to prevent over processing of the selectors to push performance further.
<details>
<summary>Click to expand</summary>

```ts
const doc = createDocument();

doc.append(
  doc.createElement("div", {
    id: "my-div",
    class: "target",
    "data-visible": "true",
  }),
);

// find node by ID attribute
doc.getElementById("my-div");
// => div#my-div.target

// find element by CSS selector
doc.querySelector(".target");
// => div#my-div.target

// find elements by attribute CSS selector
doc.querySelectorAll("[data-visible]");
// => [div#my-div.target]

// find elements by multiple selectors
doc.querySelectorAll("p, ul");
// => []

// find elements by class name
doc.getElementsByClassName("target");
// [div#my-div.target]

// find elements by tag name
doc.getElementsByTagName("div");
// => [div#my-div.target]

// find elements by ANY tag name
doc.getElementsByTagName("*");
// => [div#my-div.target]
```

</details>

### Node & Element API

A partial implementation of the [Element API](https://developer.mozilla.org/en-US/docs/Web/API/Element) and [Node API](https://developer.mozilla.org/en-US/docs/Web/API/Node) but only with the essentials. On that note events, animations, box model properties and other `Window` related API (e.g.: `getComputedStyle`, `customElements`, etc) are not available.

As a rule of thumb, most properties are `readonly` accessors (getters) for consistency and other reasons some might consider security related.

#### Node - Append Child Nodes

The Node API provides 4 methods to append nodes to other nodes:

- `append`, which allows adding multiple nodes;
- `appendChild` which only adds a single node;
- `before` which allows adding multiple nodes **before** the target node;
- `after` which allows adding multiple nodes **after** the target node;

<details>
<summary>Click to expand</summary>

```ts
import { createDocument } from "@thednp/domparser/dom";

// Create a root document.
const doc = createDocument();

// Create elements and append new nodes
const html = doc.createElement("html");
const body = doc.createElement("body");
const head = doc.createElement("head");

// Append a single node
html.append(head);
// Append one or more nodes after the target node
head.after(body);

// Append the new element to the root node
doc.appendChild(html);
```

</details>

---

#### Node - Ancestor Relationship

The `Node` API exposes `parentNode`, `ownerDocument` (getters) and `contains` (method):
<details>
<summary>Click to expand</summary>

```ts
const doc = createDocument();

const html = doc.createElement("html");
const head = doc.createElement("head");
const title = doc.createElement("title", "My App Title");

// append the html node to the root
doc.append(html);

// append the head node to the html node
html.append(head);
// after the above you can also call
// doc.documentElement.append(head)

// append the title node to the head node
head.append(title);

// check parentNode / parentElement
console.log(title.parentNode);
// OR
console.log(title.parentElement);
// => head

// check ownerDocument
console.log(title.ownerDocument);
// => doc

// check if title is appended
console.log(head.contains(title));
// => true

// check if title and head nodes are appended
console.log(html.contains(title));

// check if title, head and html nodes are appended
console.log(doc.contains(title));
// => true
```

</details>

---

#### Node - Children Relationship

The `Node` prototype will only expose `readonly` properties (getters) to access `children` and `childNodes` for any node instance present in the DOM tree. The rule of thumb is that if a node isn't appended to a parent, it should _not_ be present in the output of these accessors.

<details>
<summary>Click to expand</summary>

```ts
import { createDocument } from "@thednp/domparser/dom";

// create a root document
const doc = createDocument();

// create nodes
const html = doc.createElement("html");
const head = doc.createElement("head");
const body = doc.createElement("body");
const comment = doc.createComment("This is a comment");

// append nodes to DOM tree
doc.append(html);
html.append(head, body, comment);

// children
console.log(html.children);
// => [head, body]

// childNodes should also list other type of nodes
// such as #text or #comment nodes
console.log(html.childNodes);
// => [head, body, comment]
```

</details>

---

#### Element - Remove / Replace Child Nodes

For consistency the `Element` prototype doesn't have a way to directly add or remove child nodes into the DOM tree, you need to use the provided API.
<details>
<summary>Click to expand</summary>

```ts
import { createDocument } from "@thednp/domparser/dom";

// create a root document
const doc = createDocument();

// create nodes
const html = doc.createElement("html");
const body = doc.createElement("body");

// append a child to a parent node
html.append(body);

// remove a child from the parent node
html.removeChild(body);

// remove all children of a given node
html.replaceChildren();

// replace children of a given node
html.replaceChildren(
  doc.createElement(
    "body",
    doc.createElement("header"),
    doc.createElement("main"),
    doc.createElement("footer"),
  ),
);

// any node in the DOM tree
// can just remove itself
html.remove();
```

</details>

---

#### Element - Attributes

Nodes enhanced with DOM methods and properties don't allow direct access to manipulate the attributes of an `Element` like node, you must use the following API:

##### Non-namespace Attributes

<details>
<summary>Click to expand</summary>

```ts
import { createDocument } from "@thednp/domparser/dom";

// create a root document
const doc = createDocument();

// create a non-namespace node
const html = doc.createElement(
  "html",
  // alternatively you could add an attributes object here
);

// set attribute
html.setAttribute("id", "app-head");

// check attribute
html.hasAttribute("id");
// => true

// get attribute
html.getAttribute("id");

// common attribute
html.id;
html.className;
```

</details>

##### Namespace Attributes

<details>
<summary>Click to expand</summary>

```ts
import { createDocument } from "@thednp/domparser/dom";

// create a root document
const doc = createDocument();

// namespaced attributes
const svg = doc.createElementNS(
  "http://www.w3.org/2000/svg",
  "svg",
  // alternativelly add an attributes object here
);

// set attributes
svg.setAttributeNS("http://www.w3.org/2000/svg", "xmlns", "http://www.w3.org/2000/svg");
svg.setAttributeNS("http://www.w3.org/2000/svg", "viewBox", "0 0 24 24");

// check attribute
svg.hasAttributeNS("http://www.w3.org/2000/svg", "viewBox");
// => true

// get attribute
svg.getAttributeNS("http://www.w3.org/2000/svg", "xmlns");
// => "http://www.w3.org/2000/svg"
```

</details>

---

#### Element - Selector Engine

The Element API exposes all known methods to query the DOM tree except `getElementById` which is exclusive to the root node. Same caveats apply as for the Document API.

<details>
<summary>Click to expand</summary>

```ts
import { createDocument } from "@thednp/domparser/dom";

// create a root document
const doc = createDocument();

// create a DOM tree
doc.append(
  doc.createElement(
    "html",
    doc.createElement("head", doc.createElement("title", "Page title")),
    doc.createElement(
      "body",
      doc.createElement(
        "main",
        { class: "container" },
        doc.createElement("h1", "Page title"),
        doc.createElement("p", { class: "lead" }, "Lead paragraph"),
        doc.createElement("p", "Second paragraph"),
        doc.createElement("button", { "data-toggle": "popover" }, "Read more"),
      ),
    ),
  ),
);

const paragraphs = doc.body.getElementsByTagName("p");
// => [p, p]

const contentItems = doc.body.querySelectorAll("h1, p");
// => [h1, p, p]

const heading = doc.body.querySelector("h1");
// => h1

const main = heading.closest("main");
// => main

const allContents = main.getElementsByTagName("*");
// => [h1, p.lead, p, button[data-toggle]]

doc.head.contains(heading);
// => false

doc.contains(heading);
// => true

const lead = doc.documentElement.getElementsByClassName("lead");
// => [p.lead]

const button = main.children.find((child) => child.matches("[data-toggle]"));
// => button[data-toggle="popover"]
```

> ℹ️ **Note** - remember that the selector engine doesn't support CSS pseudo-selectors.

</details>

#### Node & Element - Content Exports

The API provides properties for accessing the content of elements:

- **`innerHTML`**
  **Getter:** - returns the HTML markup contained _within_ the element. This includes all child nodes (`Element` like nodes and text nodes), serialized to a formatted HTML string. The line breaks and the indentation are only added around the block level children, the inline children are serialized without any whitespace between them.
- **`outerHTML`**
  **Getter:** returns the complete HTML markup of the element, including the element itself and its contents.
- **`textContent`**
  **Getter:** returns the raw text content of the element and all its descendants, the same way the native DOM API does it: the text of the descendant nodes is concatenated, with no separators or line breaks, the script and style elements contribute their text and the comment nodes are not part of the text content.
  **Setter:** replaces the `nodeValue` of a `TextNode` and for a `DOMNode` it will remove all its childnodes and replaced them with a `TextNode` having the specified `string` value.
- **`innerText`**
  **Getter:** returns the rendered text of the element, the way a browser renders it: the whitespace runs collapse into a single space, the block level elements break the text flow, the `<br>` elements break the line, the `<script>`, `<style>` and comment nodes are not rendered and the whitespace of the `<pre>` elements and their descendants is kept, including the trailing whitespace of their last line.
- **`preformatted`**
  **Getter:** returns `true` for the nodes of a `<pre>` or `<textarea>` element and for their descendants, it tells the consumers that the whitespace of a node is meaningful.

Examples:
<details>
<summary>Click to expand</summary>

```ts
import { createDocument } from "@thednp/domparser/dom";

const doc = createDocument();
doc.append(doc.createElement("body"));

// Create some elements
const div = doc.createElement("div", { id: "myDiv" });
const p1 = doc.createElement("p", "Paragraph 1");
const p2 = doc.createElement("p", "Paragraph 2");
div.append(p1, p2);
doc.body.append(div);

// innerHTML
console.log(div.innerHTML);
// =>
`
<p>Paragraph 1</p>
<p>Paragraph 2</p>
`;

// outerHTML
console.log(div.outerHTML);
// =>
`
<div id="myDiv">
  <p>Paragraph 1</p>
  <p>Paragraph 2</p>
</div>
`;

// get() textContent
console.log(div.textContent);
// =>
`
Paragraph 1
Paragraph 2
`;

// get() innerText
console.log(div.innerText);
// =>
`
Paragraph 1
Paragraph 2
`;

// set() textContent
div.textContent = "A new Node";

console.log(div.textContent);

// =>
`
A new Node
`;
```

</details>

## Other tools

The library exports every of its tools you can use in your own library or app, attributes parser or tokenizer.

### createDocument

<details>
<summary>Click to expand</summary>

```ts
/**
 * Creates a new `Document` like root node.
 *
 * @returns a new root node
 */
const createDocument = () => RootNode;
```

Quick usage:

```ts
import { createDocument } from "@thednp/domparser/dom";

// create a root node
const doc = createDocument();

// use the available methods
const html = doc.createElement("html");
```

</details>

---

### tokenize

<details>
<summary>Click to expand</summary>

````ts
/**
 * Tokenizes an HTML string into an array of HTML tokens.
 * These tokens represent opening tags, closing tags, text contents, and comments.
 *
 * ```ts
 * type HTMLToken {
 *   type: "tag" | "comment" | "text";
 *   value: string;
 *   isSC: boolean; // short for (tag) isSelfClosing
 * }
 * ```
 * @param html The HTML string to tokenize.
 * @param options The tokenizer options.
 * @returns An array of `HTMLToken` objects.
 */
const tokenize = (html: string, options?: TokenizerOptions) => HTMLToken[];
````

The tokenizer accepts the following options:

| Option               | Default  | Description                                                     |
| -------------------- | -------- | --------------------------------------------------------------- |
| `maxScriptSize`      | `131072` | the maximum size in bytes of a script or style block            |
| `chunkSize`          | `65536`  | the size in bytes of the chunks the source is read in           |
| `preserveWhitespace` | `false`  | keep the whitespace only text nodes and the original whitespace |
| `decodeEntities`     | `false`  | decode the character references of the text tokens              |

The tokenizer follows the HTML specification for the raw text elements (`script`, `style`), the RCDATA elements (`title`, `textarea`) and for the quoted attribute values:

- the content of a `<script>` or a `<style>` element ends at its matching closing tag, the quotes and the backticks inside the content have no meaning;
- the content of a `<title>` or a `<textarea>` element (RCDATA) ends at its matching closing tag and the tags inside it are not parsed, the character references are decoded like any other text;
- the name of a tag is compared case insensitively;
- a `>` inside a quoted attribute value does not end the tag, the attributes of the tag are kept.

```ts
tokenize("<script>const html = '<b>';</script>");
// [
//   { tokenType: "tag", value: "script", isSC: false },
//   { tokenType: "text", value: "const html = '<b>';", isSC: false },
//   { tokenType: "tag", value: "/script", isSC: false },
// ]
```

Quick usage:

```ts
import { tokenize } from "@thednp/domparser";

// use the tokenizer methods
const html = tokenize("<html></html>");
/*
[
  { type: "tag", isSC: false, value: "html"},
  { type: "tag", isSC: false, value: "/html"}
]
*/
// isSC is short for isSelfClosing, e.g.: <path />
```

</details>

---

### getAttributes

<details>
<summary>Click to expand</summary>

```ts
/**
 * Get attributes from a string token and return an object.
 * In addition to the base tool, this also filters configured
 * unsafe attributes.
 * @param tagStr the string token
 * @param config an optional set of options for unsafe attributes
 * @returns the attributes object
 */
const getAttributes: (tagStr: string, config?: Partial<GetAttributesOptions>) => Record<string, string>;
```

Quick usage:

```ts
import { getAttributes } from "@thednp/domparser";

// define options
const options = {
  unsafeAttrs: new Set(["data-url"]),
};

// use the tokenizer methods
const attributes = getAttributes(
  // the target string
  `html id="html" class="html" data-url="https://example.com/api"`,
  // the options
  options,
);
// the results
/*
{
  id: "html",
  class: "html",
}
*/
```

</details>

**Other tools you might need to use**:

- `getBaseAttributes: (token: string) => Record<string, string>` - parse the attributes of a tag token without the unsafe attribute filtering;
- `isRoot: (node: unknown) => boolean` - check if an object is a `RootLike` or `RootNode`;
- `isNode: (node: unknown) => boolean` - check if an object is any kind of node: root, element, text node, etc.
- `isTag: (node: unknown) => boolean` - check if an object is an `Element` like node;
- `isPrimitive: (node: unknown) => boolean` - check if value is either `string` or `number`.

## Tree-shaking

This library exports its components as separate modules so you can save even more space and allow for a more flexible sourcing of the code. This is to make sure that even if your setup isn't perfectly configured to handle tree-shaking, you are still bundling only what's actually used.
<details>
<summary>Click to expand</summary>

```ts
// import Parser only
import { Parser } from "@thednp/domparser/parser";

// import DomParser only
import { DomParser } from "@thednp/domparser/dom-parser";

// import createDocument only
import { createDocument } from "@thednp/domparser/dom";
```

</details>

## TypeScript Support

`@thednp/domparser` is fully typed with TypeScript and type definitions are included in the package for a smooth development experience.

To provide a lightweight and performant DOM representation, the **Parser** creates "Node" like objects only with essential properties: `nodeName`, `tagName`, [`attributes`, `children`, `childNodes`] for `Element` like nodes and `nodeValue` for basic nodes like `#text`.

This is why it's important to distinguish from native browser DOM API, the types have been simplified to set the right expectations and avoid accessing unsuported properties or methods. These are the main nodes in the results of the parser:

- `RootLike` - is for the `Document` node;
- `NodeLike` - is an `Element` like node;
- `CommentLike` - is a `#comment` node;
- `TextLike` - is a `#text` node;
- `ChildLike` - is either `NodeLike`, `TextLike` or `CommentLike`.

Then we have **DomParser** which overrides some properties and enhance the node prototype with ancestor accessors, selector engine and attributes API. Here are the types for the enhanced nodes:

- `RootNode` - extends `RootLike`;
- `DOMNode` extends `NodeLike`;
- `CommentNode` extends `CommentLike`;
- `TextNode` extends `TextLike`;
- `ChildNode` is either `TextNode`, `CommentNode` or `DOMNode`.

## Error Handling

Both the **Parser** and the **DomParser** will attempt to parse even malformed HTML, however invalid tags or attributes might be ignored or handled in a specific way (depending on the `filterTags` and `filterAttrs` options).

For critical errors (tag open/closing mismatch), **DomParser** throws a specific Error. It does _not_ throw exceptions for typical parsing errors.

Example:

```ts
DomParser().parseFromString("<html><p><span></p></html>");
//=> "DomParserError: Mismatched closing tag: </p>. Expected closing tag for <span>."
```

The `lenient` option turns these errors into repairs, check the [lenient mode](#domparser---lenient-mode) section for the details.

## Technical Notes

- an audit of the parser reveals a number of _very strong advantages_: usage of character codes, minimal string operations, no nested loops or lookBacks and single pass processing;
- **DomParser** will throw a specific error when an unmatched open/closing tag is detected, the `lenient` option repairs the markup instead;
- the serializer is block aware, it never fabricates whitespace around the inline children, only the block level children are placed on their own line;
- both parser versions will handle self-closing tags and some cases of invalid markup such as `<path />` versus `<path></path>` (cases where both are valid) and `<meta name=".." />` vs `<meta name="..">` (only the second case is valid);
- parsing HTML markup can lead to heavy memory usage so the tokenizer used by both parsers implements a chunking strategy to avoid memory overload, a default chunk size of 64kB and 128kB maximum token size which, when exceeded, the entire token will be skipped, check the next section for details;
- the tokenizer follows the HTML specification for the quoted attribute values: a `>` inside a quoted value does not end the tag and the attributes are kept, a quote only opens a quoted value when it directly follows the `=` sign and a quote inside an unquoted value is a part of that value, an unterminated quoted value drops the incomplete tag, the same way a browser does (e.g.: `<html lang="en>` is dropped);
- both parser versions should be capable to handle HTML comments `<!-- comment -->` and `<!CDATA>` even if they have other valid tags inside, but considering that nested comments aren't supported in the current HTML5 draft; the comment's usual structure is `{ nodeName: "#comment", nodeValue: "<!-- comment -->" }`; the tokenizer can also handle framework specific hydration comments (e.g.: `<!--[!-->`);
- another note is that `<!doctype>` tag is always stripped, but **DomParser** will add it to the root node in its `doctype` property, which is similar to the native browser API;
- if the current DOM tree contains a `<meta charset="utf-8">` **DomParser** will use the `charset` value for the root property `charset`;
- similar to the native browser DOMParser, this script returns a document like tree structure where the root element is a "root" property of the output; what's different is that our script will also export a list of tags and a list of components;
- the script properly handles `CustomElement`s, UI Library components, and even camelCase tags like `clipPath` or attributes like `preserveAspectRatio`;
- if you encounter any issue, please report it [here](https://github.com/thednp/domparser/issues), thanks!

### Script and Style Content Handling

This parser uses an efficient chunking strategy to handle large HTML documents:

- Processes HTML in 64kB chunks to optimize memory usage
- Limits inline `<script>` and `<style>` content to 128kB
- Skips content beyond the limit while maintaining valid HTML structure
- Treats the content of a `<script>` or a `<style>` element as raw text and the content of a `<title>` or a `<textarea>` element (RCDATA) the same way, it ends at the matching closing tag only and the tags inside have no meaning
- Perfect for most web documents while preventing memory issues

For larger scripts and styles, consider using external files with `src` or `href` attributes.

## Backstory

I've created some tools to generate SVG components for [VanJS](https://github.com/thednp/vite-plugin-vanjs-svg) and other tools, and I noticed my "hello world" app bundle was 102kB and looking into the dependencies, I found that an entire parser and tooling was all bundled in my app client side code and I thought: that's not good. Then I immediately started to work on this thing.

The result: bundle size 10kB, render time significantly faster, basically microseconds.

## License

**DomParser** is [MIT Licensed](https://github.com/thednp/domparser/blob/master/LICENSE).
