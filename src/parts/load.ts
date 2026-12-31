// load.ts
import { DomParser } from "@thednp/domparser/dom-parser";
import type { DOMNode, RootNode } from "./types.d.ts";

/**
 * A single hyperlink collected from the page, the `href` is resolved
 * against the page URL when one is known.
 */
export type PageLink = {
  href: string;
  text: string;
  rel: string;
};

/**
 * A heading of the document outline, the `id` is the anchor target
 * when the heading carries one.
 */
export type PageHeading = {
  level: number;
  text: string;
  id: string | null;
};

/**
 * The single page script, the `content` is the raw inline code or
 * `null` for external scripts.
 */
export type PageScript = {
  src: string | null;
  type: string | null;
  content: string | null;
};

/**
 * The single page application signals: the `shell` flag marks a
 * client rendered page whose content is not in the markup, the
 * `framework` and the `data` describe the well known embedded
 * payloads (Next.js, Nuxt, SvelteKit) and the framework footprints
 * (Astro, TanStack Start, Solid SSR) when one is present; the plain
 * framework footprints carry no JSON payload, `data` stays `null`.
 */
export type PageSpa = {
  shell: boolean;
  framework: string | null;
  data: unknown;
};

/**
 * The main content estimate of the page, picked by a text density
 * heuristic that prefers the densest low link container with a
 * content oriented class or id.
 */
export type PageArticle = {
  title: string;
  text: string;
  wordCount: number;
};

/**
 * Options of `toText`, the `links` mode renders anchors as markdown
 * `text (href)` pairs and images as their alternative text.
 */
export type ToTextOptions = {
  links?: "raw" | "markdown";
};

/**
 * Options of `parsePage`, the `url` is the base URL of the document
 * used to resolve relative links and the canonical URL. `decodeEntities`
 * decodes the character references on parse and it defaults to true,
 * the module exists to read text, pass false to keep the references,
 * which is the default outside of this module.
 */
export type ParsePageOptions = {
  url?: string;
  status?: number;
  redirected?: boolean;
  decodeEntities?: boolean;
};

/**
 * Options of `fetchPage`, the `validateUrl` hook returns `false` to
 * reject a URL before the request, a policy hook for SSRF defenses.
 */
export type FetchPageOptions = ParsePageOptions & {
  timeout?: number;
  maxBytes?: number;
  headers?: Record<string, string>;
  validateUrl?: (url: string) => boolean | void;
  allowHttpErrors?: boolean;
};

/**
 * The extractable fields of a page.
 */
export type PageField =
  | "title"
  | "description"
  | "text"
  | "links"
  | "meta"
  | "headings"
  | "article"
  | "spa"
  | "scripts";

/**
 * A parsed web page, every field is a lazy memoized accessor computed
 * on first access over the parsed tree, the `root` is the escape hatch
 * for custom queries.
 */
export type Page = {
  readonly url: string | null;
  readonly status?: number;
  readonly redirected?: boolean;
  readonly html: string;
  readonly root: RootNode;
  readonly title: string;
  readonly description: string;
  readonly text: string;
  readonly links: PageLink[];
  readonly meta: Record<string, string>;
  readonly headings: PageHeading[];
  readonly article: PageArticle | null;
  readonly spa: PageSpa;
  readonly scripts: PageScript[];
  readonly $: (selector: string) => DOMNode | null;
  readonly $$: (selector: string) => DOMNode[];
  toText(options?: ToTextOptions): string;
  extract(fields: PageField[]): { [K in PageField]?: Page[K] };
};

/**
 * The error thrown by `fetchPage`, the `code` is one of `invalid-url`,
 * `url-rejected`, `too-many-redirects`, `network`, `timeout`, `http-status`,
 * `content-type` or `max-bytes`.
 * @param code the error code
 * @param message the error message
 * @param props additional context properties
 * @returns an `Error` named `LoadError`
 */
export const LoadError = (code: string, message: string, props?: Record<string, unknown>): Error =>
  Object.assign(new Error(message), { name: "LoadError", code }, props);

const TEXT_SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "IFRAME", "SVG"]);

