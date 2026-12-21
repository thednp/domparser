// dom-parser.ts
import { createBasicNode, createDocument, createElement } from "./prototype.ts";
import type {
  ChildNode,
  DOMNode,
  DomParserOptions,
  DomParserRepair,
  DomParserResult,
  GetAttributesOptions,
  RootNode,
} from "./types.d.ts";

import {
  DOM_ERROR,
  getAttributes,
  getTagCase,
  getTagName,
  isObj,
  selfClosingTags,
  startsWith,
  tokenize,
  toLowerCase,
  toUpperCase,
} from "./util.ts";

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
const repairMessage = (repair: DomParserRepair): string => {
  switch (repair.type) {
    case "implicit-close":
      return `Implicitly closed <${repair.tag}>.`;
    case "discard-closer":
      return `Discarded closing tag </${repair.tag}>.`;
    case "unclosed-eof":
      return `Implicitly closed <${repair.tag}> at the end of the document.`;
    default:
      return "Discarded a tag without a name.";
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
export const DomParser = (config?: Partial<DomParserOptions>) => {
  if (config && !isObj(config)) {
    throw new Error(`${DOM_ERROR} 1st parameter is not an object.`);
  }

  // Common dangerous tags that could lead to XSS
  let unsafeTags = new Set<string>();
  let unsafeTagDepth = 0;

  // Unsafe attributes that could lead to XSS
  let unsafeAttrs = new Set<string>();

  // Apply config
  const {
    filterTags,
    filterAttrs,
    onNodeCallback,
    lenient,
    onRepair,
    preserveWhitespace,
    decodeEntities,
  } = config || {};
  if (filterTags?.length) unsafeTags = new Set(filterTags.map(toLowerCase));
  if (filterAttrs?.length) unsafeAttrs = new Set(filterAttrs.map(toLowerCase));
  const getAttrOptions = { unsafeAttrs, decodeEntities } as GetAttributesOptions;
  // don't override the default function unless it's actualy set

  return {
    parseFromString(htmlString?: string) {
      if (htmlString && typeof htmlString !== "string") {
        throw new Error(`${DOM_ERROR} 1st parameter is not a string.`);
      }
      const root = createDocument();
      const repairs: DomParserRepair[] = [];
      // a previous parse may have left the parser in an unsafe state
      unsafeTagDepth = 0;
      if (!htmlString) return { root, components: [], tags: [], repairs };

      const stack: (RootNode | DOMNode)[] = [root];
      const tagStack: string[] = [];
      // the node stack depth of every open tag, it tells how many levels of the
      // node stack have to be popped when the tag is closed
      const tagDepths: number[] = [];
      const components = new Set<string>();
      const tags = new Set<string>();
      const tokens = tokenize(htmlString, { preserveWhitespace, decodeEntities });
      const tLen = tokens.length;
      let newNode: ChildNode;
      // how many repair warnings were written to the console
      let warnings = 0;

      /**
       * Closes the open tags down to and including the tag at the given index.
       * @param index The index of the tag to close in the tag stack.
       */
      const closeTags = (index: number) => {
        // pop the node stack back to the depth the closed tag was opened at
        const depth = tagDepths[index];
        while (stack.length > depth) stack.pop();
        // release the unsafe depth of every closed tag
        for (let d = tagStack.length - 1; d >= index; d -= 1) {
          if (unsafeTags.has(tagStack[d])) unsafeTagDepth -= 1;
        }
        tagStack.length = index;
        tagDepths.length = index;
      };

      /**
       * Records a repair and reports it to the console or the repair callback.
       * @param type The repair type.
       * @param tag The affected tag name, always lowercase.
       */
      const report = (type: DomParserRepair["type"], tag: string) => {
        const repair: DomParserRepair = { type, tag: toLowerCase(tag) };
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

        // Skip doctype, but store it as a root property
        if (tokenType === "doctype") {
          root.doctype = `<${value}>`;
          continue;
        }

        // Skip empty text/comment tokens: the tokenizer emits one for an empty
        // <script></script> / <style></style> block, and an empty value would
        // otherwise be mistaken for an invalid tag name
        if (!value && (tokenType === "text" || tokenType === "comment")) continue;

        const currentParent = stack[stack.length - 1];
        // Only *tag* tokens have a tag name to validate. Text and comment tokens
        // are frequently text runs that begin with whitespace or "/" (for example
        // the "create" run inside a highlighted command line), and must not be
        // probed for a tag name at all.
        const isTagToken = tokenType === "tag";
        const isClosing = isTagToken && startsWith(value, "/");
        // the attributes of a closing tag are ignored, the browsers match the
        // name of the tag only
        const tagName = isTagToken ? getTagName(isClosing ? value.slice(1) : value, true) : "";
        if (isTagToken && !tagName) {
          if (!lenient) throw new Error(`${DOM_ERROR} Invalid tag name.`);
          report("invalid-tag", value);
          continue;
        }
        const { lower: tagNameLower, component } = getTagCase(tagName);
        const isSelfClosing = isSC || selfClosingTags.has(tagNameLower);
        const isUnsafe = unsafeTags.has(tagNameLower);

        // Tag Matching Detection Logic
        if (tokenType === "tag" && !isSelfClosing) {
          // Start Tag (and not self-closing)
          if (!isClosing) {
            // Push tag name onto the tag stack
            tagStack.push(tagNameLower);
            tagDepths.push(stack.length);
            if (isUnsafe) unsafeTagDepth += 1;
            // Closing Tag
          } else {
            const topTag = tagStack[tagStack.length - 1];
            if (topTag === tagNameLower) {
              // Balanced: close the tag
              closeTags(tagStack.length - 1);
            } else if (lenient) {
              // Repair instead of throwing
              const matchIndex = tagStack.lastIndexOf(tagNameLower);
              if (matchIndex === -1) {
                // No open tag to match: discard the closing tag
                report("discard-closer", tagNameLower);
                continue;
              }
              // Implicitly close every tag opened after the matched ancestor,
              // reported innermost-first so the log reads like a browser would unwind
              for (let d = tagStack.length - 1; d > matchIndex; d -= 1) {
                report("implicit-close", tagStack[d]);
              }
              closeTags(matchIndex);
            } else if (topTag === undefined) {
              throw new Error(
                `${DOM_ERROR} Mismatched closing tag: </${tagName}>. No open tag found.`,
              );
            } else {
              throw new Error(
                `${DOM_ERROR} Mismatched closing tag: </${tagName}>. Expected closing tag for <${topTag}>.`,
              );
            }
          }
        }

        // Skip unsafe tags AND their children
        if (isUnsafe) continue;

        // Don't process anything while inside unsafe tags
        if (unsafeTagDepth > 0) continue;

        if (tokenType === "text" || tokenType === "comment") {
          newNode = createBasicNode(`#${tokenType as "text" | "comment"}`, value) as ChildNode;
          currentParent.append(newNode);
          continue;
        }

        // Register tag/component type
        (component ? components : tags).add(tagName);

        if (!isClosing) {
          const attributes = getAttributes(value, getAttrOptions);
          newNode = createElement.call(root, tagName as DOMNode["tagName"], attributes);
          currentParent.append(newNode);

          if (onNodeCallback) onNodeCallback(newNode, currentParent, root);

          const charset = attributes?.charset;
          if (tagName === "meta" && charset) {
            root.charset = toUpperCase(charset);
          }

          if (!isSelfClosing) stack.push(newNode);
        }
      }

      // Check for unclosed tags at the end
      // an edge case where end tag is malformed `</incomplete`
      if (tagStack.length > 0) {
        if (!lenient) {
          const unclosedTag = tagStack[tagStack.length - 1];
          throw new Error(`${DOM_ERROR} Unclosed tag: <${unclosedTag}>.`);
        }
        // Lenient: close them implicitly, the tree is already complete because
        // nodes are appended on creation, not on close, reported innermost-first
        for (let d = tagStack.length - 1; d >= 0; d -= 1) {
          report("unclosed-eof", tagStack[d]);
        }
        tagStack.length = 0;
        tagDepths.length = 0;
      }

      if (!onRepair && repairs.length > MAX_REPAIR_WARNINGS) {
        console.warn(
          `[domparser] ${repairs.length - MAX_REPAIR_WARNINGS} further repair(s) were suppressed.`,
        );
      }

      return {
        root,
        components: Array.from(components),
        tags: Array.from(tags),
        repairs,
      } satisfies DomParserResult;
    },
  };
};
