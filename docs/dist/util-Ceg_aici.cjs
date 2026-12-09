// src/parts/util.ts
const ATTR_REGEX = /([^\s=]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?/g;
/** The named XML entities, the map has no prototype. */
const NAMED_ENTITIES = Object.assign(Object.create(null), {
  amp: "&",
  apos: "'",
  gt: ">",
  lt: "<",
  quot: '"',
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
      const code =
        body[1] === "x" || body[1] === "X"
          ? Number.parseInt(body.slice(2), 16)
          : Number.parseInt(body.slice(1), 10);
      decoded =
        code === 0 || (code >= 55296 && code <= 57343) || code > 1114111
          ? "�"
          : String.fromCodePoint(code);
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
for (const code of [9, 10, 11, 12, 13, 32, 160]) WS_TABLE[code] = 1;
const isWhitespace = (code) => {
  if (code < 256) return WS_TABLE[code] === 1;
  return (
    code === 5760 ||
    (code >= 8192 && code <= 8202) ||
    code === 8232 ||
    code === 8233 ||
    code === 8239 ||
    code === 8287 ||
    code === 12288 ||
    code === 65279
  );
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
      component:
        tagName.length > 0 && (tagName[0] === toUpperCase(tagName[0]) || tagName.includes("-")),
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
  "polyline",
]);
const ESCAPE_MAP = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#039;",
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
const isSameLetter = (code, expected) =>
  code === expected || (expected >= 97 && expected <= 122 && code === expected - 32);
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
  for (let i = 0; i < name.length; i++)
    if (!isSameLetter(html.charCodeAt(index + 2 + i), name.charCodeAt(i))) return false;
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
  for (let i = 0; i < name.length; i++)
    if (!isSameLetter(token.charCodeAt(offset + i), name.charCodeAt(i))) return false;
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
    if (isWhitespace(code) || (stopAtSlash && (code === 47 || code === 62)))
      return token.slice(0, i);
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
  const {
    maxScriptSize = DEFAULT_MAX_SCRIPT_SIZE,
    chunkSize = DEFAULT_CHUNK_SIZE,
    preserveWhitespace = false,
    decodeEntities: decode = false,
  } = options;
  const maybeDecode = (value) => (decode ? decodeEntities(value) : value);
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
              isSC: false,
            });
          }
          tokens.push({
            tokenType: "tag",
            value: html.slice(i + 1, i + scriptEndTag.length + 2),
            isSC: false,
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
        if (
          (COM_TYPE === 1
            ? char === 93 && html.charCodeAt(i - 1) === 93
            : char === 45 && html.charCodeAt(i - 1) === 45) &&
          html.charCodeAt(i + 1) === 62
        ) {
          const token = html.slice(tokenStart, i + 1);
          const tokenValue = COM_TYPE === 1 ? escape(token) : token;
          tokens.push({
            tokenType: "comment",
            value: `<${tokenValue.trim()}>`,
            isSC: false,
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
        if (value || preserveWhitespace)
          tokens.push({
            tokenType: "text",
            value: maybeDecode(inPre || preserveWhitespace ? token : value),
            isSC: false,
          });
        const commentStart = html.startsWith("!--", i + 1)
          ? "!--"
          : html.startsWith("![CDATA[", i + 1)
            ? "![CDATA["
            : "";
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
            isSC,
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
  const tail = inStyleScript
    ? len - scriptStart < maxScriptSize
      ? html.slice(scriptStart)
      : ""
    : inTag && inQuote
      ? ""
      : html.slice(tokenStart);
  const lastToken = preserveWhitespace ? tail : trim(tail);
  if (lastToken)
    tokens.push({
      tokenType: "text",
      value: inStyleScript ? lastToken : maybeDecode(lastToken),
      isSC: false,
    });
  return tokens;
};
Object.defineProperty(exports, "ATTR_REGEX", {
  enumerable: true,
  get: function () {
    return ATTR_REGEX;
  },
});
Object.defineProperty(exports, "DOM_ERROR", {
  enumerable: true,
  get: function () {
    return DOM_ERROR;
  },
});
Object.defineProperty(exports, "charCodeAt", {
  enumerable: true,
  get: function () {
    return charCodeAt;
  },
});
Object.defineProperty(exports, "decodeEntities", {
  enumerable: true,
  get: function () {
    return decodeEntities;
  },
});
Object.defineProperty(exports, "defineProperties", {
  enumerable: true,
  get: function () {
    return defineProperties;
  },
});
Object.defineProperty(exports, "defineProperty", {
  enumerable: true,
  get: function () {
    return defineProperty;
  },
});
Object.defineProperty(exports, "endsWith", {
  enumerable: true,
  get: function () {
    return endsWith;
  },
});
Object.defineProperty(exports, "escape", {
  enumerable: true,
  get: function () {
    return escape;
  },
});
Object.defineProperty(exports, "fromCharCode", {
  enumerable: true,
  get: function () {
    return fromCharCode;
  },
});
Object.defineProperty(exports, "getAttributes", {
  enumerable: true,
  get: function () {
    return getAttributes;
  },
});
Object.defineProperty(exports, "getBaseAttributes", {
  enumerable: true,
  get: function () {
    return getBaseAttributes;
  },
});
Object.defineProperty(exports, "getTagCase", {
  enumerable: true,
  get: function () {
    return getTagCase;
  },
});
Object.defineProperty(exports, "getTagName", {
  enumerable: true,
  get: function () {
    return getTagName;
  },
});
Object.defineProperty(exports, "isNode", {
  enumerable: true,
  get: function () {
    return isNode;
  },
});
Object.defineProperty(exports, "isObj", {
  enumerable: true,
  get: function () {
    return isObj;
  },
});
Object.defineProperty(exports, "isPrimitive", {
  enumerable: true,
  get: function () {
    return isPrimitive;
  },
});
Object.defineProperty(exports, "isRoot", {
  enumerable: true,
  get: function () {
    return isRoot;
  },
});
Object.defineProperty(exports, "isTag", {
  enumerable: true,
  get: function () {
    return isTag;
  },
});
Object.defineProperty(exports, "selfClosingTags", {
  enumerable: true,
  get: function () {
    return selfClosingTags;
  },
});
Object.defineProperty(exports, "startsWith", {
  enumerable: true,
  get: function () {
    return startsWith;
  },
});
Object.defineProperty(exports, "toLowerCase", {
  enumerable: true,
  get: function () {
    return toLowerCase;
  },
});
Object.defineProperty(exports, "toUpperCase", {
  enumerable: true,
  get: function () {
    return toUpperCase;
  },
});
Object.defineProperty(exports, "tokenize", {
  enumerable: true,
  get: function () {
    return tokenize;
  },
});
Object.defineProperty(exports, "trim", {
  enumerable: true,
  get: function () {
    return trim;
  },
});

//# sourceMappingURL=util-Ceg_aici.cjs.map