const TEXT_BLOCK = new Set([
  "ADDRESS",
  "ARTICLE",
  "ASIDE",
  "BLOCKQUOTE",
  "BODY",
  "CAPTION",
  "DD",
  "DETAILS",
  "DIALOG",
  "DIR",
  "DIV",
  "DL",
  "DT",
  "FIELDSET",
  "FIGCAPTION",
  "FIGURE",
  "FOOTER",
  "FORM",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "HEADER",
  "HGROUP",
  "HR",
  "HTML",
  "LEGEND",
  "LI",
  "MAIN",
  "MENU",
  "NAV",
  "OL",
  "OPTION",
  "P",
  "PRE",
  "SECTION",
  "SUMMARY",
  "TABLE",
  "TBODY",
  "TFOOT",
  "THEAD",
  "TR",
  "UL",
]);

const ARTICLE_SKIP = new Set([
  "NAV",
  "HEADER",
  "FOOTER",
  "ASIDE",
  "FORM",
  "BUTTON",
  "SELECT",
  "OPTION",
]);

const ARTICLE_POSITIVE = /article|content|main|post|entry|body|story|text|blog/i;
const ARTICLE_NEGATIVE =
  /nav|menu|sidebar|footer|header|comment|promo|related|social|shar|breadcrumb|widget|banner|ads?-|carousel|subscribe/i;

const ARTICLE_MIN_CHARS = 200;
// calibrated against live pages: rendered shells carry under ~20 visible characters
// (bsky.app ≈ 19), the static example page in the docs carries 105
const SHELL_MIN_CHARS = 50;
const SNIFF_BYTES = 2048;
const DEFAULT_TIMEOUT = 30000;
const DEFAULT_MAX_BYTES = 5242880;

const isHeading = (tag: string): boolean => {
  const code = tag.charCodeAt(1);
  return tag.length === 2 && tag.charCodeAt(0) === 72 && code >= 49 && code <= 54;
};
const SPA_PAYLOADS: Array<{ name: string; selector: string; json?: boolean; includes?: string }> = [
  { name: "next", selector: "#__NEXT_DATA__", json: true },
  { name: "nuxt", selector: "#__NUXT_DATA__", json: true },
  { name: "sveltekit", selector: "script[data-sveltekit]", json: true },
  { name: "sveltekit", selector: "script", includes: "__sveltekit_" },
  { name: "astro", selector: "astro-island" },
  { name: "astro", selector: 'link[href^="/_astro/"]' },
  { name: "tanstack", selector: "script[data-tsr-stream-part]" },
  { name: "solid", selector: "[data-hk]" },
  { name: "solid", selector: "script", includes: "_$HY" },
];

const collapse = (value: string): string => value.replace(/\s+/g, " ");

const resolveHref = (href: string, base: string | null): string => {
  if (!base || /^[a-z][a-z0-9+.-]*:/i.test(href)) return href;
  try {
    return new URL(href, base).href;
  } catch {
    return href;
  }
};

