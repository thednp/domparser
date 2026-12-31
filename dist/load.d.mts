import { DOMNode, RootNode } from "./types-9cb7b389.mjs";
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
export type PageField = "title" | "description" | "text" | "links" | "meta" | "headings" | "article" | "spa" | "scripts";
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
  extract(fields: PageField[]): { [K in PageField]?: Page[K]; };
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
export declare const LoadError: (code: string, message: string, props?: Record<string, unknown>) => Error;
/**
 * Parses an HTML string into a lazy `Page` view, the extraction runs
 * entirely on the parsed tree, no network involved. Real world markup
 * is parsed in lenient mode, imbalanced tags are repaired instead of
 * throwing.
 * @param html the HTML source of the page
 * @param options the page options, the `url` is the base for link resolution
 * @returns the parsed `Page`
 */
export declare const parsePage: (html: string, options?: ParsePageOptions) => Page;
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
export declare const fetchPage: (url: string | URL, options?: FetchPageOptions) => Promise<Page>;
//# sourceMappingURL=load.d.mts.map