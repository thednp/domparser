// src/parts/util.ts
const ATTR_REGEX = /([^\s=]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?/g;
/** The named XML entities, the map has no prototype. */
const NAMED_ENTITIES = Object.assign(Object.create(null), {
	amp: "&",
	apos: "'",
	gt: ">",
	lt: "<",
	quot: "\""
});
/** Matches a numeric character reference, e.g. `&#160;` or `&#x1F;`. */
const NUMERIC_ENTITY_RE = /^#(?:[0-9]+|[xX][0-9a-fA-F]+)$/;
/**
* Decodes the character references of a string: the named XML entities
* (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&apos;`) and the numeric references
* (decimal `&#160;` and hexadecimal `&#x1F;`). Unknown references are kept
* as they are, invalid code points become `�`, the same way a browser
* replaces them.
* @param value the string to decode
* @returns the decoded string
*/
const decodeEntities = (value) => {
	if (!value.includes("&")) return value;
	let result = "";
	let last = 0;
	let index = value.indexOf("&");
	while (index >= 0) {
		const end = value.indexOf(";", index + 1);
		if (end < 0 || end - index > 32) {
			index = value.indexOf("&", index + 1);
			continue;
		}
		const body = value.slice(index + 1, end);
		let decoded;
		if (body.charCodeAt(0) === 35) {
			if (!NUMERIC_ENTITY_RE.test(body)) {
				index = value.indexOf("&", index + 1);
				continue;
			}
			const code = body[1] === "x" || body[1] === "X" ? Number.parseInt(body.slice(2), 16) : Number.parseInt(body.slice(1), 10);
			decoded = code === 0 || code >= 55296 && code <= 57343 || code > 1114111 ? "�" : String.fromCodePoint(code);
		} else decoded = NAMED_ENTITIES[body];
		if (decoded === void 0) {
			index = value.indexOf("&", index + 1);
			continue;
		}
		result += value.slice(last, index) + decoded;
		last = end + 1;
		index = value.indexOf("&", last);
	}
	return last === 0 ? value : result + value.slice(last);
};
const WS_TABLE = /* @__PURE__ */ new Uint8Array(256);
for (const code of [
	9,
	10,
	11,
	12,
	13,
	32,
	160
]) WS_TABLE[code] = 1;
const isWhitespace = (code) => {
	if (code < 256) return WS_TABLE[code] === 1;
	return code === 5760 || code >= 8192 && code <= 8202 || code === 8232 || code === 8233 || code === 8239 || code === 8287 || code === 12288 || code === 65279;
};
/**
* Get attributes from a string token and return an object
* @param token the string token
* @param decode Whether to decode the character references of the values
* @returns the attributes object
*/
const getBaseAttributes = (token, decode = false) => {
	const attrs = {};
	const len = token.length;
	let index = 0;
	while (index < len && !isWhitespace(token.charCodeAt(index))) index++;
	if (index >= len) return attrs;
	while (index < len) {
		while (index < len && isWhitespace(token.charCodeAt(index))) index++;
		if (index >= len) break;
		const nameStart = index;
		while (index < len) {
			const code = token.charCodeAt(index);
			if (isWhitespace(code) || code === 61) break;
			index++;
		}
		if (index === nameStart) {
			index++;
			continue;
		}
		const name = token.slice(nameStart, index);
		let value = "";
		if (index < len && token.charCodeAt(index) === 61) {
			const start = index + 1;
			if (start < len) {
				const quote = token.charCodeAt(start);
				if (quote === 34 || quote === 39) {
					let end = start + 1;
					while (end < len && token.charCodeAt(end) !== quote) end++;
					if (end < len) {
						value = token.slice(start + 1, end);
						index = end + 1;
					}
				} else if (!isWhitespace(quote)) {
					let end = start;
					while (end < len) {
						const code = token.charCodeAt(end);
						if (isWhitespace(code) || code === 34 || code === 39) break;
						end++;
					}
					value = token.slice(start, end);
					index = end;
				}
			}
		}
		if (name !== "/") attrs[name] = decode ? decodeEntities(value) : value;
	}
	return attrs;
};
/**
* Get attributes from a string token and return an object.
* In addition to the base tool, this also filters configured
* unsafe attributes.
* @param tagStr the string token
* @param config an optional set of options
* @returns the attributes object
*/
const getAttributes = (tagStr, config) => {
	const { unsafeAttrs, decodeEntities: decode } = config || {};
	if (!unsafeAttrs || unsafeAttrs.size === 0) return getBaseAttributes(tagStr, decode);
	const baseAttrs = getBaseAttributes(tagStr, decode);
	const attrs = {};
	for (const key in baseAttrs) if (!unsafeAttrs.has(toLowerCase(key))) attrs[key] = baseAttrs[key];
	return attrs;
};
/**
* Converts a string to lowercase.
* @param str The string to convert.
* @returns The lowercase string.
*/
const toLowerCase = (str) => str.toLowerCase();
/**
* Converts a string to uppercase.
* @param str The string to convert.
* @returns The uppercase string.
*/
const toUpperCase = (str) => str.toUpperCase();
const TAG_CASE_CACHE = /* @__PURE__ */ new Map();
const TAG_CASE_CACHE_LIMIT = 512;
/**
* Returns the cached case variants of a tag name.
* The lower case name is used for the self closing tag lookup,
* the upper case name is used as the node name and a tag name that
* starts with an upper case letter or contains a dash is a component.
* @param tagName The tag name.
* @returns The cached case variants.
*/
const getTagCase = (tagName) => {
	let entry = TAG_CASE_CACHE.get(tagName);
	if (!entry) {
		entry = {
			lower: toLowerCase(tagName),
			upper: toUpperCase(tagName),
			component: tagName.length > 0 && (tagName[0] === toUpperCase(tagName[0]) || tagName.includes("-"))
		};
		if (TAG_CASE_CACHE.size >= TAG_CASE_CACHE_LIMIT) TAG_CASE_CACHE.clear();
		TAG_CASE_CACHE.set(tagName, entry);
	}
	return entry;
};
/**
* Checks if a string starts with a specified prefix.
* @param str The string to check.
* @param prefix The prefix to search for.
* @param position The position to start looking from.
* @returns `true` if the string starts with the prefix, `false` otherwise.
*/
const startsWith = (str, prefix, position) => str.startsWith(prefix, position);
/**
* Checks if a string ends with a specified suffix.
* @param str The string to check.
* @param suffix The suffix to search for.
* @param position The position to start looking from.
* @returns `true` if the string ends with the suffix, `false` otherwise.
*/
const endsWith = (str, suffix, position) => str.endsWith(suffix, position);
/**
* Creates a string from a character code.
* @param char The character code.
* @returns The string representation of the character code.
*/
const fromCharCode = (char) => String.fromCharCode(char);
/**
* Returns the character code at a specific index in a string.
* @param str The string to check.
* @param index The index of the character to get the code for.
* @returns The character code at the specified index.
*/
const charCodeAt = (str, index) => str.charCodeAt(index);
/**
* Defines a property on an object.
* @param obj The object to define the property on.
* @param propName The name of the property.
* @param desc The property descriptor.
* @returns The object after defining the property.
*/
const defineProperty = (obj, propName, desc) => Object.defineProperty(obj, propName, desc);
/**
* Defines multiple properties on an object.
* @param obj The object to define properties on.
* @param props An object where keys are property names and values are property descriptors.
* @returns The object after defining the properties.
*/
const defineProperties = (obj, props) => Object.defineProperties(obj, props);
/**
* Checks if a node is an object.
* @param node The object to check.
* @returns `true` if the node is an object, `false` otherwise.
*/
const isObj = (node) => node !== null && node !== void 0 && typeof node === "object";
/**
* Checks if a node is a root object (`RootNode` or `RootLike`).
* @param node The object to check.
* @returns `true` if the node is an object, `false` otherwise.
*/
const isRoot = (node) => isObj(node) && isNode(node) && node.nodeName === "#document";
/**
* Checks if a node is a tag node (`NodeLike` or `DOMNode`).
* @param node The node to check.
* @returns `true` if the node is a tag node, `false` otherwise.
*/
const isTag = (node) => isObj(node) && "tagName" in node;
/**
* Checks if a node is a root node (`RootLike` or `RootNode`),
* a tag node (`NodeLike` or `DOMNode`), a comment node
* (`CommentLike` or `CommentNode`) or text node (`TextLike` or `TextNode`).
* @param node The node to check.
* @returns `true` if the node is a tag node, `false` otherwise.
*/
const isNode = (node) => isObj(node) && "nodeName" in node;
/**
* Checks if a value is a primitive (number or string).
* @param val The value to check.
* @returns `true` if the value is a primitive, `false` otherwise.
*/
const isPrimitive = (val) => typeof val === "string" || typeof val === "number";
/**
* Trim a string value.
* @param str A string value
* @returns The trimmed value of the same string.
*/
const trim = (str) => str.trim();
/**
* Set of self-closing HTML tags used by the `Parser`.
*/
const selfClosingTags = /* @__PURE__ */ new Set([
	"?xml",
	"area",
	"base",
	"br",
	"col",
	"embed",
	"hr",
	"img",
	"input",
	"link",
	"meta",
	"param",
	"source",
	"track",
	"wbr",
	"path",
	"circle",
	"ellipse",
	"line",
	"rect",
	"use",
	"stop",
	"polygon",
	"polyline"
]);
const ESCAPE_MAP = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	"\"": "&quot;",
	"'": "&#039;"
};
const escape = (str) => {
	if (!str) return "";
	return str.replace(/[&<>"']/g, (m) => ESCAPE_MAP[m]);
};
const DOM_ERROR = "DomParserError:";
const DEFAULT_CHUNK_SIZE = 65536;
const DEFAULT_MAX_SCRIPT_SIZE = 131072;
const DOCTYPE = "!doctype";
/**
* Marks the characters that change the tokenizer state inside a tag,
* every other character is inert while a tag is open.
*/
const TAG_CHARS = /* @__PURE__ */ new Uint8Array(63);
TAG_CHARS[34] = 1;
TAG_CHARS[39] = 1;
TAG_CHARS[60] = 1;
TAG_CHARS[61] = 1;
TAG_CHARS[62] = 1;
/**
* The whitespace characters of the HTML specification, they separate the
* attributes of a tag and they end the unquoted value of an attribute.
*/
const HTML_WHITESPACE = /* @__PURE__ */ new Uint8Array(256);
HTML_WHITESPACE[9] = 1;
HTML_WHITESPACE[10] = 1;
HTML_WHITESPACE[12] = 1;
HTML_WHITESPACE[13] = 1;
HTML_WHITESPACE[32] = 1;
/**
* Checks whether a character is a whitespace character of the HTML
* specification.
* @param code the character code
* @returns `true` when the character is a whitespace character
*/
const isHtmlWhitespace = (code) => code < 256 && HTML_WHITESPACE[code] === 1;
const SCRIPT_TAG = "script";
const STYLE_TAG = "style";
const PRE_TAG = "pre";
/**
* Compares a source character with a lowercase ASCII letter, the comparison
* is case insensitive.
* @param code the character code of the source
* @param expected the character code of the lowercase letter
* @returns `true` when both characters are the same letter
*/
const isSameLetter = (code, expected) => code === expected || expected >= 97 && expected <= 122 && code === expected - 32;
/**
* Checks whether the source holds the given closing tag at the given position,
* the name of the tag is compared case insensitively. The name must be
* followed by a delimiter, `<\/scriptx>` does not close a script.
* @param html the source string
* @param index the position of the "<" character
* @param name the lowercase name of the tag, e.g. "script"
* @returns `true` when the closing tag is at the given position
*/
const isClosingTag = (html, index, name) => {
	if (html.charCodeAt(index + 1) !== 47) return false;
	for (let i = 0; i < name.length; i++) if (!isSameLetter(html.charCodeAt(index + 2 + i), name.charCodeAt(i))) return false;
	const end = index + 2 + name.length;
	if (end >= html.length) return false;
	const next = html.charCodeAt(end);
	return isHtmlWhitespace(next) || next === 47 || next === 62;
};
/**
* Finds the end of a tag, the ">" inside a quoted attribute value does not end
* the tag. The attributes of a closing tag are ignored by the browsers, they
* are only read to find the end of the tag.
* @param html the source string
* @param index the position after the name of the tag
* @returns the position of the ">" or -1 when the tag is not terminated
*/
const findTagEnd = (html, index) => {
	let quote = 0;
	let afterEquals = false;
	for (let i = index; i < html.length; i++) {
		const char = html.charCodeAt(i);
		if (quote) {
			if (char === quote) quote = 0;
			continue;
		}
		if (char === 62) return i;
		if (char === 61) {
			afterEquals = true;
			continue;
		}
		if (char === 34 || char === 39) {
			if (afterEquals) {
				quote = char;
				afterEquals = false;
			}
			continue;
		}
		if (!isHtmlWhitespace(char)) afterEquals = false;
	}
	return -1;
};
/**
* Checks whether a tag token is the given tag, the name of the tag is
* compared case insensitively, the attributes are ignored.
* @param token the tag token, e.g. `script src="a.js"`
* @param name the lowercase name of the tag, e.g. "script"
* @param offset the position of the name inside the token
* @returns `true` when the token is the given tag
*/
const isTagToken = (token, name, offset = 0) => {
	const end = offset + name.length;
	if (token.length < end) return false;
	for (let i = 0; i < name.length; i++) if (!isSameLetter(token.charCodeAt(offset + i), name.charCodeAt(i))) return false;
	if (token.length === end) return true;
	const next = token.charCodeAt(end);
	return isWhitespace(next) || next === 47 || next === 62;
};
/**
* Checks whether a tag token is a doctype declaration.
* @param token The tag token.
* @returns `true` when the token starts with `!doctype` (case-insensitive).
*/
const isDoctype = (token) => {
	if (token.length < 8) return false;
	for (let i = 0; i < 8; i++) {
		const code = token.charCodeAt(i);
		const expected = DOCTYPE.charCodeAt(i);
		if (code !== expected && code !== expected - 32) return false;
	}
	return true;
};
/**
* Extracts the tag name from a token without splitting the string.
* @param token The tag token.
* @param stopAtSlash Also stop at `/` and `>` characters.
* @returns The tag name.
*/
const getTagName = (token, stopAtSlash = false) => {
	for (let i = 0; i < token.length; i++) {
		const code = token.charCodeAt(i);
		if (isWhitespace(code) || stopAtSlash && (code === 47 || code === 62)) return token.slice(0, i);
	}
	return token;
};
/**
* Tokenizes an HTML string into an array of HTML tokens.
* These tokens represent opening tags, closing tags, text content, and comments.
* @param html The HTML string to tokenize.
* @returns An array of `HTMLToken` objects.
*/
const tokenize = (html, options = {}) => {
	const { maxScriptSize = DEFAULT_MAX_SCRIPT_SIZE, chunkSize = DEFAULT_CHUNK_SIZE, preserveWhitespace = false, decodeEntities: decode = false } = options;
	const maybeDecode = (value) => decode ? decodeEntities(value) : value;
	const tokens = [];
	const len = html.length;
	let COM_TYPE = 0;
	let tokenStart = 0;
	let scriptStart = 0;
	let inTag = false;
	let inQuote = false;
	let quote = 0;
	let inPre = false;
	let inComment = false;
	let inStyleScript = false;
	let scriptEndTag = "";
	let currentChunkStart = 0;
	let afterEquals = false;
	let done = false;
	while (currentChunkStart < len && !done) {
		const chunkEnd = Math.min(currentChunkStart + chunkSize, len);
		let consumed = chunkEnd;
		for (let i = currentChunkStart; i < chunkEnd; i++) {
			const char = html.charCodeAt(i);
			if (inStyleScript) {
				if (char === 60 && isClosingTag(html, i, scriptEndTag)) {
					if (i - scriptStart < maxScriptSize) {
						const content = html.slice(scriptStart, i);
						tokens.push({
							tokenType: "text",
							value: preserveWhitespace ? content : content.trim(),
							isSC: false
						});
					}
					tokens.push({
						tokenType: "tag",
						value: html.slice(i + 1, i + scriptEndTag.length + 2),
						isSC: false
					});
					inStyleScript = false;
					const close = findTagEnd(html, i + scriptEndTag.length + 2);
					if (close < 0) {
						tokenStart = len;
						done = true;
						break;
					}
					tokenStart = close + 1;
					i = close;
					consumed = Math.max(consumed, close + 1);
				}
				continue;
			}
			if (inComment) {
				if ((COM_TYPE === 1 ? char === 93 && html.charCodeAt(i - 1) === 93 : char === 45 && html.charCodeAt(i - 1) === 45) && html.charCodeAt(i + 1) === 62) {
					const token = html.slice(tokenStart, i + 1);
					const tokenValue = COM_TYPE === 1 ? escape(token) : token;
					tokens.push({
						tokenType: "comment",
						value: `<${tokenValue.trim()}>`,
						isSC: false
					});
					inComment = false;
					tokenStart = i + 2;
					i += 1;
				}
				continue;
			}
			if (inTag) {
				if (inQuote) {
					if (char === quote) inQuote = false;
					continue;
				}
				if (char === 61) {
					afterEquals = true;
					continue;
				}
				if (afterEquals && (char === 34 || char === 39)) {
					quote = char;
					inQuote = true;
					afterEquals = false;
					continue;
				}
				if (char > 62 || !TAG_CHARS[char]) {
					if (!isHtmlWhitespace(char)) afterEquals = false;
					continue;
				}
			}
			if (char === 60 && !inQuote) {
				const token = html.slice(tokenStart, i);
				const value = token.trim();
				if (value || preserveWhitespace) tokens.push({
					tokenType: "text",
					value: maybeDecode(inPre || preserveWhitespace ? token : value),
					isSC: false
				});
				const commentStart = html.startsWith("!--", i + 1) ? "!--" : html.startsWith("![CDATA[", i + 1) ? "![CDATA[" : "";
				if (commentStart) {
					COM_TYPE = commentStart === "![CDATA[" ? 1 : 0;
					inComment = true;
					tokenStart = i + 1;
					i += commentStart.length;
					continue;
				}
				inTag = true;
				afterEquals = false;
				tokenStart = i + 1;
			} else if (char === 62 && inTag) {
				const token = html.slice(tokenStart, i);
				const firstCode = token.charCodeAt(0);
				if (firstCode === 47) {
					if (isTagToken(token, PRE_TAG, 1)) inPre = false;
				} else if (firstCode === 112 || firstCode === 80) {
					if (isTagToken(token, PRE_TAG)) inPre = true;
				}
				let startSpecialTag = "";
				if (firstCode === 115 || firstCode === 83) {
					if (isTagToken(token, SCRIPT_TAG)) startSpecialTag = SCRIPT_TAG;
					else if (isTagToken(token, STYLE_TAG)) startSpecialTag = STYLE_TAG;
				}
				if (startSpecialTag && !token.endsWith("/")) {
					inStyleScript = true;
					scriptEndTag = startSpecialTag;
					scriptStart = i + 1;
				}
				const isDocType = firstCode === 33 && isDoctype(token);
				if (token) {
					const isSC = token.endsWith("/");
					tokens.push({
						tokenType: isDocType ? "doctype" : "tag",
						value: isSC ? token.slice(0, -1).trim() : token.trim(),
						isSC
					});
				}
				tokenStart = i + 1;
				inTag = false;
				inQuote = false;
				afterEquals = false;
			} else if (!inTag) {
				const nextTag = html.indexOf("<", i);
				if (nextTag < 0) {
					done = true;
					break;
				}
				if (nextTag >= chunkEnd) break;
				i = nextTag - 1;
			}
		}
		currentChunkStart = consumed;
	}
	const tail = inStyleScript ? len - scriptStart < maxScriptSize ? html.slice(scriptStart) : "" : inTag && inQuote ? "" : html.slice(tokenStart);
	const lastToken = preserveWhitespace ? tail : trim(tail);
	if (lastToken) tokens.push({
		tokenType: "text",
		value: inStyleScript ? lastToken : maybeDecode(lastToken),
		isSC: false
	});
	return tokens;
};
// src/parts/selectors.ts
/**
* Create a selector cache to help improve `match` based queries
* (matches, querySelector, querySelectorAll).
*/
const createSelectorCache = () => {
	const cache = /* @__PURE__ */ new Map();
	let hits = 0;
	let misses = 0;
	const hit = () => {
		hits += 1;
	};
	const miss = () => {
		misses += 1;
	};
	const getMatchFunction = (selector, maxSize = 100) => {
		let matchFn = cache.get(selector);
		if (!matchFn) {
			miss();
			if (cache.size >= maxSize) {
				const firstKey = cache.keys().next().value;
				cache.delete(firstKey);
			}
			const selectorGroups = selector.split(",").map((s) => parseSelector(s.trim()));
			matchFn = (node) => selectorGroups.some((parts) => parts.length > 0 && matchParts(node, parts));
			cache.set(selector, matchFn);
		} else hit();
		return matchFn;
	};
	const clear = () => {
		Map.prototype.clear.call(cache);
		misses = 0;
		hits = 0;
	};
	const getStats = () => ({
		size: cache.size,
		hits,
		misses,
		hitRate: hits / (hits + misses || 1)
	});
	return Object.assign(cache, {
		hit,
		miss,
		getMatchFunction,
		clear,
		getStats
	});
};
const selectorCache = createSelectorCache();
const SELECTOR_REGEX = /(\*|[.#]?[\w-]+|\[[\w-]+(?:[*^$~|]?=[^\]]+)?\])/g;
/**
* Parses a CSS selector string into an array of selector parts.
* Each part represents a segment of the selector (e.g., tag name, class, id, attribute).
* Combinators and pseudo selectors are not supported, they are ignored.
* @param selector The CSS selector string to parse.
* @returns An array of `SelectorPart` objects representing the parsed selector.
*/
const parseSelector = (selector) => {
	const parts = [];
	const matches = selector.match(SELECTOR_REGEX) ?? [];
	for (const match of matches) if (startsWith(match, "#")) parts.push({
		type: "#",
		name: "id",
		value: match.slice(1)
	});
	else if (startsWith(match, ".")) parts.push({
		type: ".",
		name: "class",
		value: match.slice(1)
	});
	else if (startsWith(match, "[")) {
		const inner = match.slice(1, -1);
		const eq = inner.indexOf("=");
		if (eq < 0) parts.push({
			type: "[",
			name: inner
		});
		else {
			let name = inner.slice(0, eq);
			let op = "=";
			const last = name.charAt(name.length - 1);
			if (last === "*" || last === "^" || last === "$" || last === "~" || last === "|") {
				op = last + "=";
				name = name.slice(0, -1);
			}
			parts.push({
				type: "[",
				name,
				value: inner.slice(eq + 1).replace(/['"]/g, ""),
				op
			});
		}
	} else parts.push({
		type: "",
		name: toLowerCase(match),
		value: match.toUpperCase()
	});
	return parts;
};
/**
* Checks if a node matches pre-parsed selector parts.
* @param node The `DOMNode` object to test against the selector.
* @param parts Pre-parsed selector parts.
* @returns `true` if the node matches the selector, `false` otherwise.
*/
const matchParts = (node, parts) => parts.every((part) => {
	switch (part.type) {
		case "#": return node.attributes.get("id") === part.value;
		case ".": {
			const classAttr = node.attributes.get("class");
			return classAttr ? (" " + classAttr + " ").includes(" " + part.value + " ") : false;
		}
		case "[": {
			const attrValue = node.attributes.get(part.name);
			if (attrValue === void 0) return false;
			if (part.value === void 0) return true;
			switch (part.op) {
				case "*=": return attrValue.includes(part.value);
				case "^=": return startsWith(attrValue, part.value);
				case "$=": return endsWith(attrValue, part.value);
				case "~=": return (" " + attrValue + " ").includes(" " + part.value + " ");
				case "|=": return attrValue === part.value || startsWith(attrValue, part.value + "-");
				default: return attrValue === part.value;
			}
		}
		default: return part.value === "*" ? node.nodeName.charCodeAt(0) !== 35 : node.nodeName === part.value;
	}
});
/**
* Checks if a node matches one or mode CSS selectors.
* @param node The `DOMNode` object to test against the selector.
* @param selector The CSS selector string.
* @returns `true` if the node matches the selector, `false` otherwise.
*/
const matchesSelector = (node, selector) => {
	return selectorCache.getMatchFunction(selector)(node);
};
// src/parts/prototype.ts
/**
* Block level elements, they start on their own line when serialized
* and they break the text flow when the text is rendered.
*/
const BLOCK_TAGS = /* @__PURE__ */ new Set([
	"ADDRESS",
	"ARTICLE",
	"ASIDE",
	"BLOCKQUOTE",
	"BODY",
	"CAPTION",
	"CENTER",
	"COLGROUP",
	"DETAILS",
	"DIALOG",
	"DD",
	"DIR",
	"DIV",
	"DL",
	"DT",
	"FIELDSET",
	"FIGCAPTION",
	"FIGURE",
	"FOOTER",
	"FORM",
	"FRAMESET",
	"H1",
	"H2",
	"H3",
	"H4",
	"H5",
	"H6",
	"HEAD",
	"HEADER",
	"HGROUP",
	"HR",
	"HTML",
	"LEGEND",
	"LI",
	"LISTING",
	"MAIN",
	"MENU",
	"NAV",
	"NOFRAMES",
	"OL",
	"P",
	"PLAINTEXT",
	"PRE",
	"SEARCH",
	"SECTION",
	"SUMMARY",
	"SCRIPT",
	"STYLE",
	"TABLE",
	"TBODY",
	"TD",
	"TEMPLATE",
	"TFOOT",
	"TH",
	"THEAD",
	"TR",
	"UL"
]);
/**
* Checks whether a node is a block level element.
* @param node The node to check.
* @returns `true` when the node is a block level element.
*/
const isBlockTag = (node) => isTag(node) && BLOCK_TAGS.has(node.nodeName);
/**
* Checks whether a node was parsed inside a preformatted element,
* the whitespace of such a node is meaningful.
* @param node The node to check.
* @returns `true` when the node is a preformatted element or a descendant of one.
*/
const isPreformatted = (node) => {
	let current = node;
	while (current) {
		if (isTag(current) && (current.nodeName === "PRE" || current.nodeName === "TEXTAREA")) return true;
		current = current.parentNode;
	}
	return false;
};
/**
* Collects all DOMNode descendants into the output array in document order.
* The walk is iterative, the depth of the tree cannot overflow the stack.
* @param node The node to collect from
* @param output Accumulator array
*/
const collectSubtree = (node, output) => {
	const stack = [];
	const { children } = node;
	for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
	while (stack.length) {
		const current = stack.pop();
		output.push(current);
		const currentChildren = current.children;
		for (let i = currentChildren.length - 1; i >= 0; i--) stack.push(currentChildren[i]);
	}
};
const PARENT = Symbol("parent");
const OWNER = Symbol("owner");
const REGISTRY = Symbol("registry");
const IS_ROOT = Symbol("root");
const TAG_NAME = Symbol("tagName");
const ATTRS = Symbol("attributes");
const parentNodeDescriptor = {
	enumerable: false,
	configurable: false,
	get() {
		return this[PARENT];
	}
};
const ownerDocumentDescriptor = {
	enumerable: false,
	configurable: false,
	get() {
		return this[OWNER];
	}
};
const textContentDescriptor = {
	enumerable: false,
	configurable: false,
	get() {
		return textContent(this);
	},
	set(newContent) {
		if (isTag(this)) {
			this.replaceChildren();
			this.appendChild(createBasicNode("#text", newContent));
		} else this.nodeValue = newContent;
	}
};
const idDescriptor = {
	enumerable: true,
	configurable: false,
	get() {
		return this.attributes.get("id") ?? "";
	}
};
const classNameDescriptor = {
	enumerable: true,
	configurable: false,
	get() {
		return this.attributes.get("class") ?? "";
	}
};
const tagNameDescriptor = {
	enumerable: true,
	configurable: false,
	get() {
		return this[TAG_NAME];
	}
};
const attributesDescriptor = {
	enumerable: true,
	configurable: false,
	get() {
		return this[ATTRS];
	}
};
const innerHTMLDescriptor = {
	enumerable: false,
	configurable: false,
	get() {
		return innerHTML(this);
	}
};
const innerTextDescriptor = {
	enumerable: false,
	configurable: false,
	get() {
		return innerText(this, isPreformatted(this));
	}
};
const preformattedDescriptor = {
	enumerable: false,
	configurable: false,
	get() {
		return isPreformatted(this);
	}
};
const outerHTMLDescriptor = {
	enumerable: false,
	configurable: false,
	get() {
		return outerHTML(this);
	}
};
function hasAttribute(attrName) {
	return this.attributes.has(attrName);
}
function getAttribute(attrName) {
	return this.attributes.get(attrName) ?? null;
}
function setAttribute(attrName, attrValue) {
	this.attributes.set(attrName, attrValue);
}
function removeAttribute(attrName) {
	this.attributes.delete(attrName);
}
function hasAttributeNS(_namespace, attrName) {
	return this.attributes.has(attrName);
}
function getAttributeNS(_namespace, attrName) {
	return this.attributes.get(attrName) ?? null;
}
function setAttributeNS(_namespace, attrName, attrValue) {
	this.attributes.set(attrName, attrValue);
}
function removeAttributeNS(_namespace, attrName) {
	this.attributes.delete(attrName);
}
function closest(selector) {
	if (!selector) throw new Error("DomError: selector must be a string");
	if (this.matches(selector)) return this;
	let currentParent = this.parentNode;
	while (currentParent && currentParent.nodeName !== "#document") {
		if (currentParent.matches(selector)) return currentParent;
		currentParent = currentParent.parentNode;
	}
	return null;
}
function removeNode() {
	this.parentNode.removeChild(this);
}
function beforeNode(...nodes) {
	const parent = this.parentNode;
	const ownerDocument = registryOf(this);
	const validNodes = nodes.map(convertToNode).filter(isNode);
	const index = parent.childNodes.indexOf(this);
	if (index > -1) {
		parent.childNodes.splice(index, 0, ...validNodes);
		validNodes.forEach((n, i) => {
			if (isTag(n)) {
				const childIndex = parent.children.indexOf(this);
				parent.children.splice(childIndex + i, 0, n);
				ownerDocument?.register(n);
			}
			setupChildNode(n, parent, ownerDocument);
		});
	}
}
function afterNode(...nodes) {
	const parent = this.parentNode;
	const ownerDocument = registryOf(this);
	const validNodes = nodes.map(convertToNode).filter(isNode);
	const index = parent.childNodes.indexOf(this);
	if (index > -1) {
		parent.childNodes.splice(index + 1, 0, ...validNodes);
		validNodes.forEach((n, i) => {
			if (isTag(n)) {
				const childIndex = parent.children.indexOf(this);
				parent.children.splice(childIndex + 1 + i, 0, n);
				ownerDocument?.register(n);
			}
			setupChildNode(n, parent, ownerDocument);
		});
	}
}
const isRootNode = (node) => node[IS_ROOT] === true;
const registryOf = (node) => isRootNode(node) ? node : node[REGISTRY];
/**
* Returns the flat list of element descendants for a root or element node.
* @param node The node to query
* @returns Element list
*/
const queryAll = (node) => {
	if (isRootNode(node)) return node.all;
	const output = [];
	collectSubtree(node, output);
	return output;
};
function appendChild(child) {
	if (!isNode(child)) throw new Error(`${DOM_ERROR} Invalid node.`);
	const registry = registryOf(this);
	const ownerDocument = isRootNode(this) ? void 0 : registry;
	this.childNodes.push(child);
	if (isTag(child)) {
		this.children.push(child);
		registry?.register(child);
	}
	setupChildNode(child, this, ownerDocument);
}
function append(...nodes) {
	for (let i = 0; i < nodes.length; i++) this.appendChild(nodes[i]);
}
function cleanup() {
	this.children.length = 0;
	this.childNodes.length = 0;
}
function contains(childNode) {
	if (!childNode || !isTag(childNode)) throw new Error("DomError: the childNode parameter must be a valid DOMNode");
	if (this.children.includes(childNode)) return true;
	let currentParent = childNode.parentNode;
	while (currentParent) {
		if (currentParent === this) return true;
		currentParent = currentParent.parentNode;
	}
	return false;
}
function removeChild(childNode) {
	if (!childNode || !isNode(childNode)) throw new Error("DomError: the childNode parameter must be a valid ChildNode");
	if (isTag(childNode)) {
		const idx = this.children.indexOf(childNode);
		if (idx > -1) this.children.splice(idx, 1);
		deregisterSubtree(childNode, registryOf(this));
	}
	const idx = this.childNodes.indexOf(childNode);
	if (idx > -1) this.childNodes.splice(idx, 1);
}
function replaceChildren(...newChildren) {
	const registry = registryOf(this);
	for (let i = 0; i < this.childNodes.length; i++) deregisterSubtree(this.childNodes[i], registry);
	this.childNodes.length = 0;
	this.children.length = 0;
	this.append(...newChildren);
}
function querySelector(selector) {
	const match = selectorCache.getMatchFunction(selector);
	return queryAll(this).find((n) => match(n)) ?? null;
}
function querySelectorAll(selector) {
	const match = selectorCache.getMatchFunction(selector);
	return queryAll(this).filter((n) => match(n));
}
function getElementsByTagName(tagName) {
	const all = queryAll(this);
	if (tagName === "*") return all;
	const queryUpper = toUpperCase(tagName);
	return all.filter((n) => n.nodeName === queryUpper);
}
function getElementsByClassName(className) {
	const q = " " + className + " ";
	return queryAll(this).filter((n) => {
		const classAttr = n.attributes.get("class");
		return classAttr ? (" " + classAttr + " ").includes(q) : false;
	});
}
function matches(selector) {
	return matchesSelector(this, selector);
}
function createElementNS(_ns, tagName, first, ...rest) {
	return createElement.call(this, tagName, first, ...rest);
}
function createComment(content) {
	return createBasicNode("#comment", content);
}
function createTextNode(content) {
	return createBasicNode("#text", content);
}
function getElementById(id) {
	return this.all.find((n) => n.attributes.get("id") === id) ?? null;
}
function registerChild(child) {
	this.all.push(child);
}
function deregisterChild(child) {
	const idx = this.all.indexOf(child);
	if (idx > -1) this.all.splice(idx, 1);
}
const treeProto = {
	appendChild,
	append,
	cleanup,
	contains,
	removeChild,
	replaceChildren,
	querySelector,
	querySelectorAll,
	getElementsByTagName,
	getElementsByClassName
};
const elementProto = Object.assign(Object.create(treeProto), {
	matches,
	hasAttribute,
	getAttribute,
	setAttribute,
	removeAttribute,
	hasAttributeNS,
	getAttributeNS,
	setAttributeNS,
	removeAttributeNS,
	closest,
	remove: removeNode,
	before: beforeNode,
	after: afterNode
});
Object.defineProperties(elementProto, {
	textContent: textContentDescriptor,
	parentNode: parentNodeDescriptor,
	parentElement: parentNodeDescriptor,
	ownerDocument: ownerDocumentDescriptor,
	innerHTML: innerHTMLDescriptor,
	innerText: innerTextDescriptor,
	outerHTML: outerHTMLDescriptor,
	preformatted: preformattedDescriptor
});
const textProto = Object.assign(Object.create(null), {
	remove: removeNode,
	before: beforeNode,
	after: afterNode
});
Object.defineProperties(textProto, {
	textContent: textContentDescriptor,
	parentNode: parentNodeDescriptor,
	parentElement: parentNodeDescriptor,
	ownerDocument: ownerDocumentDescriptor,
	preformatted: preformattedDescriptor
});
const documentElementDescriptor = {
	enumerable: true,
	configurable: false,
	get() {
		return this.children.find((n) => n.nodeName === "HTML");
	}
};
const headDescriptor = {
	enumerable: true,
	configurable: false,
	get() {
		return this.children.find((n) => n.nodeName === "HTML")?.children.find((n) => n.nodeName === "HEAD");
	}
};
const bodyDescriptor = {
	enumerable: true,
	configurable: false,
	get() {
		return this.children.find((n) => n.nodeName === "HTML")?.children.find((n) => n.nodeName === "BODY");
	}
};
/**
* Removes a node and all of its element descendants from the document's flat
* registry. Text/comment nodes are never registered, so they are ignored.
* @param child The removed node
* @param ownerDocument The root node whose registry should be cleaned up
*/
const deregisterSubtree = (child, ownerDocument) => {
	if (!isTag(child) || !ownerDocument) return;
	const subtree = [child];
	collectSubtree(child, subtree);
	for (let i = 0; i < subtree.length; i++) {
		subtree[i].cleanup();
		ownerDocument.deregister(subtree[i]);
	}
};
const textContent = (node) => {
	const parts = [];
	const stack = [{
		kind: "node",
		node
	}];
	while (stack.length) {
		const task = stack.pop();
		if (task.kind === "raw") {
			parts.push(task.value);
			continue;
		}
		const current = task.node;
		if (!isTag(current)) {
			parts.push(current.nodeValue);
			continue;
		}
		if (current.nodeName === "BR") {
			parts.push("\n");
			continue;
		}
		const { childNodes } = current;
		if (!childNodes.length) continue;
		const sequence = [];
		let previousBlock = false;
		let first = true;
		for (let i = 0; i < childNodes.length; i++) {
			const child = childNodes[i];
			if (child.nodeName === "#comment") continue;
			const block = isBlockTag(child);
			if (!first && (previousBlock || block)) sequence.push({
				kind: "raw",
				value: "\n"
			});
			sequence.push({
				kind: "node",
				node: child
			});
			previousBlock = block;
			first = false;
		}
		for (let i = sequence.length - 1; i >= 0; i--) stack.push(sequence[i]);
	}
	return parts.join("");
};
/**
* Collapses whitespace runs into a single space.
* @param text The text to collapse.
* @returns The collapsed text.
*/
const collapseWhitespace = (text) => text.replace(/\s+/g, " ");
/**
* Removes the trailing horizontal whitespace of the last line.
* @param text The text to trim.
* @returns The trimmed text.
*/
const trimLineEnd = (text) => text.replace(/[^\S\n]+$/, "");
const innerText = (node, preserve) => {
	const rootKeep = preserve || node.nodeName === "PRE" || node.nodeName === "TEXTAREA";
	let output = "";
	const stack = [{
		kind: "node",
		node,
		preserve
	}];
	while (stack.length) {
		const task = stack.pop();
		if (task.kind === "sep") {
			output = trimLineEnd(output);
			if (output && !output.endsWith("\n")) output += "\n";
			continue;
		}
		if (task.kind === "trim") {
			output = trimLineEnd(output);
			continue;
		}
		if (task.kind === "text") {
			const text = task.keep ? task.value : collapseWhitespace(task.value);
			output += !task.keep && (!output || output.endsWith("\n")) ? text.replace(/^\s+/, "") : text;
			continue;
		}
		const { childNodes, nodeName } = task.node;
		if (nodeName === "SCRIPT" || nodeName === "STYLE") continue;
		if (nodeName === "BR") {
			output += "\n";
			continue;
		}
		if (!childNodes.length) continue;
		const keep = task.preserve || nodeName === "PRE" || nodeName === "TEXTAREA";
		const sequence = [];
		let previousBlock = false;
		let first = true;
		for (let i = 0; i < childNodes.length; i++) {
			const child = childNodes[i];
			if (child.nodeName === "#comment") continue;
			if (isTag(child) && (child.nodeName === "SCRIPT" || child.nodeName === "STYLE")) continue;
			const block = isBlockTag(child);
			if (!keep && !first && (previousBlock || block)) sequence.push({ kind: "sep" });
			if (!isTag(child)) sequence.push({
				kind: "text",
				value: child.nodeValue,
				keep
			});
			else sequence.push({
				kind: "node",
				node: child,
				preserve: keep
			});
			previousBlock = block;
			first = false;
		}
		if (!keep) sequence.push({ kind: "trim" });
		for (let i = sequence.length - 1; i >= 0; i--) stack.push(sequence[i]);
	}
	return rootKeep ? output : trimLineEnd(output);
};
/**
* Escapes the quote of an attribute value, so a value can never break out of
* the attribute when the node is serialized. The other characters are kept
* as they are, the parser does not decode entities and the serialized output
* passes them through.
* @param value The attribute value.
* @returns The escaped value.
*/
const escapeAttribute = (value) => value.includes("\"") ? value.replace(/"/g, "&quot;") : value;
/**
* Escapes the "<" of a text node, so a text node can never be re-parsed as a
* tag when the node is serialized. The content of script and style elements
* is raw text and is not escaped.
* @param value The text content.
* @returns The escaped text.
*/
const escapeText = (value) => value.includes("<") ? value.replace(/</g, "&lt;") : value;
const serialize = (initial) => {
	const parts = [];
	const stack = [initial];
	while (stack.length) {
		const task = stack.pop();
		if (task.kind === "raw") {
			parts.push(task.value);
			continue;
		}
		if (task.kind === "children") {
			const { node, depth } = task;
			const { childNodes } = node;
			const rawText = node.nodeName === "SCRIPT" || node.nodeName === "STYLE";
			const sequence = [];
			let previousBlock = false;
			let first = true;
			for (let i = 0; i < childNodes.length; i++) {
				const child = childNodes[i];
				if (child.nodeName === "#comment") continue;
				const block = isBlockTag(child);
				if (!first && (previousBlock || block)) sequence.push({
					kind: "raw",
					value: "\n"
				});
				if (isTag(child)) sequence.push({
					kind: "node",
					node: child,
					depth,
					indented: block
				});
				else sequence.push({
					kind: "raw",
					value: rawText ? child.nodeValue : escapeText(child.nodeValue)
				});
				previousBlock = block;
				first = false;
			}
			for (let i = sequence.length - 1; i >= 0; i--) stack.push(sequence[i]);
			continue;
		}
		const { node, depth, indented } = task;
		const { attributes, tagName, childNodes } = node;
		const space = indented && depth ? "  ".repeat(depth) : "";
		const isSelfClosing = selfClosingTags.has(tagName);
		let visibleCount = 0;
		let hasBlockChild = false;
		for (let i = 0; i < childNodes.length; i++) {
			const child = childNodes[i];
			if (child.nodeName !== "#comment") {
				visibleCount++;
				if (isBlockTag(child)) hasBlockChild = true;
			}
		}
		let attrStr = "";
		for (const [key, val] of attributes) attrStr += ` ${key}="${escapeAttribute(trim(val))}"`;
		const sequence = [{
			kind: "raw",
			value: `${space}<${tagName}${attrStr}${isSelfClosing ? " /" : ""}>`
		}];
		if (visibleCount) {
			if (hasBlockChild) sequence.push({
				kind: "raw",
				value: "\n"
			});
			sequence.push({
				kind: "children",
				node,
				depth: depth + 1
			});
			if (hasBlockChild) sequence.push({
				kind: "raw",
				value: `\n${space}`
			});
		}
		sequence.push({
			kind: "raw",
			value: !isSelfClosing ? `</${tagName}>` : ""
		});
		for (let i = sequence.length - 1; i >= 0; i--) stack.push(sequence[i]);
	}
	return parts.join("");
};
/**
* Generates HTML string for node's children
* @param node The node whose children to stringify
* @param depth Current indentation depth
* @returns innerHTML string
*/
const innerHTML = (node, depth = 0) => serialize({
	kind: "children",
	node,
	depth
});
/**
* Generates HTML string for a node including its opening/closing tags
* @param node The node to stringify
* @param depth Current indentation depth
* @returns outerHTML string
*/
const outerHTML = (node, depth = 0, indented = true) => serialize({
	kind: "node",
	node,
	depth,
	indented
});
/**
* Creates a basic text or comment node.
* @param nodeName The node name ("#text" or "#comment").
* @param text The text content of the node.
* @returns A TextNode or CommentNode object.
*/
function createBasicNode(nodeName, text) {
	const node = Object.create(textProto);
	node.nodeName = nodeName;
	node.nodeValue = text;
	return node;
}
function setupChildNode(child, parent, ownerDocument) {
	const state = child;
	state[PARENT] = parent;
	state[OWNER] = ownerDocument;
	if (state[REGISTRY] === void 0 && ownerDocument) state[REGISTRY] = ownerDocument;
}
/**
* Creates a DOM-like Node (`DOMNode` or `RootNode`) with DOM API properties and methods.
* This function extends the basic `NodeLike` from **Parser** by adding DOM-specific
* properties and methods, as well as applying filters based on the provided configuration.
*
* @param this - The `RootNode` when creating a `DOMNode`, or `null` otherwise (in non-strict mode)
* @param nodeName The tag name of the node to create (or '#document' for the root).
* @param childNodes Optional child nodes to append to the created node.
* @returns An extended `DOMNode` or `RootNode` object with DOM API.
*/
function createNode(nodeName, ...childNodes) {
	const nodeIsRoot = nodeName === "#document";
	const ownerDocument = this && this.nodeName === "#document" ? this : void 0;
	const node = Object.create(nodeIsRoot ? treeProto : elementProto);
	node.nodeName = nodeName;
	node.childNodes = [];
	node.children = [];
	node[IS_ROOT] = nodeIsRoot;
	node[OWNER] = ownerDocument;
	node[REGISTRY] = nodeIsRoot ? node : ownerDocument;
	if (nodeIsRoot) {
		const root = node;
		root.all = [];
		root.createElement = createElement;
		root.createElementNS = createElementNS;
		root.createComment = createComment;
		root.createTextNode = createTextNode;
		root.getElementById = getElementById;
		defineProperties(root, {
			documentElement: documentElementDescriptor,
			head: headDescriptor,
			body: bodyDescriptor,
			register: {
				enumerable: false,
				value: registerChild
			},
			deregister: {
				enumerable: false,
				value: deregisterChild
			}
		});
	}
	if (childNodes?.length) node.append(...childNodes);
	return node;
}
const convertToNode = (n) => {
	if (isPrimitive(n)) {
		const s = String(n);
		if (s.startsWith("<!--")) return createBasicNode("#comment", s);
		return createBasicNode("#text", s);
	}
	return n;
};
/**
* Creates a new `Element` like node
* @param this The RootNode instance
* @param tagName Tag name for the element
* @param first Optional attributes or first child
* @param args Additional child nodes
* @returns New element node
*/
function createElement(tagName, first, ...args) {
	const childNodes = [];
	let attributes = /* @__PURE__ */ new Map();
	if (first) {
		if (isObj(first) && !isNode(first)) {
			const source = first;
			const keys = Object.keys(source);
			for (let i = 0; i < keys.length; i++) attributes.set(keys[i], source[keys[i]]);
		} else childNodes.push(convertToNode(first));
	}
	for (let i = 0; i < args.length; i++) {
		const child = convertToNode(args[i]);
		if (isNode(child)) childNodes.push(child);
	}
	const node = createNode.call(this, toUpperCase(tagName), ...childNodes);
	node[TAG_NAME] = tagName;
	node[ATTRS] = attributes;
	const charset = attributes.get("charset");
	if (tagName === "meta" && charset) this.charset = toUpperCase(charset);
	defineProperty(node, "tagName", tagNameDescriptor);
	defineProperty(node, "attributes", attributesDescriptor);
	defineProperty(node, "id", idDescriptor);
	defineProperty(node, "className", classNameDescriptor);
	return node;
}
/**
* Creates a new `Document` like root node.
*
* @returns a new root node
*/
const createDocument = () => createNode.call(null, "#document");
// src/parts/parser.ts
/**
* **Parser**
*
* A tiny yet very fast and powerful parser that takes a string of HTML
* and returns a DOM tree representation. In benchmarks it shows up to
* 60x faster performance when compared to jsdom.
*
* @example
* ```ts
* const { root, components, tags } = Parser().parseFromString("<h1>Title</h1>");
* // > "root" is a RootLike node,
* // > "components" is an array of component names,
* // > "tags" is an array of tag names.
* ```
*
* @returns The result of the parser.
*/
function Parser(options = {}) {
	const { decodeEntities = false, preserveWhitespace = false } = options;
	return { parseFromString(htmlString) {
		const root = {
			nodeName: "#document",
			children: []
		};
		if (!htmlString) return {
			root,
			tags: [],
			components: []
		};
		const stack = [root];
		const components = /* @__PURE__ */ new Set();
		const tags = /* @__PURE__ */ new Set();
		const tokens = tokenize(htmlString, {
			decodeEntities,
			preserveWhitespace
		});
		const tLen = tokens.length;
		for (let i = 0; i < tLen; i += 1) {
			const { tokenType, value, isSC } = tokens[i];
			const currentParent = stack[stack.length - 1];
			if (tokenType === "doctype") continue;
			if (tokenType === "text" || tokenType === "comment") {
				if (!value) continue;
				currentParent.children.push({
					nodeName: `#${tokenType}`,
					nodeValue: value
				});
				continue;
			}
			const isClosing = value.startsWith("/");
			const tagName = getTagName(isClosing ? value.slice(1) : value, true);
			if (!tagName) continue;
			const { lower: tagNameLower, upper: nodeName, component } = getTagCase(tagName);
			const isSelfClosing = isSC || selfClosingTags.has(tagNameLower);
			(component ? components : tags).add(tagName);
			if (!isClosing) {
				const node = {
					tagName,
					nodeName,
					attributes: getBaseAttributes(value, decodeEntities),
					children: []
				};
				currentParent.children.push(node);
				if (!isSelfClosing) stack.push(node);
			} else if (!isSelfClosing && stack.length > 1) stack.pop();
		}
		return {
			root,
			components: Array.from(components),
			tags: Array.from(tags)
		};
	} };
}
// src/parts/dom-parser.ts
/**
* The maximum number of repair warnings written to the console per parse,
* the remaining repairs are reported as a single summary line.
*/
const MAX_REPAIR_WARNINGS = 10;
/**
* Builds the console warning for a repair.
* @param repair The repair to describe.
* @returns The warning message.
*/
const repairMessage = (repair) => {
	switch (repair.type) {
		case "implicit-close": return `Implicitly closed <${repair.tag}>.`;
		case "discard-closer": return `Discarded closing tag </${repair.tag}>.`;
		case "unclosed-eof": return `Implicitly closed <${repair.tag}> at the end of the document.`;
		default: return "Discarded a tag without a name.";
	}
};
/**
* **DomParser**
*
* Unlike the basic **Parser**, **DomParser** creates a new `Document` like instance with DOM-like
* methods and properties and populates it with `Node` like objects resulted from the parsing
* of a given HTML markup.
*
* @example
* ```ts
* const config = {
*   // On creating new node callback function
*   onNodeCallback?: myFunction(node: DOMNode) => DOMNode | YOURNode,
*   // Common dangerous tags that could lead to XSS attacks
*   filterTags: [
*     "script", "style", "iframe", "object", "embed", "base", "form",
*     "input", "button", "textarea", "select", "option"
*   ],
*   // Unsafe attributes that could lead to XSS attacks
*   filterAttrs: [
*     "onerror", "onload", "onunload", "onclick", "ondblclick", "onmousedown",
*     "onmouseup", "onmouseover", "onmousemove", "onmouseout", "onkeydown",
*     "onkeypress", "onkeyup", "onchange", "onsubmit", "onreset", "onselect",
*     "onblur", "onfocus", "formaction", "href", "xlink:href", "action"
*   ]
* }
* const { root: doc, components, tags } =
*   DomParser.parseFromString("<!doctype html><html>This is starting html</html>", config);
* console.log(doc.documentElement.outerHTML);
* // > "<html>This is starting html</html>"
* ```
*
* @param startHTML Initial HTML content
* @param config the `Parser` options to apply to the parsing of the startHTML markup.
* @returns The `Document` like root node
*/
const DomParser = (config) => {
	if (config && !isObj(config)) throw new Error(`${DOM_ERROR} 1st parameter is not an object.`);
	let unsafeTags = /* @__PURE__ */ new Set();
	let unsafeTagDepth = 0;
	let unsafeAttrs = /* @__PURE__ */ new Set();
	const { filterTags, filterAttrs, onNodeCallback, lenient, onRepair, preserveWhitespace, decodeEntities } = config || {};
	if (filterTags?.length) unsafeTags = new Set(filterTags.map(toLowerCase));
	if (filterAttrs?.length) unsafeAttrs = new Set(filterAttrs.map(toLowerCase));
	const getAttrOptions = {
		unsafeAttrs,
		decodeEntities
	};
	return { parseFromString(htmlString) {
		if (htmlString && typeof htmlString !== "string") throw new Error(`${DOM_ERROR} 1st parameter is not a string.`);
		const root = createDocument();
		const repairs = [];
		unsafeTagDepth = 0;
		if (!htmlString) return {
			root,
			components: [],
			tags: [],
			repairs
		};
		const stack = [root];
		const tagStack = [];
		const tagDepths = [];
		const components = /* @__PURE__ */ new Set();
		const tags = /* @__PURE__ */ new Set();
		const tokens = tokenize(htmlString, {
			preserveWhitespace,
			decodeEntities
		});
		const tLen = tokens.length;
		let newNode;
		let warnings = 0;
		/**
		* Closes the open tags down to and including the tag at the given index.
		* @param index The index of the tag to close in the tag stack.
		*/
		const closeTags = (index) => {
			const depth = tagDepths[index];
			while (stack.length > depth) stack.pop();
			for (let d = tagStack.length - 1; d >= index; d -= 1) if (unsafeTags.has(tagStack[d])) unsafeTagDepth -= 1;
			tagStack.length = index;
			tagDepths.length = index;
		};
		/**
		* Records a repair and reports it to the console or the repair callback.
		* @param type The repair type.
		* @param tag The affected tag name, always lowercase.
		*/
		const report = (type, tag) => {
			const repair = {
				type,
				tag: toLowerCase(tag)
			};
			repairs.push(repair);
			if (onRepair) {
				onRepair(repair);
				return;
			}
			if (warnings < MAX_REPAIR_WARNINGS) {
				warnings++;
				console.warn(`[domparser] ${repairMessage(repair)}`);
			}
		};
		for (let i = 0; i < tLen; i += 1) {
			const { tokenType, value, isSC } = tokens[i];
			if (tokenType === "doctype") {
				root.doctype = `<${value}>`;
				continue;
			}
			if (!value && (tokenType === "text" || tokenType === "comment")) continue;
			const currentParent = stack[stack.length - 1];
			const isTagToken = tokenType === "tag";
			const isClosing = isTagToken && startsWith(value, "/");
			const tagName = isTagToken ? getTagName(isClosing ? value.slice(1) : value, true) : "";
			if (isTagToken && !tagName) {
				if (!lenient) throw new Error(`${DOM_ERROR} Invalid tag name.`);
				report("invalid-tag", value);
				continue;
			}
			const { lower: tagNameLower, component } = getTagCase(tagName);
			const isSelfClosing = isSC || selfClosingTags.has(tagNameLower);
			const isUnsafe = unsafeTags.has(tagNameLower);
			if (tokenType === "tag" && !isSelfClosing) {
				if (!isClosing) {
					tagStack.push(tagNameLower);
					tagDepths.push(stack.length);
					if (isUnsafe) unsafeTagDepth += 1;
				} else {
					const topTag = tagStack[tagStack.length - 1];
					if (topTag === tagNameLower) closeTags(tagStack.length - 1);
					else if (lenient) {
						const matchIndex = tagStack.lastIndexOf(tagNameLower);
						if (matchIndex === -1) {
							report("discard-closer", tagNameLower);
							continue;
						}
						for (let d = tagStack.length - 1; d > matchIndex; d -= 1) report("implicit-close", tagStack[d]);
						closeTags(matchIndex);
					} else if (topTag === void 0) throw new Error(`${DOM_ERROR} Mismatched closing tag: </${tagName}>. No open tag found.`);
					else throw new Error(`${DOM_ERROR} Mismatched closing tag: </${tagName}>. Expected closing tag for <${topTag}>.`);
				}
			}
			if (isUnsafe) continue;
			if (unsafeTagDepth > 0) continue;
			if (tokenType === "text" || tokenType === "comment") {
				newNode = createBasicNode(`#${tokenType}`, value);
				currentParent.append(newNode);
				continue;
			}
			(component ? components : tags).add(tagName);
			if (!isClosing) {
				const attributes = getAttributes(value, getAttrOptions);
				newNode = createElement.call(root, tagName, attributes);
				currentParent.append(newNode);
				if (onNodeCallback) onNodeCallback(newNode, currentParent, root);
				const charset = attributes?.charset;
				if (tagName === "meta" && charset) root.charset = toUpperCase(charset);
				if (!isSelfClosing) stack.push(newNode);
			}
		}
		if (tagStack.length > 0) {
			if (!lenient) {
				const unclosedTag = tagStack[tagStack.length - 1];
				throw new Error(`${DOM_ERROR} Unclosed tag: <${unclosedTag}>.`);
			}
			for (let d = tagStack.length - 1; d >= 0; d -= 1) report("unclosed-eof", tagStack[d]);
			tagStack.length = 0;
			tagDepths.length = 0;
		}
		if (!onRepair && repairs.length > MAX_REPAIR_WARNINGS) console.warn(`[domparser] ${repairs.length - MAX_REPAIR_WARNINGS} further repair(s) were suppressed.`);
		return {
			root,
			components: Array.from(components),
			tags: Array.from(tags),
			repairs
		};
	} };
};
// src/index.ts
const version = "0.3.3";
export { ATTR_REGEX, DOM_ERROR, DomParser, Parser, charCodeAt, createBasicNode, createDocument, createElement, createNode, decodeEntities, defineProperties, defineProperty, endsWith, escape, fromCharCode, getAttributes, getBaseAttributes, getTagCase, getTagName, isNode, isObj, isPrimitive, isRoot, isTag, matchesSelector, selectorCache, selfClosingTags, startsWith, toLowerCase, toUpperCase, tokenize, trim, version };

//# sourceMappingURL=index.mjs.map