const toText = (node: DOMNode | RootNode, options: ToTextOptions, base: string | null): string => {
  const markdown = options.links === "markdown";
  let out = "";
  const append = (value: string): void => {
    if (!value) return;
    if (value.startsWith(" ")) out = out.replace(/ +$/, "");
    if (!out || out.endsWith(" ") || out.endsWith("\n")) value = value.replace(/^ +/, "");
    out += value;
  };
  const breakLine = (): void => {
    if (!out || out.endsWith("\n")) return;
    if (/(^|\n)(-|\d+\.)\s*$/.test(out)) return;
    out = `${out.replace(/ +$/, "")}\n`;
  };
  const blankLines = (count: number): void => {
    if (!out.trim()) return;
    out = out.replace(/ +$/, "");
    let breaks = 0;
    for (let i = out.length - 1; i >= 0 && out[i] === "\n"; i--, breaks++);
    while (breaks < count + 1) {
      out += "\n";
      breaks++;
    }
  };
  const linkText = (link: DOMNode, upper?: boolean): string => {
    const href = link.getAttribute("href") as string;
    const label = collapse(link.textContent).trim();
    const target = resolveHref(href, base);
    const shown = upper ? label.toUpperCase() : label;
    if (!target) return shown;
    if (target.startsWith("#")) return shown;
    return shown ? `[${shown}](${target})` : `<${target}>`;
  };
  const stack: Array<{
    node: DOMNode | RootNode;
    pre: boolean;
    li?: number;
    upper?: boolean;
    exit?: boolean;
  }> = [{ node, pre: false }];
  while (stack.length) {
    const {
      node: current,
      pre,
      li,
      upper,
      exit,
    } = stack.pop() as {
      node: DOMNode | RootNode;
      pre: boolean;
      li?: number;
      upper?: boolean;
      exit?: boolean;
    };
    if (exit) {
      blankLines(1);
      continue;
    }
    const name = current.nodeName;
    if (name === "#text") {
      const value = current.nodeValue as string;
      append(pre ? value : upper ? collapse(value).toUpperCase() : collapse(value));
      continue;
    }
    if (name === "#comment") continue;
    const tag = name;
    if (TEXT_SKIP.has(tag)) continue;
    if (markdown && tag === "IMG") {
      const alt = current.getAttribute("alt") ?? "";
      const src = resolveHref(current.getAttribute("src") ?? "", base);
      if (src) append(`![${alt}](${src})`);
      continue;
    }
    if (markdown && tag === "A" && current.hasAttribute("href")) {
      append(linkText(current as DOMNode, upper));
      continue;
    }
    if (tag === "BR") {
      breakLine();
      continue;
    }
    if (tag === "LI") out = out.replace(/(^|\n)(-|\d+\.)\s*$/, "$1");
    if (TEXT_BLOCK.has(tag)) breakLine();
    if (isHeading(tag)) {
      blankLines(1);
      stack.push({ node: current, pre: false, exit: true });
    }
    if (tag === "HR") append("---");
    if (tag === "LI") append(li ? `${li}. ` : "- ");
    if (tag === "TD" || tag === "TH") append("  ");
    const childPre = pre || tag === "PRE";
    const childUpper = (upper ?? false) || isHeading(tag);
    const kids = current.childNodes;
    let fromEnd =
      tag === "OL"
        ? kids.reduce<number>((acc, kid) => (kid.nodeName === "LI" ? acc + 1 : acc), 0)
        : 0;
    for (let i = kids.length - 1; i >= 0; i--) {
      const kid = kids[i] as DOMNode;
      stack.push({
        node: kid,
        pre: childPre,
        upper: childUpper,
        li: tag === "OL" && kid.nodeName === "LI" ? fromEnd-- : undefined,
      });
    }
  }
  return out.replace(/\n{3,}/g, "\n\n").trim();
};

const collectMetrics = (
  root: RootNode,
): { metrics: Map<DOMNode | RootNode, { len: number; link: number }>; best: DOMNode | null } => {
  const metrics = new Map<DOMNode | RootNode, { len: number; link: number }>();
  const stack: Array<{ node: DOMNode | RootNode; visited: boolean }> = [
    { node: root, visited: false },
  ];
  let best: DOMNode | null = null;
  let bestScore = 0;
  while (stack.length) {
    const top = stack[stack.length - 1] as { node: DOMNode | RootNode; visited: boolean };
    if (!top.visited) {
      top.visited = true;
      const kids = top.node.childNodes as DOMNode[] | undefined;
      if (kids) {
        for (let i = kids.length - 1; i >= 0; i--) {
          stack.push({ node: kids[i] as DOMNode, visited: false });
        }
      }
      continue;
    }
    stack.pop();
    const node = top.node;
    let len = 0;
    let link = 0;
    const name = node.nodeName;
    if (name === "#text") {
      len = (node.nodeValue as string).length;
    } else if (name !== "#comment") {
      const tag = name;
      if (!TEXT_SKIP.has(tag)) {
        for (const child of node.childNodes) {
          const childMetrics = metrics.get(child as DOMNode) as {
            len: number;
            link: number;
          };
          len += childMetrics.len;
          link += childMetrics.link;
        }
        if (tag === "A") link = len;
      }
      if (tag.charCodeAt(0) !== 35 && !ARTICLE_SKIP.has(tag) && len >= ARTICLE_MIN_CHARS) {
        const hint = `${node.getAttribute("class") ?? ""} ${node.id}`;
        let boost = 0;
        if (ARTICLE_NEGATIVE.test(hint)) boost -= 0.6;
        if (ARTICLE_POSITIVE.test(hint) || tag === "ARTICLE" || tag === "MAIN") boost += 0.4;
        const score = len * (1 - link / len) * (1 + boost);
        if (score > bestScore) {
          bestScore = score;
          best = node as DOMNode;
        }
      }
    }
    metrics.set(node, { len, link });
  }
  return { metrics, best };
};

