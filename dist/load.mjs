import { DomParser } from "./dom-parser.mjs";
// src/parts/load.ts
/**
* The error thrown by `fetchPage`, the `code` is one of `invalid-url`,
* `url-rejected`, `network`, `timeout`, `http-status`, `content-type`
* or `max-bytes`.
* @param code the error code
* @param message the error message
* @param props additional context properties
* @returns an `Error` named `LoadError`
*/
const LoadError = (code, message, props) => Object.assign(new Error(message), {
	name: "LoadError",
	code
}, props);
const TEXT_SKIP = /* @__PURE__ */ new Set([
	"SCRIPT",
	"STYLE",
	"NOSCRIPT",
	"TEMPLATE",
	"IFRAME",
	"SVG"
]);
const TEXT_BLOCK = /* @__PURE__ */ new Set([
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
	"UL"
]);
const ARTICLE_SKIP = /* @__PURE__ */ new Set([
	"NAV",
	"HEADER",
	"FOOTER",
	"ASIDE",
	"FORM",
	"BUTTON",
	"SELECT",
	"OPTION"
]);
const ARTICLE_POSITIVE = /article|content|main|post|entry|body|story|text|blog/i;
const ARTICLE_NEGATIVE = /nav|menu|sidebar|footer|header|comment|promo|related|social|shar|breadcrumb|widget|banner|ads?-|carousel|subscribe/i;
const ARTICLE_MIN_CHARS = 200;
const SHELL_MIN_CHARS = 250;
const SNIFF_BYTES = 2048;
const DEFAULT_TIMEOUT = 3e4;
const DEFAULT_MAX_BYTES = 5242880;
const SPA_PAYLOADS = [
	["next", "#__NEXT_DATA__"],
	["nuxt", "#__NUXT_DATA__"],
	["sveltekit", "script[data-sveltekit]"]
];
const collapse = (value) => value.replace(/\s+/g, " ");
const resolveHref = (href, base) => {
	if (!base || /^[a-z][a-z0-9+.-]*:/i.test(href)) return href;
	try {
		return new URL(href, base).href;
	} catch {
		return href;
	}
};
const toText = (node, options, base) => {
	const markdown = options.links === "markdown";
	let out = "";
	const append = (value) => {
		if (!value) return;
		if (value.startsWith(" ")) out = out.replace(/ +$/, "");
		if (!out || out.endsWith(" ") || out.endsWith("\n")) value = value.replace(/^ +/, "");
		out += value;
	};
	const breakLine = () => {
		if (out && !out.endsWith("\n")) out = `${out.replace(/ +$/, "")}\n`;
	};
	const linkText = (link) => {
		const href = link.getAttribute("href");
		const label = collapse(link.textContent).trim();
		const target = resolveHref(href, base);
		if (!target) return label;
		return label ? `[${label}](${target})` : `<${target}>`;
	};
	const stack = [{
		node,
		pre: false
	}];
	while (stack.length) {
		const { node: current, pre } = stack.pop();
		const name = current.nodeName;
		if (name === "#text") {
			const value = current.nodeValue;
			append(pre ? value : collapse(value));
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
			append(linkText(current));
			continue;
		}
		if (tag === "BR") {
			breakLine();
			continue;
		}
		if (TEXT_BLOCK.has(tag)) breakLine();
		if (tag === "LI") append("- ");
		if (tag === "TD" || tag === "TH") append("  ");
		const childPre = pre || tag === "PRE";
		const kids = current.childNodes;
		for (let i = kids.length - 1; i >= 0; i--) stack.push({
			node: kids[i],
			pre: childPre
		});
	}
	return out.replace(/\n{3,}/g, "\n\n").trim();
};
const collectMetrics = (root) => {
	const metrics = /* @__PURE__ */ new Map();
	const stack = [{
		node: root,
		visited: false
	}];
	let best = null;
	let bestScore = 0;
	while (stack.length) {
		const top = stack[stack.length - 1];
		if (!top.visited) {
			top.visited = true;
			const kids = top.node.childNodes;
			if (kids) for (let i = kids.length - 1; i >= 0; i--) stack.push({
				node: kids[i],
				visited: false
			});
			continue;
		}
		stack.pop();
		const node = top.node;
		let len = 0;
		let link = 0;
		const name = node.nodeName;
		if (name === "#text") len = node.nodeValue.length;
		else if (name !== "#comment") {
			const tag = name;
			if (!TEXT_SKIP.has(tag)) {
				for (const child of node.childNodes) {
					const childMetrics = metrics.get(child);
					len += childMetrics.len;
					link += childMetrics.link;
				}
				if (tag === "A") link = len;
			}
			if (tag.charCodeAt(0) !== 35 && !ARTICLE_SKIP.has(tag) && len >= ARTICLE_MIN_CHARS) {
				const hint = `${node.getAttribute("class") ?? ""} ${node.id}`;
				let boost = 0;
				if (ARTICLE_NEGATIVE.test(hint)) boost -= .6;
				if (ARTICLE_POSITIVE.test(hint) || tag === "ARTICLE" || tag === "MAIN") boost += .4;
				const score = len * (1 - link / len) * (1 + boost);
				if (score > bestScore) {
					bestScore = score;
					best = node;
				}
			}
		}
		metrics.set(node, {
			len,
			link
		});
	}
	return {
		metrics,
		best
	};
};
const parsePayload = (node) => {
	if (!node) return null;
	try {
		return JSON.parse(node.textContent);
	} catch {
		return null;
	}
};
const createPage = (root, html, source) => {
	const cache = {};
	const base = source.url;
	const linkOf = (node) => ({
		href: resolveHref(node.getAttribute("href"), base),
		text: collapse(node.textContent).trim(),
		rel: node.getAttribute("rel") ?? ""
	});
	const toPageText = (node, options) => toText(node, options, base);
	const getTitle = () => (root.querySelector("title")?.textContent ?? "").trim();
	const page = {
		url: base,
		status: source.status,
		redirected: source.redirected,
		html,
		root,
		$: (selector) => root.querySelector(selector),
		$$: (selector) => root.querySelectorAll(selector),
		toText: (options = {}) => toPageText(root, options),
		extract(fields) {
			const out = {};
			for (const field of fields) out[field] = page[field];
			return out;
		}
	};
	const lazy = (key, compute, get) => ({
		enumerable: true,
		configurable: false,
		get: get ?? (() => {
			if (!(key in cache)) cache[key] = compute();
			return cache[key];
		})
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
			const meta = {};
			for (const node of root.querySelectorAll("meta")) {
				const name = node.getAttribute("name") ?? node.getAttribute("property") ?? node.getAttribute("itemprop");
				const content = node.getAttribute("content");
				if (name && content !== null && !Object.hasOwn(meta, name)) meta[name] = content;
			}
			const canonical = root.querySelector("link[rel=\"canonical\"]");
			if (canonical) {
				const href = canonical.getAttribute("href");
				if (href) meta["canonical"] = resolveHref(href, base);
			}
			const lang = root.querySelector("html")?.getAttribute("lang");
			if (lang) meta["lang"] = lang;
			return meta;
		}),
		headings: lazy("headings", () => root.querySelectorAll("h1,h2,h3,h4,h5,h6").map((node) => ({
			level: Number(node.nodeName.charAt(1)),
			text: collapse(node.textContent).trim(),
			id: node.getAttribute("id")
		}))),
		article: lazy("article", () => {
			const { best } = collectMetrics(root);
			if (!best) return null;
			const title = (best.querySelector("h1")?.textContent ?? getTitle()).trim();
			const text = toPageText(best, {});
			return {
				title,
				text,
				wordCount: text.split(/\s+/).filter(Boolean).length
			};
		}),
		spa: lazy("spa", () => {
			const textLength = toPageText(root, {}).length;
			const shell = root.querySelectorAll("script").length > 0 && textLength < SHELL_MIN_CHARS;
			let framework = null;
			let data = null;
			for (const [name, selector] of SPA_PAYLOADS) {
				const parsed = parsePayload(root.querySelector(selector));
				if (parsed !== null) {
					framework = name;
					data = parsed;
					break;
				}
			}
			return {
				shell,
				framework,
				data
			};
		}),
		scripts: lazy("scripts", () => root.querySelectorAll("script").map((node) => ({
			src: node.getAttribute("src"),
			type: node.getAttribute("type"),
			content: node.hasAttribute("src") ? null : node.textContent
		})))
	});
	return page;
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
const parsePage = (html, options = {}) => {
	if (typeof html !== "string") throw LoadError("invalid-html", "1st parameter is not a string");
	const root = DomParser({
		lenient: true,
		preserveWhitespace: true
	}).parseFromString(html).root;
	return createPage(root, html, {
		url: options.url ?? null,
		status: options.status,
		redirected: options.redirected
	});
};
const sniffCharset = (bytes) => {
	const head = new TextDecoder("latin1").decode(bytes.subarray(0, SNIFF_BYTES));
	const match = /charset\s*=\s*["']?\s*([\w-]+)/i.exec(head);
	return match ? match[1] : null;
};
const decodeBytes = (bytes, label) => {
	if (label) try {
		return new TextDecoder(label, { fatal: false }).decode(bytes);
	} catch {
		return decodeBytes(bytes, null);
	}
	const sniffed = sniffCharset(bytes);
	if (sniffed) try {
		return new TextDecoder(sniffed, { fatal: false }).decode(bytes);
	} catch {
		return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
	}
	return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
};
const readBody = async (response, maxBytes) => {
	const body = response.body;
	if (!body || typeof body.getReader !== "function") {
		const text = await response.text();
		if (text.length > maxBytes) throw LoadError("max-bytes", `The response exceeds the ${maxBytes} byte limit.`, { maxBytes });
		return new TextEncoder().encode(text);
	}
	const reader = body.getReader();
	const chunks = [];
	let total = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		total += value.byteLength;
		if (total > maxBytes) {
			await reader.cancel();
			throw LoadError("max-bytes", `The response exceeds the ${maxBytes} byte limit.`, { maxBytes });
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
const isHtmlType = (contentType) => {
	const type = collapse(contentType).split(";")[0].trim().toLowerCase();
	return type === "text/html" || type === "application/xhtml+xml" || type.startsWith("text/");
};
/**
* Fetches a URL and parses the response into a lazy `Page` view, the
* transport enforces a timeout, a response size cap, an HTML content
* type guard and an optional URL policy hook. The character set comes
* from the content type header, the `meta` charset of the document or
* UTF-8, in that order.
* @param url the URL to fetch
* @param options the fetch options
* @returns a promise of the parsed `Page`
*/
const fetchPage = async (url, options = {}) => {
	const { timeout = DEFAULT_TIMEOUT, maxBytes = DEFAULT_MAX_BYTES, headers, validateUrl, allowHttpErrors } = options;
	let target;
	try {
		target = new URL(String(url));
	} catch {
		throw LoadError("invalid-url", `The URL "${String(url)}" is not valid.`);
	}
	if (validateUrl && validateUrl(target.href) === false) throw LoadError("url-rejected", `The URL "${target.href}" was rejected by policy.`);
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeout);
	let response;
	try {
		response = await fetch(target.href, {
			redirect: "follow",
			signal: controller.signal,
			headers
		});
	} catch (error) {
		if (controller.signal.aborted) throw LoadError("timeout", `The request of "${target.href}" timed out.`, { url: target.href });
		throw LoadError("network", `The request of "${target.href}" failed.`, {
			url: target.href,
			cause: error
		});
	} finally {
		clearTimeout(timer);
	}
	if (!response.ok && !allowHttpErrors) throw LoadError("http-status", `The response status is ${response.status}.`, {
		status: response.status,
		url: response.url || target.href
	});
	const contentType = response.headers.get("content-type");
	if (contentType && !isHtmlType(contentType)) throw LoadError("content-type", `The response is not HTML: ${contentType}`, { contentType });
	const charsetMatch = contentType ? /charset=([^;]+)/i.exec(contentType) : null;
	const charset = charsetMatch ? charsetMatch[1] : null;
	const bytes = await readBody(response, maxBytes);
	const html = decodeBytes(bytes, charset ? charset.trim().replace(/^["']|["']$/g, "") : null);
	return parsePage(html, {
		url: response.url || target.href,
		status: response.status,
		redirected: response.url ? response.redirected || response.url !== target.href : false
	});
};
export { LoadError, fetchPage, parsePage };

//# sourceMappingURL=load.mjs.map