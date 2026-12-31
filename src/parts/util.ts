// util.ts
import type {
  ChildLike,
  ChildNode,
  DOMNode,
  GetAttributesOptions,
  HTMLToken,
  NodeLike,
  NodeLikeAttributes,
  RootLike,
  RootNode,
  TokenizerOptions,
} from "./types.d.ts";

// general utils

export const ATTR_REGEX = /([^\s=]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?/g;

/** The named XML entities, the map has no prototype. */
const NAMED_ENTITIES: Record<string, string> = Object.assign(Object.create(null), {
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
export const decodeEntities = (value: string): string => {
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
    let decoded: string | undefined;
    if (body.charCodeAt(0) === 35) {
      // 0x23 | "#"
      if (!NUMERIC_ENTITY_RE.test(body)) {
        index = value.indexOf("&", index + 1);
        continue;
      }
      const code =
        body[1] === "x" || body[1] === "X"
          ? Number.parseInt(body.slice(2), 16)
          : Number.parseInt(body.slice(1), 10);
      decoded =
        code === 0 || (code >= 0xd800 && code <= 0xdfff) || code > 0x10ffff
          ? "�"
          : String.fromCodePoint(code);
    } else {
      decoded = NAMED_ENTITIES[body];
    }
    if (decoded === undefined) {
      index = value.indexOf("&", index + 1);
      continue;
    }
    result += value.slice(last, index) + decoded;
    last = end + 1;
    index = value.indexOf("&", last);
  }
  return last === 0 ? value : result + value.slice(last);
};

const WS_TABLE = new Uint8Array(256);
for (const code of [9, 10, 11, 12, 13, 32, 0xa0]) WS_TABLE[code] = 1;

const isWhitespace = (code: number) => {
  if (code < 256) return WS_TABLE[code] === 1;
  return (
    code === 0x1680 ||
    (code >= 0x2000 && code <= 0x200a) ||
    code === 0x2028 ||
    code === 0x2029 ||
    code === 0x202f ||
    code === 0x205f ||
    code === 0x3000 ||
    code === 0xfeff
  );
};

/**
 * Get attributes from a string token and return an object
 * @param token the string token
 * @param decode Whether to decode the character references of the values
 * @returns the attributes object
 */
export const getBaseAttributes = (token: string, decode = false) => {
  const attrs: NodeLikeAttributes = {};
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
export const getAttributes = (
  tagStr: string,
  config?: Partial<GetAttributesOptions>,
): NodeLikeAttributes => {
  const { unsafeAttrs, decodeEntities: decode } = config || {};
  if (!unsafeAttrs || unsafeAttrs.size === 0) return getBaseAttributes(tagStr, decode);

  const baseAttrs = getBaseAttributes(tagStr, decode);
  const attrs: NodeLikeAttributes = {};

  for (const key in baseAttrs) {
    if (!unsafeAttrs.has(toLowerCase(key))) {
      attrs[key] = baseAttrs[key];
    }
  }

  return attrs;
};

/**
 * Converts a string to lowercase.
 * @param str The string to convert.
 * @returns The lowercase string.
 */
export const toLowerCase = (str: string): string => str.toLowerCase();

/**
 * Converts a string to uppercase.
 * @param str The string to convert.
 * @returns The uppercase string.
 */
export const toUpperCase = (str: string): string => str.toUpperCase();

/**
 * Cached case variants of a tag name.
 */
export type TagCase = {
  lower: string;
  upper: string;
  component: boolean;
};

const TAG_CASE_CACHE = new Map<string, TagCase>();
const TAG_CASE_CACHE_LIMIT = 512;

/**
 * Returns the cached case variants of a tag name.
 * The lower case name is used for the self closing tag lookup,
 * the upper case name is used as the node name and a tag name that
 * starts with an upper case letter or contains a dash is a component.
 * @param tagName The tag name.
 * @returns The cached case variants.
 */
export const getTagCase = (tagName: string): TagCase => {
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
export const startsWith = (str: string, prefix: string, position?: number): boolean =>
  str.startsWith(prefix, position);

/**
 * Checks if a string ends with a specified suffix.
 * @param str The string to check.
 * @param suffix The suffix to search for.
 * @param position The position to start looking from.
 * @returns `true` if the string ends with the suffix, `false` otherwise.
 */
export const endsWith = (str: string, suffix: string, position?: number): boolean =>
  str.endsWith(suffix, position);

/**
 * Creates a string from a character code.
 * @param char The character code.
 * @returns The string representation of the character code.
 */
export const fromCharCode = (char: number): string => String.fromCharCode(char);

/**
 * Returns the character code at a specific index in a string.
 * @param str The string to check.
 * @param index The index of the character to get the code for.
 * @returns The character code at the specified index.
 */
export const charCodeAt = (str: string, index: number): number => str.charCodeAt(index);

/**
 * Defines a property on an object.
 * @param obj The object to define the property on.
 * @param propName The name of the property.
 * @param desc The property descriptor.
 * @returns The object after defining the property.
 */
export const defineProperty = <T extends Record<string, unknown>>(
  obj: T,
  propName: PropertyKey,
  desc: PropertyDescriptor,
): T => Object.defineProperty(obj, propName, desc);

/**
 * Defines multiple properties on an object.
 * @param obj The object to define properties on.
 * @param props An object where keys are property names and values are property descriptors.
 * @returns The object after defining the properties.
 */
export const defineProperties = <T extends Record<string, unknown>>(
  obj: T,
  props: Record<PropertyKey, PropertyDescriptor>,
): T => Object.defineProperties(obj, props);

// Type guards

/**
 * Checks if a node is an object.
 * @param node The object to check.
 * @returns `true` if the node is an object, `false` otherwise.
 */
export const isObj = (node: unknown) =>
  node !== null && node !== undefined && typeof node === "object";

/**
 * Checks if a node is a root object (`RootNode` or `RootLike`).
 * @param node The object to check.
 * @returns `true` if the node is an object, `false` otherwise.
 */
export const isRoot = (
  node: RootLike | RootNode | ChildLike | ChildNode,
): node is RootLike | RootNode =>
  isObj(node) && isNode(node as unknown as ChildLike) && node.nodeName === "#document";

/**
 * Checks if a node is a tag node (`NodeLike` or `DOMNode`).
 * @param node The node to check.
 * @returns `true` if the node is a tag node, `false` otherwise.
 */
export const isTag = (node: ChildLike | ChildNode): node is NodeLike | DOMNode =>
  isObj(node) && "tagName" in node;

/**
 * Checks if a node is a root node (`RootLike` or `RootNode`),
 * a tag node (`NodeLike` or `DOMNode`), a comment node
 * (`CommentLike` or `CommentNode`) or text node (`TextLike` or `TextNode`).
 * @param node The node to check.
 * @returns `true` if the node is a tag node, `false` otherwise.
 */
export const isNode = (
  node: ChildLike | ChildNode | RootLike | RootNode | NodeLikeAttributes | string | number,
): node is ChildLike | NodeLike | DOMNode => isObj(node) && "nodeName" in node;

/**
 * Checks if a value is a primitive (number or string).
 * @param val The value to check.
 * @returns `true` if the value is a primitive, `false` otherwise.
 */
export const isPrimitive = <T extends number | string>(val: unknown): val is T =>
  typeof val === "string" || typeof val === "number";

/**
 * Trim a string value.
 * @param str A string value
 * @returns The trimmed value of the same string.
 */
export const trim = (str: string) => str.trim();

/**
 * Set of self-closing HTML tags used by the `Parser`.
 */
export const selfClosingTags = new Set([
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

const ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#039;",
};

export const escape = (str: string) => {
  if (!str) return "";
  return str.replace(/[&<>"']/g, (m) => ESCAPE_MAP[m]);
};

export const DOM_ERROR = "DomParserError:";
const DEFAULT_CHUNK_SIZE = 64 * 1024; // 65536 = 64KB
const DEFAULT_MAX_SCRIPT_SIZE = 128 * 1024; // 131072 = 128KB

const DOCTYPE = "!doctype";

/**
 * Marks the characters that change the tokenizer state inside a tag,
 * every other character is inert while a tag is open.
 */
const TAG_CHARS = new Uint8Array(63);
TAG_CHARS[34] = 1; // "
TAG_CHARS[39] = 1; // '
TAG_CHARS[60] = 1; // <
TAG_CHARS[61] = 1; // =
TAG_CHARS[62] = 1; // >

/**
 * The whitespace characters of the HTML specification, they separate the
 * attributes of a tag and they end the unquoted value of an attribute.
 */
const HTML_WHITESPACE = new Uint8Array(256);
HTML_WHITESPACE[9] = 1; // tab
HTML_WHITESPACE[10] = 1; // line feed
HTML_WHITESPACE[12] = 1; // form feed
HTML_WHITESPACE[13] = 1; // carriage return
HTML_WHITESPACE[32] = 1; // space

/**
 * Checks whether a character is a whitespace character of the HTML
 * specification.
 * @param code the character code
 * @returns `true` when the character is a whitespace character
 */
const isHtmlWhitespace = (code: number): boolean => code < 256 && HTML_WHITESPACE[code] === 1;

const SCRIPT_TAG = "script";
const STYLE_TAG = "style";
const TITLE_TAG = "title";
const TEXTAREA_TAG = "textarea";
const PRE_TAG = "pre";

/**
 * Compares a source character with a lowercase ASCII letter, the comparison
 * is case insensitive.
 * @param code the character code of the source
 * @param expected the character code of the lowercase letter
 * @returns `true` when both characters are the same letter
 */
const isSameLetter = (code: number, expected: number): boolean =>
  code === expected || (expected >= 97 && expected <= 122 && code === expected - 32);

/**
 * Checks whether the source holds the given closing tag at the given position,
 * the name of the tag is compared case insensitively. The name must be
 * followed by a delimiter, `</scriptx>` does not close a script.
 * @param html the source string
 * @param index the position of the "<" character
 * @param name the lowercase name of the tag, e.g. "script"
 * @returns `true` when the closing tag is at the given position
 */
const isClosingTag = (html: string, index: number, name: string): boolean => {
  if (html.charCodeAt(index + 1) !== 47) return false; // 0x2f | "/"
  for (let i = 0; i < name.length; i++) {
    if (!isSameLetter(html.charCodeAt(index + 2 + i), name.charCodeAt(i))) return false;
  }
  const end = index + 2 + name.length;
  // the source ends inside the closing tag, it does not close the element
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
const findTagEnd = (html: string, index: number): number => {
  let quote = 0;
  let afterEquals = false;
  for (let i = index; i < html.length; i++) {
    const char = html.charCodeAt(i);
    if (quote) {
      if (char === quote) quote = 0;
      continue;
    }
    if (char === 62) return i; // 0x3e | ">"
    if (char === 61) {
      // 0x3d | "="
      afterEquals = true;
      continue;
    }
    if (char === 34 || char === 39) {
      // 0x22 | 0x27 | the value of the attribute is quoted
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
const isTagToken = (token: string, name: string, offset = 0): boolean => {
  const end = offset + name.length;
  if (token.length < end) return false;
  for (let i = 0; i < name.length; i++) {
    if (!isSameLetter(token.charCodeAt(offset + i), name.charCodeAt(i))) return false;
  }
  if (token.length === end) return true;
  const next = token.charCodeAt(end);
  // the name must not be a prefix of a longer name
  return isWhitespace(next) || next === 47 || next === 62;
};

/**
 * Checks whether a tag token is a doctype declaration.
 * @param token The tag token.
 * @returns `true` when the token starts with `!doctype` (case-insensitive).
 */
const isDoctype = (token: string): boolean => {
  if (token.length < DOCTYPE.length) return false;
  for (let i = 0; i < DOCTYPE.length; i++) {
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
export const getTagName = (token: string, stopAtSlash = false): string => {
  for (let i = 0; i < token.length; i++) {
    const code = token.charCodeAt(i);
    if (isWhitespace(code) || (stopAtSlash && (code === 47 || code === 62))) {
      return token.slice(0, i);
    }
  }
  return token;
};

/**
 * Tokenizes an HTML string into an array of HTML tokens.
 * These tokens represent opening tags, closing tags, text content, and comments.
 * @param html The HTML string to tokenize.
 * @returns An array of `HTMLToken` objects.
 */
export const tokenize = (html: string, options: TokenizerOptions = {}): HTMLToken[] => {
  const {
    maxScriptSize = DEFAULT_MAX_SCRIPT_SIZE,
    chunkSize = DEFAULT_CHUNK_SIZE,
    preserveWhitespace = false,
    decodeEntities: decode = false,
  } = options;
  // the character references of the text tokens are decoded on request, the
  // content of script and style elements is raw text and stays as it is, the
  // content of title and textarea elements is RCDATA and the references are
  // decoded on request like any other text
  const maybeDecode = (value: string): string => (decode ? decodeEntities(value) : value);

  const tokens: HTMLToken[] = [];
  const len = html.length;
  let COM_TYPE = 0; // [0 = #comment, 1 = CDATA]

  let tokenStart = 0;
  let scriptStart = 0;
  let inTag = false;
  let inQuote = false;
  let quote = 0;
  let inPre = false;
  let inComment = false;
  let inStyleScript = false;
  let scriptEndTag = "";
  let rawEntities = false;
  let currentChunkStart = 0;
  let afterEquals = false;
  let done = false;

  while (currentChunkStart < len && !done) {
    const chunkEnd = Math.min(currentChunkStart + chunkSize, len);
    // the position the source was read up to, the raw text closing tag can end
    // after the chunk, the source that was consumed with it must not be read
    // again
    let consumed = chunkEnd;

    for (let i = currentChunkStart; i < chunkEnd; i++) {
      const char = html.charCodeAt(i);

      if (inStyleScript) {
        // the content of a raw text element is raw text, only the matching
        // closing tag ends it, the quotes and the backticks have no meaning
        if (char === 60 && isClosingTag(html, i, scriptEndTag)) {
          if (i - scriptStart < maxScriptSize) {
            const content = html.slice(scriptStart, i);
            const value = preserveWhitespace ? content : content.trim();
            tokens.push({
              tokenType: "text",
              value: rawEntities ? maybeDecode(value) : value,
              isSC: false,
            });
          }
          tokens.push({
            tokenType: "tag",
            value: html.slice(i + 1, i + scriptEndTag.length + 2),
            isSC: false,
          });
          inStyleScript = false;
          // the closing tag ends at the first ">" after its name, a ">" inside
          // a quoted attribute value does not end the tag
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
        const isCommentEnd =
          COM_TYPE === 1
            ? char === 93 && html.charCodeAt(i - 1) === 93
            : char === 45 && html.charCodeAt(i - 1) === 45;
        if (isCommentEnd && html.charCodeAt(i + 1) === 62) {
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
        // the value of an attribute is quoted only when the quote follows the
        // equals sign, a quote that sits inside an unquoted value is a part
        // of that value
        if (inQuote) {
          if (char === quote) inQuote = false;
          continue;
        }
        if (char === 61) {
          // 0x3d | "="
          afterEquals = true;
          continue;
        }
        if (afterEquals && (char === 34 || char === 39)) {
          // 0x22 | 0x27 | the value of the attribute is quoted
          quote = char;
          inQuote = true;
          afterEquals = false;
          continue;
        }
        if (char > 62 || !TAG_CHARS[char]) {
          // the inert characters of a tag
          if (!isHtmlWhitespace(char)) afterEquals = false;
          continue;
        }
      }

      if (char === 60 && !inQuote) {
        // 0x3c | "<"
        const token = html.slice(tokenStart, i);
        const value = token.trim();
        if (value || preserveWhitespace) {
          tokens.push({
            tokenType: "text",
            value: maybeDecode(inPre || preserveWhitespace ? token : value),
            isSC: false,
          });
        }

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
        // 0x3e | ">"
        const token = html.slice(tokenStart, i);
        const firstCode = token.charCodeAt(0);
        if (firstCode === 47) {
          // 0x2f | "/" | closing tag
          if (isTagToken(token, PRE_TAG, 1)) inPre = false;
        } else if (firstCode === 112 || firstCode === 80) {
          // 0x70 | "p" | 0x50 | "P" | preformatted tag
          if (isTagToken(token, PRE_TAG)) inPre = true;
        }
        let startSpecialTag = "";
        if (firstCode === 115 || firstCode === 83) {
          // 0x73 | "s" | 0x53 | "S" | script or style tag
          if (isTagToken(token, SCRIPT_TAG)) startSpecialTag = SCRIPT_TAG;
          else if (isTagToken(token, STYLE_TAG)) startSpecialTag = STYLE_TAG;
        } else if (firstCode === 116 || firstCode === 84) {
          // 0x74 | "t" | 0x54 | "T" | title or textarea tag
          if (isTagToken(token, TITLE_TAG)) startSpecialTag = TITLE_TAG;
          else if (isTagToken(token, TEXTAREA_TAG)) startSpecialTag = TEXTAREA_TAG;
        }
        if (startSpecialTag && !token.endsWith("/")) {
          inStyleScript = true;
          scriptEndTag = startSpecialTag;
          scriptStart = i + 1;
          rawEntities = startSpecialTag !== SCRIPT_TAG && startSpecialTag !== STYLE_TAG;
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
        // Text run, jump straight to the next tag start.
        const nextTag = html.indexOf("<", i);
        // the source holds no more tags, the rest of it is text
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

  // the content of a raw text element that is never closed is still its text,
  // an unterminated quoted value leaves the tag open, the rest of the source
  // is a part of that value, the incomplete tag is dropped
  const tail = inStyleScript
    ? len - scriptStart < maxScriptSize
      ? html.slice(scriptStart)
      : ""
    : inTag && inQuote
      ? ""
      : html.slice(tokenStart);
  const lastToken = preserveWhitespace ? tail : trim(tail);
  if (lastToken) {
    tokens.push({
      tokenType: "text",
      value: inStyleScript && !rawEntities ? lastToken : maybeDecode(lastToken),
      isSC: false,
    });
  }

  return tokens;
};