const parsePayload = (node: DOMNode): unknown => {
  try {
    return JSON.parse(node.textContent);
  } catch {
    return null;
  }
};

const createPage = (
  root: RootNode,
  html: string,
  source: { url: string | null; status?: number; redirected?: boolean },
): Page => {
  const cache: Record<string, unknown> = {};
  const base = source.url;
  const linkOf = (node: DOMNode): PageLink => ({
    href: resolveHref(node.getAttribute("href") as string, base),
    text: collapse(node.textContent).trim(),
    rel: node.getAttribute("rel") ?? "",
  });
  const toPageText = (node: DOMNode | RootNode, options: ToTextOptions): string =>
    toText(node, options, base);
  const getTitle = (): string => (root.querySelector("title")?.textContent ?? "").trim();
  const page: Partial<Page> = {
    url: base,
    status: source.status,
    redirected: source.redirected,
    html,
    root,
    $: (selector: string): DOMNode | null => root.querySelector(selector),
    $$: (selector: string): DOMNode[] => root.querySelectorAll(selector),
    toText: (options: ToTextOptions = {}): string => toPageText(root, options),
    extract(fields: PageField[]): { [K in PageField]?: Page[K] } {
      const out: { [K in PageField]?: Page[K] } = {};
      for (const field of fields) {
        (out as Record<string, unknown>)[field] = (page as unknown as Record<string, unknown>)[
          field
        ];
      }
      return out;
    },
  };
  const lazy = (key: string, compute: () => unknown, get?: () => unknown): PropertyDescriptor => ({
    enumerable: true,
    configurable: false,
    get:
      get ??
      (() => {
        if (!(key in cache)) cache[key] = compute();
        return cache[key];
      }),
  });
  Object.defineProperties(page, {
    title: lazy("title", getTitle),
    description: lazy("description", () => {
      const meta = page.meta;
      return meta?.["description"] ?? meta?.["og:description"] ?? "";
    }),
    text: lazy("text", () => toPageText(root, {})),
    links: lazy("links", () => root.querySelectorAll("a[href]").map(linkOf)),
    meta: lazy("meta", () => {
      const meta: Record<string, string> = {};
      for (const node of root.querySelectorAll("meta")) {
        const name =
          node.getAttribute("name") ??
          node.getAttribute("property") ??
          node.getAttribute("itemprop");
        const content = node.getAttribute("content");
        if (name && content !== null && !Object.hasOwn(meta, name)) meta[name] = content;
      }
      const canonical = root.querySelector('link[rel="canonical"]');
      if (canonical) {
        const href = canonical.getAttribute("href");
        if (href) meta["canonical"] = resolveHref(href, base);
      }
      const lang = root.querySelector("html")?.getAttribute("lang");
      if (lang) meta["lang"] = lang;
      return meta;
    }),
    headings: lazy("headings", () =>
      root.querySelectorAll("h1,h2,h3,h4,h5,h6").map((node) => ({
        level: Number(node.nodeName.charAt(1)),
        text: collapse(node.textContent).trim(),
        id: node.getAttribute("id"),
      })),
    ),
    article: lazy("article", () => {
      const { best } = collectMetrics(root);
      if (!best) return null;
      const heading = best.querySelector("h1");
      const title = (heading?.textContent ?? getTitle()).trim();
      const text = toPageText(best, {});
      return { title, text, wordCount: text.split(/\s+/).filter(Boolean).length };
    }),
    spa: lazy("spa", () => {
      const textLength = toPageText(root, {}).length;
      const scriptCount = root.querySelectorAll("script").length;
      const shell = scriptCount > 0 && textLength < SHELL_MIN_CHARS;
      let framework: string | null = null;
      let data: unknown = null;
      for (const { name, selector, json, includes } of SPA_PAYLOADS) {
        const node = includes
          ? root.querySelectorAll(selector).find((entry) => entry.textContent.includes(includes))
          : root.querySelector(selector);
        if (!node) continue;
        framework = name;
        data = json ? parsePayload(node) : null;
        break;
      }
      return { shell, framework, data };
    }),
    scripts: lazy("scripts", () =>
      root.querySelectorAll("script").map((node) => ({
        src: node.getAttribute("src"),
        type: node.getAttribute("type"),
        content: node.hasAttribute("src") ? null : node.textContent,
      })),
    ),
  });
  return page as unknown as Page;
};

