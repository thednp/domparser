import {
  _ as toLowerCase,
  b as trim,
  d as isObj,
  f as isPrimitive,
  g as startsWith,
  h as selfClosingTags,
  i as defineProperties,
  m as isTag,
  n as DOM_ERROR,
  u as isNode,
  v as toUpperCase,
} from "./util-a3-hjwcF.js";
// src/parts/selectors.ts
/**
 * Create a selector cache to help improve `match` based queries
 * (matches, querySelector, querySelectorAll).
 */
var SelectorCacheMap = class extends Map {
  hits = 0;
  misses = 0;
  constructor() {
    super();
    this.misses = 0;
    this.hits = 0;
  }
  hit() {
    this.hits += 1;
  }
  miss() {
    this.misses += 1;
  }
  getMatchFunction(selector, maxSize = 100) {
    let matchFn = this.get(selector);
    if (!matchFn) {
      this.miss();
      if (this.size >= maxSize) {
        const firstKey = this.keys().next().value;
        this.delete(firstKey);
      }
      const selectorGroups = selector.split(",").map((s) => parseSelector(s.trim()));
      matchFn = (node) =>
        selectorGroups.some((parts) => parts.length > 0 && matchParts(node, parts));
      this.set(selector, matchFn);
    } else this.hit();
    return matchFn;
  }
  clear() {
    super.clear();
    this.misses = 0;
    this.hits = 0;
  }
  getStats() {
    return {
      size: this.size,
      hits: this.hits,
      misses: this.misses,
      hitRate: this.hits / (this.hits + this.misses || 1),
    };
  }
};
const selectorCache = new SelectorCacheMap();
const SELECTOR_REGEX = /([.#]?[\w-]+|\[[\w-]+(?:=[^\]]+)?\])+/g;
/**
 * Parses a CSS selector string into an array of selector parts.
 * Each part represents a segment of the selector (e.g., tag name, class, id, attribute).
 * @param selector The CSS selector string to parse.
 * @returns An array of `SelectorPart` objects representing the parsed selector.
 */
const parseSelector = (selector) => {
  const parts = [];
  const matches = selector.match(SELECTOR_REGEX) ?? [];
  for (const match of matches)
    if (startsWith(match, "#"))
      parts.push({
        type: "#",
        name: "id",
        value: match.slice(1),
      });
    else if (startsWith(match, "."))
      parts.push({
        type: ".",
        name: "class",
        value: match.slice(1),
      });
    else if (startsWith(match, "[")) {
      const [name, value] = match.slice(1, -1).split("=");
      parts.push({
        type: "[",
        name,
        value: value ? value.replace(/['"]/g, "") : void 0,
      });
    } else
      parts.push({
        type: "",
        name: toLowerCase(match),
        value: match.toUpperCase(),
      });
  return parts;
};
/**
 * Checks if a node matches pre-parsed selector parts.
 * @param node The `DOMNode` object to test against the selector.
 * @param parts Pre-parsed selector parts.
 * @returns `true` if the node matches the selector, `false` otherwise.
 */
const matchParts = (node, parts) =>
  parts.every((part) => {
    switch (part.type) {
      case "#":
        return node.attributes.get("id") === part.value;
      case ".": {
        const classAttr = node.attributes.get("class");
        return classAttr ? (" " + classAttr + " ").includes(" " + part.value + " ") : false;
      }
      case "[": {
        const attrValue = node.attributes.get(part.name);
        return part.value ? attrValue === part.value : attrValue !== void 0;
      }
      default:
        return node.nodeName === part.value;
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
 * Recursively collects all DOMNode descendants into the output array.
 * @param node The node to collect from
 * @param output Accumulator array
 */
const collectSubtree = (node, output) => {
  const { children } = node;
  for (let i = 0; i < children.length; i++) {
    output.push(children[i]);
    collectSubtree(children[i], output);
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
/**
 * Generates text string from node's children textContent.
 * @param node The node whose children to stringify
 * @returns textContent string
 */
const textContent = (node) => {
  if (!isTag(node)) return node.nodeValue;
  const { childNodes, nodeName } = node;
  if (nodeName === "BR") return "\n";
  if (!childNodes.length) return "";
  let output = "";
  let hasTagChild = false;
  for (let i = 0; i < childNodes.length; i++) {
    const child = childNodes[i];
    if (isTag(child)) hasTagChild = true;
  }
  for (let i = 0; i < childNodes.length; i++) {
    const child = childNodes[i];
    if (i > 0 && hasTagChild) output += "\n";
    output += isTag(child) ? textContent(child) : child.nodeValue;
  }
  return output;
};
/**
 * Generates HTML string for node's children
 * @param node The node whose children to stringify
 * @param depth Current indentation depth
 * @returns innerHTML string
 */
const innerHTML = (node, depth = 0) => {
  const { childNodes } = node;
  let visibleCount = 0;
  let firstVisibleIsTag = false;
  for (let i = 0; i < childNodes.length; i++) {
    const child = childNodes[i];
    if (child.nodeName !== "#comment") {
      if (visibleCount === 0) firstVisibleIsTag = isTag(child);
      visibleCount++;
    }
  }
  if (!visibleCount) return "";
  const space = depth && !(visibleCount === 1 && !firstVisibleIsTag) ? "  ".repeat(depth) : "";
  const parts = [];
  for (let i = 0; i < childNodes.length; i++) {
    const child = childNodes[i];
    if (child.nodeName !== "#comment")
      parts.push(isTag(child) ? outerHTML(child, depth) : space + child.nodeValue);
  }
  return parts.join("\n");
};
/**
 * Generates HTML string for a node including its opening/closing tags
 * @param node The node to stringify
 * @param depth Current indentation depth
 * @returns outerHTML string
 */
const outerHTML = (node, depth = 0) => {
  const { attributes, tagName, childNodes } = node;
  let visibleCount = 0;
  let firstVisibleIsTag = false;
  for (let i = 0; i < childNodes.length; i++) {
    const child = childNodes[i];
    if (child.nodeName !== "#comment") {
      if (visibleCount === 0) firstVisibleIsTag = isTag(child);
      visibleCount++;
    }
  }
  const space = depth ? "  ".repeat(depth) : "";
  const hasChildren = visibleCount > 0;
  const childIsText = visibleCount === 1 && !firstVisibleIsTag;
  const isSelfClosing = selfClosingTags.has(tagName);
  let attrStr = "";
  for (const [key, val] of attributes) attrStr += ` ${key}="${trim(val)}"`;
  let output = `${space}<${tagName}${attrStr}${isSelfClosing ? " /" : ""}>`;
  output += !childIsText && hasChildren ? "\n" : "";
  output += hasChildren ? innerHTML(node, depth + 1) : "";
  output += !childIsText && hasChildren ? `\n${space}` : "";
  output += !isSelfClosing ? `</${tagName}>` : "";
  return output;
};
/**
 * Creates a basic text or comment node.
 * @param nodeName The node name ("#text" or "#comment").
 * @param text The text content of the node.
 * @returns A TextNode or CommentNode object.
 */
function createBasicNode(nodeName, text) {
  return {
    nodeName,
    nodeValue: text,
  };
}
function setupChildNode(child, parent, ownerDocument) {
  defineProperties(child, {
    textContent: {
      enumerable: false,
      configurable: true,
      get: () => textContent(child),
      set: (newContent) => {
        if (isTag(child)) {
          child.replaceChildren();
          child.appendChild(createBasicNode("#text", newContent));
        } else child.nodeValue = newContent;
      },
    },
    parentNode: {
      enumerable: false,
      configurable: true,
      get: () => parent,
    },
    parentElement: {
      enumerable: false,
      configurable: true,
      get: () => parent,
    },
    ownerDocument: {
      enumerable: false,
      configurable: true,
      get: () => ownerDocument,
    },
  });
  child.remove = () => parent.removeChild(child);
  child.before = (...nodes) => {
    const validNodes = nodes.map(convertToNode).filter(isNode);
    const index = parent.childNodes.indexOf(child);
    if (index > -1) {
      parent.childNodes.splice(index, 0, ...validNodes);
      validNodes.forEach((n, i) => {
        if (isTag(n)) {
          const childIndex = parent.children.indexOf(child);
          parent.children.splice(childIndex + i, 0, n);
          ownerDocument?.register(n);
        }
        setupChildNode(n, parent, ownerDocument);
      });
    }
  };
  child.after = (...nodes) => {
    const validNodes = nodes.map(convertToNode).filter(isNode);
    const index = parent.childNodes.indexOf(child);
    if (index > -1) {
      parent.childNodes.splice(index + 1, 0, ...validNodes);
      validNodes.forEach((n, i) => {
        if (isTag(n)) {
          const childIndex = parent.children.indexOf(child);
          parent.children.splice(childIndex + 1 + i, 0, n);
          ownerDocument?.register(n);
        }
        setupChildNode(n, parent, ownerDocument);
      });
    }
  };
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
  const ALL = [];
  const CHILDREN = [];
  const CHILDNODES = [];
  const nodeIsRoot = nodeName === "#document";
  const ownerDocument = this && this.nodeName === "#document" ? this : void 0;
  const node = {
    nodeName,
    appendChild(child) {
      if (!isNode(child)) throw new Error(`${DOM_ERROR} Invalid node.`);
      CHILDNODES.push(child);
      if (isTag(child)) {
        ALL.push(child);
        CHILDREN.push(child);
        ownerDocument?.register(child);
      }
      setupChildNode(child, node, ownerDocument);
    },
    append(...nodes) {
      for (const child of nodes) node.appendChild(child);
    },
    cleanup: () => {
      CHILDREN.length = 0;
      CHILDNODES.length = 0;
    },
    ...(nodeName === "#document" && {
      createElement(tagName, first, ...rest) {
        return createElement.call(node, tagName, first, ...rest);
      },
      createElementNS(_ns, tagName, first, ...rest) {
        return createElement.call(node, tagName, first, ...rest);
      },
      createComment(content) {
        return createBasicNode("#comment", content);
      },
      createTextNode(content) {
        return createBasicNode("#text", content);
      },
      getElementById(id) {
        return ALL.find((n) => n.attributes.get("id") === id) ?? null;
      },
    }),
    ...(!nodeIsRoot && {
      matches(selector) {
        return matchesSelector(node, selector);
      },
    }),
    contains: (childNode) => {
      if (!childNode || !isTag(childNode))
        throw new Error("DomError: the childNode parameter must be a valid DOMNode");
      if (node.children.includes(childNode)) return true;
      let currentParent = childNode.parentNode;
      while (currentParent) {
        if (currentParent === node) return true;
        currentParent = currentParent.parentNode;
      }
      return false;
    },
    removeChild(childNode) {
      if (!childNode || !isNode(childNode))
        throw new Error("DomError: the childNode parameter must be a valid ChildNode");
      if (isTag(childNode)) {
        const idx = CHILDREN.indexOf(childNode);
        if (idx > -1) CHILDREN.splice(idx, 1);
        deregisterSubtree(childNode, nodeIsRoot ? node : ownerDocument);
      }
      const idx = CHILDNODES.indexOf(childNode);
      if (idx > -1) CHILDNODES.splice(idx, 1);
    },
    replaceChildren: (...newChildren) => {
      const registry = nodeIsRoot ? node : ownerDocument;
      for (let i = 0; i < CHILDNODES.length; i++) deregisterSubtree(CHILDNODES[i], registry);
      CHILDNODES.length = 0;
      CHILDREN.length = 0;
      node.append(...newChildren);
    },
    querySelector(selector) {
      return (
        (nodeIsRoot
          ? ALL
          : (() => {
              const a = [];
              collectSubtree(node, a);
              return a;
            })()
        ).find((n) => n.matches(selector)) ?? null
      );
    },
    querySelectorAll(selector) {
      return (
        nodeIsRoot
          ? ALL
          : (() => {
              const a = [];
              collectSubtree(node, a);
              return a;
            })()
      ).filter((n) => n.matches(selector));
    },
    getElementsByTagName(tagName) {
      const all = nodeIsRoot
        ? ALL
        : (() => {
            const a = [];
            collectSubtree(node, a);
            return a;
          })();
      if (tagName === "*") return all;
      const queryUpper = toUpperCase(tagName);
      return all.filter((n) => n.nodeName === queryUpper);
    },
    getElementsByClassName(className) {
      const all = nodeIsRoot
        ? ALL
        : (() => {
            const a = [];
            collectSubtree(node, a);
            return a;
          })();
      const q = " " + className + " ";
      return all.filter((n) => {
        const classAttr = n.attributes.get("class");
        return classAttr ? (" " + classAttr + " ").includes(q) : false;
      });
    },
  };
  defineProperties(node, {
    childNodes: {
      enumerable: true,
      get: () => CHILDNODES,
    },
    children: {
      enumerable: true,
      get: () => CHILDREN,
    },
  });
  if (nodeIsRoot)
    defineProperties(node, {
      all: {
        enumerable: true,
        get: () => ALL,
      },
      documentElement: {
        enumerable: true,
        get: () => CHILDREN.find((n) => n.nodeName === "HTML"),
      },
      head: {
        enumerable: true,
        get: () => {
          return CHILDREN.find((n) => n.nodeName === "HTML")?.children.find(
            (n) => n.nodeName === "HEAD",
          );
        },
      },
      body: {
        enumerable: true,
        get: () => {
          return CHILDREN.find((n) => n.nodeName === "HTML")?.children.find(
            (n) => n.nodeName === "BODY",
          );
        },
      },
      register: {
        enumerable: false,
        value: (child) => {
          ALL.push(child);
        },
      },
      deregister: {
        enumerable: false,
        value: (child) => {
          const idx = ALL.indexOf(child);
          if (idx > -1) ALL.splice(idx, 1);
        },
      },
    });
  else
    defineProperties(node, {
      innerHTML: {
        enumerable: false,
        get: () => innerHTML(node),
      },
      outerHTML: {
        enumerable: false,
        get: () => outerHTML(node),
      },
    });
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
    if (isObj(first) && !isNode(first)) attributes = new Map(Object.entries(first));
    else childNodes.push(convertToNode(first));
  }
  const nodes = args.map(convertToNode).filter(isNode);
  childNodes.push(...nodes);
  const node = createNode.call(this, toUpperCase(tagName), ...childNodes);
  const charset = attributes.get("charset");
  if (tagName === "meta" && charset) this.charset = toUpperCase(charset);
  defineProperties(node, {
    tagName: {
      enumerable: true,
      get: () => tagName,
    },
    attributes: {
      enumerable: true,
      get: () => attributes,
    },
    id: {
      enumerable: true,
      get: () => attributes.get("id") ?? "",
    },
    className: {
      enumerable: true,
      get: () => attributes.get("class") ?? "",
    },
  });
  node.hasAttribute = (attrName) => attributes.has(attrName);
  node.getAttribute = (attrName) => attributes.get(attrName) ?? null;
  node.setAttribute = (attrName, attrValue) => {
    attributes.set(attrName, attrValue);
  };
  node.removeAttribute = (attrName) => {
    attributes.delete(attrName);
  };
  node.hasAttributeNS = (_namespace, attrName) => attributes.has(attrName);
  node.getAttributeNS = (_namespace, attrName) => attributes.get(attrName) ?? null;
  node.setAttributeNS = (_namespace, attrName, attrValue) => {
    attributes.set(attrName, attrValue);
  };
  node.removeAttributeNS = (_namespace, attrName) => {
    attributes.delete(attrName);
  };
  node.closest = (selector) => {
    if (!selector) throw new Error("DomError: selector must be a string");
    if (node.matches(selector)) return node;
    let currentParent = node.parentNode;
    while (currentParent && currentParent.nodeName !== "#document") {
      if (currentParent.matches(selector)) return currentParent;
      currentParent = currentParent.parentNode;
    }
    return null;
  };
  return node;
}
/**
 * Creates a new `Document` like root node.
 *
 * @returns a new root node
 */
const createDocument = () => createNode.call(null, "#document");
export {
  matchesSelector as a,
  createNode as i,
  createDocument as n,
  selectorCache as o,
  createElement as r,
  createBasicNode as t,
};

//# sourceMappingURL=prototype-B-1mVBiB.js.map
