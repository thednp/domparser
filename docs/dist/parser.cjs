Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
const require_util = require("./util-Ceg_aici.cjs");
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
  return {
    parseFromString(htmlString) {
      const root = {
        nodeName: "#document",
        children: [],
      };
      if (!htmlString)
        return {
          root,
          tags: [],
          components: [],
        };
      const stack = [root];
      const components = /* @__PURE__ */ new Set();
      const tags = /* @__PURE__ */ new Set();
      const tokens = require_util.tokenize(htmlString, {
        decodeEntities,
        preserveWhitespace,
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
            nodeValue: value,
          });
          continue;
        }
        const isClosing = value.startsWith("/");
        const tagName = require_util.getTagName(isClosing ? value.slice(1) : value, true);
        if (!tagName) continue;
        const {
          lower: tagNameLower,
          upper: nodeName,
          component,
        } = require_util.getTagCase(tagName);
        const isSelfClosing = isSC || require_util.selfClosingTags.has(tagNameLower);
        (component ? components : tags).add(tagName);
        if (!isClosing) {
          const node = {
            tagName,
            nodeName,
            attributes: require_util.getBaseAttributes(value, decodeEntities),
            children: [],
          };
          currentParent.children.push(node);
          if (!isSelfClosing) stack.push(node);
        } else if (!isSelfClosing && stack.length > 1) stack.pop();
      }
      return {
        root,
        components: Array.from(components),
        tags: Array.from(tags),
      };
    },
  };
}
exports.Parser = Parser;

//# sourceMappingURL=parser.cjs.map
