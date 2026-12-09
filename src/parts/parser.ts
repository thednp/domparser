// parser.ts
import type {
  CommentLike,
  NodeLike,
  ParserOptions,
  ParseResult,
  RootLike,
  TextLike,
} from "./types.d.ts";
import { getBaseAttributes, getTagCase, getTagName, selfClosingTags, tokenize } from "./util.ts";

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
export function Parser(options: ParserOptions = {}) {
  const { decodeEntities = false, preserveWhitespace = false } = options;
  return {
    parseFromString(htmlString?: string): ParseResult {
      const root: RootLike = { nodeName: "#document", children: [] };
      if (!htmlString) return { root, tags: [], components: [] };

      const stack: (RootLike | NodeLike)[] = [root];
      const components = new Set<string>();
      const tags = new Set<string>();
      const tokens = tokenize(htmlString, { decodeEntities, preserveWhitespace });
      const tLen = tokens.length;

      for (let i = 0; i < tLen; i += 1) {
        const { tokenType, value, isSC } = tokens[i];
        const currentParent = stack[stack.length - 1];
        if (tokenType === "doctype") continue;

        if (tokenType === "text" || tokenType === "comment") {
          // Skip empty text/comment tokens: the tokenizer emits one for an
          // empty <script></script> / <style></style> block, and a browser does
          // not create an empty text node for it
          if (!value) continue;
          currentParent.children.push({
            nodeName: `#${tokenType}`,
            nodeValue: value,
          } as CommentLike | TextLike);
          continue;
        }

        const isClosing = value.startsWith("/");
        // the attributes of a closing tag are ignored, the browsers match the
        // name of the tag only
        const tagName = getTagName(isClosing ? value.slice(1) : value, true);
        if (!tagName) continue;
        const { lower: tagNameLower, upper: nodeName, component } = getTagCase(tagName);
        const isSelfClosing = isSC || selfClosingTags.has(tagNameLower);

        // Register tag type
        (component ? components : tags).add(tagName);

        if (!isClosing) {
          const node: NodeLike = {
            tagName,
            nodeName,
            attributes: getBaseAttributes(value, decodeEntities),
            children: [],
          };

          currentParent.children.push(node);
          if (!isSelfClosing) stack.push(node);
        } else if (!isSelfClosing && stack.length > 1) {
          stack.pop();
        }
      }

      return {
        root,
        components: Array.from(components),
        tags: Array.from(tags),
      };
    },
  };
}
