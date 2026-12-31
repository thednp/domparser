import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { LoadError, fetchPage, parsePage } from "../src/parts/load.ts";

const htmlResponse = (html: string, init: ResponseInit = {}): Response =>
  new Response(new TextEncoder().encode(html), {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8" },
    ...init,
  });

const redirectResponse = (location: string, init: ResponseInit = {}): Response =>
  new Response(new TextEncoder().encode("redirect body"), {
    status: 302,
    headers: { location },
    ...init,
  });

const mockFetch = (impl: (...args: any[]) => Promise<Response>): ReturnType<typeof vi.fn> => {
  const fn = vi.fn(impl);
  vi.stubGlobal("fetch", fn);
  return fn;
};

const errorOf = async (promise: Promise<unknown>): Promise<Error> => {
  try {
    await promise;
  } catch (error) {
    return error as Error;
  }
  throw new Error("The promise did not reject.");
};

describe(`parsePage`, () => {
  test(`extracts title, description, meta, canonical and lang`, () => {
    const page = parsePage(
      `<!DOCTYPE html><html lang="de"><head><title>My Page</title>
      <meta name="description" content="First desc">
      <meta name="description" content="Second desc">
      <meta property="og:title" content="OG Title">
      <link rel="canonical" href="/canonical-page"></head>
      <body><p>hi</p></body></html>`,
      { url: "https://example.com/docs/" },
    );
    expect(page.title).toEqual("My Page");
    expect(page.description).toEqual("First desc");
    expect(page.meta["og:title"]).toEqual("OG Title");
    expect(page.meta["canonical"]).toEqual("https://example.com/canonical-page");
    expect(page.meta["lang"]).toEqual("de");
  });

  test(`meta falls back through itemprop and og description`, () => {
    const page = parsePage(
      `<html><head>
      <meta itemprop="author" content="Jane">
      <meta property="og:description" content="OG desc"></head>
      <body><p>hi</p></body></html>`,
    );
    expect(page.meta["author"]).toEqual("Jane");
    expect(page.description).toEqual("OG desc");
    expect(page.meta["canonical"]).toBeUndefined();
    expect(page.meta["lang"]).toBeUndefined();
  });

  test(`meta skips empty canonical hrefs`, () => {
    const page = parsePage(
      `<html><head><link rel="canonical" href=""></head><body><p>hi</p></body></html>`,
    );
    expect(page.meta["canonical"]).toBeUndefined();
    expect(page.description).toEqual("");
  });

  test(`collects links with resolved hrefs and collapsed text`, () => {
    const page = parsePage(
      `<body>
        <a href="page2.html" rel="nofollow">  Multi
        word  </a>
        <a href="/top">Top</a>
        <a href="https://other.com/x">Ext</a>
      </body>`,
      { url: "https://example.com/docs/" },
    );
    expect(page.links).toEqual([
      { href: "https://example.com/docs/page2.html", text: "Multi word", rel: "nofollow" },
      { href: "https://example.com/top", text: "Top", rel: "" },
      { href: "https://other.com/x", text: "Ext", rel: "" },
    ]);
  });

  test(`keeps raw hrefs without a base URL`, () => {
    const page = parsePage(`<body><a href="x.html">X</a></body>`);
    expect(page.links).toEqual([{ href: "x.html", text: "X", rel: "" }]);
  });

  test(`keeps unresolvable hrefs as they are`, () => {
    const page = parsePage(`<body><a href="http://[bad">Bad</a></body>`, {
      url: "https://example.com/",
    });
    expect(page.links[0]?.href).toEqual("http://[bad");
    const relative = parsePage(`<body><a href="//[bad">Bad</a></body>`, {
      url: "https://example.com/",
    });
    expect(relative.links[0]?.href).toEqual("//[bad");
  });

  test(`collects the heading outline`, () => {
    const page = parsePage(`<body><h1 id="top">One</h1><h2>Two</h2><h3> Three </h3></body>`);
    expect(page.headings).toEqual([
      { level: 1, text: "One", id: "top" },
      { level: 2, text: "Two", id: null },
      { level: 3, text: "Three", id: null },
    ]);
  });

  test(`headings are uppercased with blank lines around them`, () => {
    const page = parsePage(
      `<body><p>intro</p><h1>Getting Started</h1><p>body</p><h3>Deep Dive</h3><p>deep</p><h4>Minor Note</h4><p>note</p></body>`,
    );
    expect(page.text).toEqual(
      "intro\n\nGETTING STARTED\n\nbody\n\nDEEP DIVE\n\ndeep\n\nMINOR NOTE\n\nnote",
    );
  });

  test(`same page anchors render as the bare label`, () => {
    const page = parsePage(
      `<body><p><a href="#section">Section</a> and <a href="/docs/api">API</a> and <a href="?id=x#y">Query</a></p></body>`,
    );
    expect(page.toText({ links: "markdown" })).toEqual(
      "Section and [API](/docs/api) and [Query](?id=x#y)",
    );
  });

  test(`headings keep link hrefs but uppercase the label`, () => {
    const page = parsePage(`<body><h2>See <a href="/docs/api">the api docs</a> today</h2></body>`);
    expect(page.toText({ links: "markdown" })).toEqual("SEE [THE API DOCS](/docs/api) TODAY");
    expect(page.toText({})).toEqual("SEE THE API DOCS TODAY");
  });

  test(`text is block aware and skips script and style`, () => {
    const page = parsePage(
      `<body><script>var x = 1;</script><style>.a{color:red}</style>
      <h1>Head</h1><p>First   para with   spaces</p>
      <div>Second<b> bold</b></div>
      <ul><li>one</li><li>two</li></ul>
      <p>line<br>break</p>
      <pre>  keep   spacing  </pre></body>`,
    );
    expect(page.text).toContain("HEAD\n\nFirst para with spaces");
    expect(page.text).toContain("Second bold");
    expect(page.text).toContain("- one\n- two");
    expect(page.text).toContain("line\nbreak");
    expect(page.text).toContain("keep   spacing");
    expect(page.text).not.toContain("var x");
    expect(page.text).not.toContain("color");
  });

  test(`character references are decoded by default`, () => {
    const page = parsePage(`<body><p>Tom &amp; Jerry &#x27;s &#8216;all&#8217;</p></body>`);
    expect(page.text).toEqual("Tom & Jerry 's ‘all’");
    const raw = parsePage(`<body><p>Tom &amp; Jerry</p></body>`, { decodeEntities: false });
    expect(raw.text).toEqual("Tom &amp; Jerry");
  });

  test(`ordered lists ignore non-list children`, () => {
    const page = parsePage(`<body><ol><li>a</li><div>note</div><li>b</li></ol></body>`);
    expect(page.text).toEqual("1. a\nnote\n2. b");
  });

  test(`ordered lists keep their numbers`, () => {
    const page = parsePage(
      `<body><ol><li>a</li><li><p>b</p><ul><li>nested</li></ul></li><li>c</li></ol></body>`,
    );
    expect(page.text).toEqual("1. a\n2. b\n- nested\n3. c");
  });

  test(`hr renders a separator line`, () => {
    const page = parsePage(`<body><p>a</p><hr><p>b</p></body>`);
    expect(page.text).toEqual("a\n---\nb");
  });

  test(`table cells join their row`, () => {
    const page = parsePage(
      `<body><table><thead><tr><th>Name</th><th>Type</th></tr></thead>
      <tbody><tr><td>id</td><td>string</td></tr><tr><td>age</td><td>number</td></tr></tbody></table></body>`,
    );
    expect(page.text).toEqual("Name  Type\nid  string\nage  number");
  });

  test(`text exact small cases`, () => {
    expect(parsePage(`<p>a</p><p>b</p>`).text).toEqual("a\nb");
    expect(parsePage(`<p>a<br>b</p>`).text).toEqual("a\nb");
    expect(parsePage(`<ul><li>x</li></ul>`).text).toEqual("- x");
    expect(parsePage(`<pre>  a   b  </pre>`).text).toEqual("a   b");
    expect(parsePage(`<div></div><div></div><p>x</p>`).text).toEqual("x");
  });

  test(`toText renders markdown links and images`, () => {
    const page = parsePage(
      `<body><p>See <a href="/docs/guide">the guide</a> and <a href="https://ext.com">ext</a>.</p>
      <img src="/i.png" alt="Logo"><img src="/raw.png"></body>`,
      { url: "https://example.com/" },
    );
    const text = page.toText({ links: "markdown" });
    expect(text).toContain(
      "See [the guide](https://example.com/docs/guide) and [ext](https://ext.com).",
    );
    expect(text).toContain("![Logo](https://example.com/i.png)");
    expect(text).toContain("![](https://example.com/raw.png)");
  });

  test(`toText keeps anchors without href and empty anchors`, () => {
    const page = parsePage(
      `<body><p><a name="x">anchor</a><a href="">empty</a><a href=""></a><img alt="x"></p></body>`,
    );
    expect(page.toText({ links: "markdown" })).toEqual("anchorempty");
  });

  test(`toText renders empty labels and skips sourceless images`, () => {
    const page = parsePage(
      `<body><p><!-- a comment --><a href="/x"></a><img alt="alt only"></p></body>`,
      { url: "https://example.com/" },
    );
    expect(page.toText({ links: "markdown" })).toContain("https://example.com/x");
  });

  test(`article picks the dense low link container`, () => {
    const page = parsePage(
      `<body>
        <nav><a href="/">Home</a><a href="/p">Products</a><a href="/a">About</a>
        <a href="/c">Contact</a><a href="/b">Blog</a><a href="/s">Support</a></nav>
        <main class="content"><h1>The Article</h1>
        <p>${"Real content words. ".repeat(20)}</p></main>
        <footer>tiny footer</footer>
      </body>`,
    );
    const article = page.article;
    expect(article?.title).toEqual("The Article");
    expect(article?.text).toContain("Real content words.");
    expect(article?.text).not.toContain("Products");
    expect(article?.wordCount ?? 0).toBeGreaterThan(10);
  });

  test(`article ignores scripts, styles and comments in the metrics`, () => {
    const page = parsePage(
      `<body><!-- chrome --><style>.nav{}</style><script>var x;</script>
        <div class="post-body"><p>${"The real story goes here. ".repeat(25)}</p>
        <style>.b{}</style></div>
        <div class="widget-carousel"><p>${"Widget text padding. ".repeat(25)}</p></div>
      </body>`,
    );
    expect(page.article?.text).toContain("The real story goes here.");
  });

  test(`article boosts content classes over boilerplate classes`, () => {
    const page = parsePage(
      `<body>
        <div class="footer-nav-widget"><p>${"Boilerplate text here. ".repeat(30)}</p></div>
        <div class="article-body"><p>${"Meaningful article text. ".repeat(30)}</p></div>
      </body>`,
    );
    expect(page.article?.text).toContain("Meaningful article text.");
  });

  test(`article falls back to the page title and returns null without content`, () => {
    expect(
      parsePage(`<html><head><title>T</title></head><body><p>short</p></body></html>`).article,
    ).toBeNull();
    const page = parsePage(`<html><head><title>Page Title</title></head>
      <body><section><p>${"Enough content here. ".repeat(30)}</p></section></body></html>`);
    expect(page.article?.title).toEqual("Page Title");
  });

  test(`detects an empty SPA shell`, () => {
    const page = parsePage(
      `<html><head><title>App</title></head><body><div id="root"></div><script src="/app.js"></script></body></html>`,
    );
    expect(page.spa).toEqual({ shell: true, framework: null, data: null });
  });

  test(`a small static page is not a shell`, () => {
    const page = parsePage(
      `<html><head><title>Example</title></head><body><h1>Sample</h1><p>A short but real static page with some actual content.</p><script src="/a.js"></script></body></html>`,
    );
    expect(page.spa.shell).toBe(false);
  });

  test(`marks content pages as not a shell`, () => {
    const page = parsePage(
      `<body><p>${"Server rendered content. ".repeat(20)}</p><script src="/a.js"></script></body>`,
    );
    expect(page.spa.shell).toBe(false);
  });

  test(`extracts the Next.js, Nuxt and SvelteKit payloads`, () => {
    const next = parsePage(
      `<body><p>${"Some real content. ".repeat(20)}</p><script id="__NEXT_DATA__" type="application/json">{"page":"/x"}</script></body>`,
    );
    expect(next.spa).toEqual({ shell: false, framework: "next", data: { page: "/x" } });
    const nuxt = parsePage(
      `<body><p>${"Some real content. ".repeat(20)}</p><script id="__NUXT_DATA__" type="application/json">[{"a":1}]</script></body>`,
    );
    expect(nuxt.spa.framework).toEqual("nuxt");
    const svelte = parsePage(
      `<body><p>${"Some real content. ".repeat(20)}</p><script data-sveltekit="data" type="application/json">{"k":"v"}</script></body>`,
    );
    expect(svelte.spa.framework).toEqual("sveltekit");
    const sveltekit2 = parsePage(
      `<body><p>${"server rendered sveltekit page. ".repeat(15)}</p><script>__sveltekit_abc123 = { base: new URL("../..", location).pathname.slice(0, -1), version: "1" };</script></body>`,
    );
    expect(sveltekit2.spa.framework).toEqual("sveltekit");
    const astro = parsePage(
      `<body><p>${"hydrated astro page with a real island. ".repeat(20)}</p><astro-island renderer-url="/a.js" component-url="/A.js" component-export="default" props="{}"></astro-island><script>/a.js</script></body>`,
    );
    expect(astro.spa).toEqual({ shell: false, framework: "astro", data: null });
    const astroAsset = parsePage(
      `<body><p>static astro page with no islands</p><link rel="stylesheet" href="/_astro/tailwind.Q8y7fZ2K.css"></body>`,
    );
    expect(astroAsset.spa.framework).toEqual("astro");
    const tanstack = parsePage(
      `<body><div>${"server rendered tanstack start page. ".repeat(15)}</div><script data-tsr-stream-part="">$_TSR.router=($R=>$R[0]={manifest:$R[1]={}});</script></body>`,
    );
    expect(tanstack.spa).toEqual({ shell: false, framework: "tanstack", data: null });
    const solid = parsePage(`<body><main data-hk="1-0-0"><h1>solid ssr</h1></main></body>`);
    expect(solid.spa).toEqual({ shell: false, framework: "solid", data: null });
    const solidHydrate = parsePage(
      `<body><main><h1>solid hydration</h1><script>window._$HY={events:[]};</script></main></body>`,
    );
    expect(solidHydrate.spa.framework).toEqual("solid");
  });

  test(`reports payloads found and keeps the priority order`, () => {
    const invalid = parsePage(
      `<body><p>content</p><script id="__NEXT_DATA__" type="application/json">{broken}</script></body>`,
    );
    expect(invalid.spa.framework).toEqual("next");
    expect(invalid.spa.data).toBeNull();
    const ordered = parsePage(
      `<body><p>${"Some real content. ".repeat(20)}</p>
      <script id="__NUXT_DATA__" type="application/json">[1]</script>
      <script id="__NEXT_DATA__" type="application/json">{"p":1}</script></body>`,
    );
    expect(ordered.spa.framework).toEqual("next");
  });

  test(`exposes the scripts as an escape hatch`, () => {
    const page = parsePage(
      `<body><script src="/a.js"></script><script type="module">console.log(1)</script></body>`,
    );
    expect(page.scripts).toEqual([
      { src: "/a.js", type: null, content: null },
      { src: null, type: "module", content: "console.log(1)" },
    ]);
  });

  test(`toText without options matches the text accessor`, () => {
    const page = parsePage(`<body><p>same text</p></body>`);
    expect(page.toText()).toEqual(page.text);
  });

  test(`the sugar methods query the root`, () => {
    const page = parsePage(`<body><p class="a">one</p><p>two</p></body>`);
    expect(page.$("p")?.getAttribute("class")).toEqual("a");
    expect(page.$$("p")).toHaveLength(2);
    expect(page.$("nope")).toBeNull();
  });

  test(`accessors are memoized and extract selects fields`, () => {
    const page = parsePage(`<body><p>one</p><p>two</p></body>`);
    expect(page.links).toBe(page.links);
    const subset = page.extract(["title", "links"]);
    expect(Object.keys(subset)).toEqual(["title", "links"]);
    expect(subset.links).toBe(page.links);
    expect(page.extract(["text"]).text).toEqual(page.text);
  });

  test(`throws a LoadError for non string input`, () => {
    let thrown: unknown;
    try {
      parsePage(123 as unknown as string);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toMatchObject({ name: "LoadError", code: "invalid-html" });
    expect(LoadError("x", "msg")).toMatchObject({ name: "LoadError", code: "x" });
  });
});

describe(`fetchPage`, () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test(`fetches, parses and returns the page`, async () => {
    const fn = mockFetch(async () => htmlResponse(`<title>T</title><p>hello fetch</p>`));
    const page = await fetchPage("https://example.com/");
    expect(page.status).toEqual(200);
    expect(page.url).toEqual("https://example.com/");
    expect(page.redirected).toBe(false);
    expect(page.text).toContain("hello fetch");
    expect(fn).toHaveBeenCalledWith(
      "https://example.com/",
      expect.objectContaining({ redirect: "manual" }),
    );
  });

  test(`passes headers and validates the URL policy`, async () => {
    const fn = mockFetch(async () => htmlResponse(`<p>ok</p>`));
    const rejected = await errorOf(fetchPage("https://example.com/", { validateUrl: () => false }));
    expect(rejected).toMatchObject({ code: "url-rejected" });
    expect(fn).not.toHaveBeenCalled();
    await fetchPage("https://example.com/", {
      headers: { Authorization: "Bearer token" },
      validateUrl: () => true,
    });
    expect(fn).toHaveBeenCalledWith(
      "https://example.com/",
      expect.objectContaining({ headers: { Authorization: "Bearer token" } }),
    );
  });

  test(`throws for invalid urls`, async () => {
    const error = await errorOf(fetchPage("not-a-url"));
    expect(error).toMatchObject({ code: "invalid-url" });
  });

  test(`throws for http errors unless allowed`, async () => {
    mockFetch(async () => htmlResponse(`<p>nope</p>`, { status: 404 }));
    const error = await errorOf(fetchPage("https://example.com/missing"));
    expect(error).toMatchObject({ code: "http-status", status: 404 });
    const page = await fetchPage("https://example.com/missing", { allowHttpErrors: true });
    expect(page.status).toEqual(404);
  });

  test(`throws for non html content types`, async () => {
    mockFetch(
      async () =>
        new Response(new TextEncoder().encode("%PDF"), {
          status: 200,
          headers: { "content-type": "application/pdf" },
        }),
    );
    const error = await errorOf(fetchPage("https://example.com/file.pdf"));
    expect(error).toMatchObject({ code: "content-type", contentType: "application/pdf" });
    mockFetch(async () => htmlResponse(`<p>text</p>`));
    await expect(fetchPage("https://example.com/")).resolves.toBeTruthy();
  });

  test(`parses responses without a content type header`, async () => {
    mockFetch(
      async () => new Response(new TextEncoder().encode(`<p>headerless</p>`), { status: 200 }),
    );
    const page = await fetchPage("https://example.com/");
    expect(page.text).toContain("headerless");
  });

  test(`accepts the xhtml content type`, async () => {
    mockFetch(
      async () =>
        new Response(new TextEncoder().encode(`<p>x</p>`), {
          status: 200,
          headers: { "content-type": "application/xhtml+xml" },
        }),
    );
    await expect(fetchPage("https://example.com/")).resolves.toBeTruthy();
  });

  test(`decodes the header charset`, async () => {
    const bytes = new Uint8Array([0xe9]);
    mockFetch(
      async () =>
        new Response(bytes, {
          status: 200,
          headers: { "content-type": "text/html; charset=iso-8859-1" },
        }),
    );
    const page = await fetchPage("https://example.com/");
    expect(page.text).toEqual("é");
  });

  test(`sniffs the meta charset when the header has none`, async () => {
    const head = new TextEncoder().encode(`<meta charset="windows-1252">`);
    const body = new Uint8Array(head.length + 1);
    body.set(head);
    body[head.length] = 0x99;
    mockFetch(
      async () =>
        new Response(body, {
          status: 200,
          headers: { "content-type": "text/html" },
        }),
    );
    const page = await fetchPage("https://example.com/");
    expect(page.text).toContain("™");
  });

  test(`falls back to utf-8 for unsupported labels`, async () => {
    const html = `<meta charset="bogus-encoding"><p>plain ascii</p>`;
    mockFetch(
      async () =>
        new Response(new TextEncoder().encode(html), {
          status: 200,
          headers: { "content-type": "text/html; charset=also-bogus" },
        }),
    );
    const page = await fetchPage("https://example.com/");
    expect(page.text).toContain("plain ascii");
  });

  test(`enforces the byte cap on streamed responses`, async () => {
    mockFetch(async () => htmlResponse("x".repeat(100)));
    const error = await errorOf(fetchPage("https://example.com/", { maxBytes: 10 }));
    expect(error).toMatchObject({ code: "max-bytes", maxBytes: 10 });
  });

  test(`enforces the byte cap without a stream body`, async () => {
    mockFetch(
      async () =>
        ({
          ok: true,
          status: 200,
          url: "",
          redirected: false,
          headers: new Headers({ "content-type": "text/html" }),
          body: null,
          text: async () => "y".repeat(100),
        }) as unknown as Response,
    );
    const error = await errorOf(fetchPage("https://example.com/", { maxBytes: 10 }));
    expect(error).toMatchObject({ code: "max-bytes" });
    mockFetch(
      async () =>
        ({
          ok: true,
          status: 200,
          url: "",
          redirected: false,
          headers: new Headers({ "content-type": "text/html" }),
          body: null,
          text: async () => `<p>short</p>`,
        }) as unknown as Response,
    );
    await expect(fetchPage("https://example.com/")).resolves.toBeTruthy();
  });

  test(`follows redirects and reports the final url`, async () => {
    const fn = mockFetch(async (url: string) => {
      if (url === "https://example.com/old") {
        return redirectResponse("https://final.com/landing");
      }
      return htmlResponse(`<p>landed</p>`);
    });
    const page = await fetchPage("https://example.com/old");
    expect(page.url).toEqual("https://final.com/landing");
    expect(page.redirected).toBe(true);
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn).toHaveBeenNthCalledWith(
      2,
      "https://final.com/landing",
      expect.objectContaining({ redirect: "manual" }),
    );
  });

  test(`resolves relative redirects against the current url`, async () => {
    mockFetch(async (url: string) => {
      if (url === "https://example.com/start") {
        return redirectResponse("/next", { status: 301 });
      }
      return htmlResponse(`<p>next</p>`);
    });
    const page = await fetchPage("https://example.com/start");
    expect(page.url).toEqual("https://example.com/next");
    expect(page.redirected).toBe(true);
  });

  test(`validates every redirect hop against the URL policy`, async () => {
    const fn = mockFetch(async (url: string) => {
      if (url === "https://example.com/old") {
        return redirectResponse("https://evil.example.net/next");
      }
      return htmlResponse(`<p>should not happen</p>`);
    });
    const error = await errorOf(
      fetchPage("https://example.com/old", {
        validateUrl: (href: string) => !href.includes("evil.example.net"),
      }),
    );
    expect(error).toMatchObject({ code: "url-rejected" });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  test(`rejects redirects to non http(s) urls`, async () => {
    mockFetch(async () => redirectResponse("file:///etc/passwd"));
    const error = await errorOf(fetchPage("https://example.com/old"));
    expect(error).toMatchObject({ code: "url-rejected" });
  });

  test(`throws for invalid redirect targets`, async () => {
    mockFetch(async () => redirectResponse("https://"));
    const error = await errorOf(fetchPage("https://example.com/old"));
    expect(error).toMatchObject({ code: "invalid-url" });
  });

  test(`stops after the redirect limit`, async () => {
    mockFetch(async () => redirectResponse("https://example.com/loop"));
    const error = await errorOf(fetchPage("https://example.com/loop"));
    expect(error).toMatchObject({ code: "too-many-redirects" });
  });

  test(`keeps sensitive headers on same origin redirects`, async () => {
    const fn = mockFetch(async (url: string) => {
      if (url === "https://example.com/old") {
        return redirectResponse("/next");
      }
      return htmlResponse(`<p>next</p>`);
    });
    await fetchPage("https://example.com/old", {
      headers: { Authorization: "Bearer token" },
    });
    expect(fn).toHaveBeenNthCalledWith(
      2,
      "https://example.com/next",
      expect.objectContaining({ headers: { Authorization: "Bearer token" } }),
    );
  });

  test(`ignores body cancellation failures on redirects`, async () => {
    mockFetch(async (url: string) => {
      if (url === "https://example.com/old") {
        return {
          ok: true,
          status: 302,
          url: "https://example.com/old",
          redirected: false,
          headers: new Headers({ location: "/next" }),
          body: { cancel: () => Promise.reject(new Error("cancel failed")) },
          text: async () => "redirect body",
        } as unknown as Response;
      }
      return htmlResponse(`<p>next</p>`);
    });
    const page = await fetchPage("https://example.com/old");
    expect(page.url).toEqual("https://example.com/next");
  });

  test(`does not forward sensitive headers across origins`, async () => {
    const fn = mockFetch(async (url: string) => {
      if (url === "https://example.com/old") {
        return redirectResponse("https://other.example.com/landing");
      }
      return htmlResponse(`<p>landed</p>`);
    });
    await fetchPage("https://example.com/old", {
      headers: { Authorization: "Bearer token", "X-Custom": "keep" },
    });
    expect(fn).toHaveBeenNthCalledWith(
      1,
      "https://example.com/old",
      expect.objectContaining({
        headers: { Authorization: "Bearer token", "X-Custom": "keep" },
      }),
    );
    expect(fn).toHaveBeenNthCalledWith(
      2,
      "https://other.example.com/landing",
      expect.objectContaining({ headers: { "X-Custom": "keep" } }),
    );
  });

  test(`casts a text page to an error when the type is not html`, async () => {
    mockFetch(
      async () =>
        new Response(new TextEncoder().encode("just text"), {
          status: 200,
          headers: { "content-type": "text/plain" },
        }),
    );
    const error = await errorOf(fetchPage("https://example.com/file.txt"));
    expect(error).toMatchObject({ code: "content-type", contentType: "text/plain" });
  });

  test(`maps aborted requests to a timeout error`, async () => {
    mockFetch(
      (_url, init) =>
        new Promise((_, reject) => {
          (init as { signal: AbortSignal }).signal.addEventListener("abort", () => {
            reject(new Error("AbortError"));
          });
        }),
    );
    const error = await errorOf(fetchPage("https://example.com/", { timeout: 10 }));
    expect(error).toMatchObject({ code: "timeout", url: "https://example.com/" });
  });

  test(`maps network failures to a network error`, async () => {
    mockFetch(async () => {
      throw new TypeError("fetch failed");
    });
    const error = await errorOf(fetchPage("https://example.com/"));
    expect(error).toMatchObject({ code: "network" });
    expect((error as Error & { cause: Error }).cause).toBeInstanceOf(TypeError);
  });
});