/**
 * Parses an HTML string into a lazy `Page` view, the extraction runs
 * entirely on the parsed tree, no network involved. Real world markup
 * is parsed in lenient mode, imbalanced tags are repaired instead of
 * throwing.
 * @param html the HTML source of the page
 * @param options the page options, the `url` is the base for link resolution
 * @returns the parsed `Page`
 */
export const parsePage = (html: string, options: ParsePageOptions = {}): Page => {
  if (typeof html !== "string") {
    throw LoadError("invalid-html", "1st parameter is not a string");
  }
  const root = DomParser({
    lenient: true,
    preserveWhitespace: true,
    decodeEntities: options.decodeEntities ?? true,
  }).parseFromString(html).root;
  return createPage(root, html, {
    url: options.url ?? null,
    status: options.status,
    redirected: options.redirected,
  });
};

const sniffCharset = (bytes: Uint8Array): string | null => {
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, SNIFF_BYTES));
  const match = /charset\s*=\s*["']?\s*([\w-]+)/i.exec(head);
  return match ? (match[1] as string) : null;
};

const decodeBytes = (bytes: Uint8Array, label: string | null): string => {
  if (label) {
    try {
      return new TextDecoder(label, { fatal: false }).decode(bytes);
    } catch {
      return decodeBytes(bytes, null);
    }
  }
  const sniffed = sniffCharset(bytes);
  if (sniffed) {
    try {
      return new TextDecoder(sniffed, { fatal: false }).decode(bytes);
    } catch {
      return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    }
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
};

const readBody = async (response: Response, maxBytes: number): Promise<Uint8Array> => {
  const body = response.body;
  if (!body || typeof body.getReader !== "function") {
    const text = await response.text();
    if (text.length > maxBytes) {
      throw LoadError("max-bytes", `The response exceeds the ${maxBytes} byte limit.`, {
        maxBytes,
      });
    }
    return new TextEncoder().encode(text);
  }
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw LoadError("max-bytes", `The response exceeds the ${maxBytes} byte limit.`, {
        maxBytes,
      });
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
};

const isHtmlType = (contentType: string): boolean => {
  const type = collapse(contentType).split(";")[0].trim().toLowerCase();
  return type === "text/html" || type === "application/xhtml+xml";
};

const REDIRECT_CODES = new Set([301, 302, 303, 307, 308]);
const MAX_REDIRECTS = 10;
const CROSS_ORIGIN_STRIP = new Set(["authorization", "proxy-authorization", "cookie"]);

// the body of a redirect response is never read, cancellation is best effort
const cancelBody = (response: Response): void => {
  const body = response.body as ReadableStream<Uint8Array> | null | undefined;
  void body?.cancel()?.catch(() => undefined);
};

const stripCrossOriginHeaders = (
  headers: Record<string, string> | undefined,
  from: string,
  to: string,
): Record<string, string> | undefined => {
  if (!headers) return undefined;
  if (new URL(from).origin === new URL(to).origin) return headers;
  const kept: Record<string, string> = {};
  for (const key of Object.keys(headers)) {
    if (!CROSS_ORIGIN_STRIP.has(key.toLowerCase())) kept[key] = headers[key];
  }
  return kept;
};

/**
 * Fetches a URL and parses the response into a lazy `Page` view, the
 * transport enforces a timeout, a response size cap, an HTML content
 * type guard and an optional URL policy hook. Redirects are followed
 * for up to 10 hops, each hop is validated against `validateUrl`
 * before it is fetched and sensitive headers are not forwarded
 * across origins. The character set comes from the content type
 * header, the `meta` charset of the document or UTF-8, in that order.
 * @param url the URL to fetch
 * @param options the fetch options
 * @returns a promise of the parsed `Page`
 */
export const fetchPage = async (
  url: string | URL,
  options: FetchPageOptions = {},
): Promise<Page> => {
  const {
    timeout = DEFAULT_TIMEOUT,
    maxBytes = DEFAULT_MAX_BYTES,
    headers,
    validateUrl,
    allowHttpErrors,
  } = options;
  let target: URL;
  try {
    target = new URL(String(url));
  } catch {
    throw LoadError("invalid-url", `The URL "${String(url)}" is not valid.`);
  }
  if (validateUrl && validateUrl(target.href) === false) {
    throw LoadError("url-rejected", `The URL "${target.href}" was rejected by policy.`);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    let current = target;
    let hopHeaders = headers;
    let redirects = 0;
    for (;;) {
      let response: Response;
      try {
        response = await fetch(current.href, {
          redirect: "manual",
          signal: controller.signal,
          headers: hopHeaders,
        });
      } catch (error) {
        if (controller.signal.aborted) {
          throw LoadError("timeout", `The request of "${target.href}" timed out.`, {
            url: target.href,
          });
        }
        throw LoadError("network", `The request of "${current.href}" failed.`, {
          url: current.href,
          cause: error,
        });
      }
      const location = response.headers.get("location");
      if (location && REDIRECT_CODES.has(response.status)) {
        if (++redirects > MAX_REDIRECTS) {
          throw LoadError(
            "too-many-redirects",
            `The request of "${target.href}" exceeded the limit of ${MAX_REDIRECTS} redirects.`,
            { url: target.href },
          );
        }
        cancelBody(response);
        let next: URL;
        try {
          next = new URL(resolveHref(location, current.href));
        } catch {
          throw LoadError(
            "invalid-url",
            `The redirect target "${location}" of "${current.href}" is not a valid URL.`,
            { url: current.href },
          );
        }
        if (next.protocol !== "http:" && next.protocol !== "https:") {
          throw LoadError(
            "url-rejected",
            `The redirect target "${next.href}" of "${current.href}" is not an http(s) URL.`,
            { url: current.href },
          );
        }
        if (validateUrl && validateUrl(next.href) === false) {
          throw LoadError(
            "url-rejected",
            `The redirect target "${next.href}" of "${current.href}" was rejected by policy.`,
            { url: current.href },
          );
        }
        hopHeaders = stripCrossOriginHeaders(hopHeaders, current.href, next.href);
        current = next;
        continue;
      }
      if (!response.ok && !allowHttpErrors) {
        throw LoadError("http-status", `The response status is ${response.status}.`, {
          status: response.status,
          url: current.href,
        });
      }
      const contentType = response.headers.get("content-type");
      if (contentType && !isHtmlType(contentType)) {
        throw LoadError("content-type", `The response is not HTML: ${contentType}`, {
          contentType,
        });
      }
      const charsetMatch = contentType ? /charset=([^;]+)/i.exec(contentType) : null;
      const charset = charsetMatch ? (charsetMatch[1] as string) : null;
      const bytes = await readBody(response, maxBytes);
      const html = decodeBytes(bytes, charset ? charset.trim().replace(/^["']|["']$/g, "") : null);
      return parsePage(html, {
        url: current.href,
        status: response.status,
        redirected: current.href !== target.href,
      });
    }
  } finally {
    clearTimeout(timer);
  }
};
