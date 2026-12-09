Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
const require_prototype = require("./prototype-Dc3tKMIK.cjs");
const require_util = require("./util-Ceg_aici.cjs");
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
const DomParser = (config) => {
  if (config && !require_util.isObj(config))
    throw new Error(`${require_util.DOM_ERROR} 1st parameter is not an object.`);
  let unsafeTags = /* @__PURE__ */ new Set();
  let unsafeTagDepth = 0;
  let unsafeAttrs = /* @__PURE__ */ new Set();
  const {
    filterTags,
    filterAttrs,
    onNodeCallback,
    lenient,
    onRepair,
    preserveWhitespace,
    decodeEntities,
  } = config || {};
  if (filterTags?.length) unsafeTags = new Set(filterTags.map(require_util.toLowerCase));
  if (filterAttrs?.length) unsafeAttrs = new Set(filterAttrs.map(require_util.toLowerCase));
  const getAttrOptions = {
    unsafeAttrs,
    decodeEntities,
  };
  return {
    parseFromString(htmlString) {
      if (htmlString && typeof htmlString !== "string")
        throw new Error(`${require_util.DOM_ERROR} 1st parameter is not a string.`);
      const root = require_prototype.createDocument();
      const repairs = [];
      unsafeTagDepth = 0;
      if (!htmlString)
        return {
          root,
          components: [],
          tags: [],
          repairs,
        };
      const stack = [root];
      const tagStack = [];
      const tagDepths = [];
      const components = /* @__PURE__ */ new Set();
      const tags = /* @__PURE__ */ new Set();
      const tokens = require_util.tokenize(htmlString, {
        preserveWhitespace,
        decodeEntities,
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
        for (let d = tagStack.length - 1; d >= index; d -= 1)
          if (unsafeTags.has(tagStack[d])) unsafeTagDepth -= 1;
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
          tag: require_util.toLowerCase(tag),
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
        const isClosing = isTagToken && require_util.startsWith(value, "/");
        const tagName = isTagToken
          ? require_util.getTagName(isClosing ? value.slice(1) : value, true)
          : "";
        if (isTagToken && !tagName) {
          if (!lenient) throw new Error(`${require_util.DOM_ERROR} Invalid tag name.`);
          report("invalid-tag", value);
          continue;
        }
        const { lower: tagNameLower, component } = require_util.getTagCase(tagName);
        const isSelfClosing = isSC || require_util.selfClosingTags.has(tagNameLower);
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
              for (let d = tagStack.length - 1; d > matchIndex; d -= 1)
                report("implicit-close", tagStack[d]);
              closeTags(matchIndex);
            } else if (topTag === void 0)
              throw new Error(
                `${require_util.DOM_ERROR} Mismatched closing tag: </${tagName}>. No open tag found.`,
              );
            else
              throw new Error(
                `${require_util.DOM_ERROR} Mismatched closing tag: </${tagName}>. Expected closing tag for <${topTag}>.`,
              );
          }
        }
        if (isUnsafe) continue;
        if (unsafeTagDepth > 0) continue;
        if (tokenType === "text" || tokenType === "comment") {
          newNode = require_prototype.createBasicNode(`#${tokenType}`, value);
          currentParent.append(newNode);
          continue;
        }
        (component ? components : tags).add(tagName);
        if (!isClosing) {
          const attributes = require_util.getAttributes(value, getAttrOptions);
          newNode = require_prototype.createElement.call(root, tagName, attributes);
          currentParent.append(newNode);
          if (onNodeCallback) onNodeCallback(newNode, currentParent, root);
          const charset = attributes?.charset;
          if (tagName === "meta" && charset) root.charset = require_util.toUpperCase(charset);
          if (!isSelfClosing) stack.push(newNode);
        }
      }
      if (tagStack.length > 0) {
        if (!lenient) {
          const unclosedTag = tagStack[tagStack.length - 1];
          throw new Error(`${require_util.DOM_ERROR} Unclosed tag: <${unclosedTag}>.`);
        }
        for (let d = tagStack.length - 1; d >= 0; d -= 1) report("unclosed-eof", tagStack[d]);
        tagStack.length = 0;
        tagDepths.length = 0;
      }
      if (!onRepair && repairs.length > MAX_REPAIR_WARNINGS)
        console.warn(
          `[domparser] ${repairs.length - MAX_REPAIR_WARNINGS} further repair(s) were suppressed.`,
        );
      return {
        root,
        components: Array.from(components),
        tags: Array.from(tags),
        repairs,
      };
    },
  };
};
exports.DomParser = DomParser;

//# sourceMappingURL=dom-parser.cjs.map
