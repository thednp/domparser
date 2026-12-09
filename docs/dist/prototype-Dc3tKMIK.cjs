const require_util = require("./util-Ceg_aici.cjs");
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
      matchFn = (node) =>
        selectorGroups.some((parts) => parts.length > 0 && matchParts(node, parts));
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
    hitRate: hits / (hits + misses || 1),
  });
  return Object.assign(cache, {
    hit,
    miss,
    getMatchFunction,
    clear,
    getStats,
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
  for (const match of matches)
    if (require_util.startsWith(match, "#"))
      parts.push({
        type: "#",
        name: "id",
        value: match.slice(1),
      });
    else if (require_util.startsWith(match, "."))
      parts.push({
        type: ".",
        name: "class",
        value: match.slice(1),
      });
    else if (require_util.startsWith(match, "[")) {
      const inner = match.slice(1, -1);
      const eq = inner.indexOf("=");
      if (eq < 0)
        parts.push({
          type: "[",
          name: inner,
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
          op,
        });
      }
    } else
      parts.push({
        type: "",
        name: require_util.toLowerCase(match),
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
        if (attrValue === void 0) return false;
        if (part.value === void 0) return true;
        switch (part.op) {
          case "*=":
            return attrValue.includes(part.value);
          case "^=":
            return require_util.startsWith(attrValue, part.value);
          case "$=":
            return require_util.endsWith(attrValue, part.value);
          case "~=":
            return (" " + attrValue + " ").includes(" " + part.value + " ");
          case "|=":
            return attrValue === part.value || require_util.startsWith(attrValue, part.value + "-");
          default:
            return attrValue === part.value;
        }
      }
      default:
        return part.value === "*"
          ? node.nodeName.charCodeAt(0) !== 35
          : node.nodeName === part.value;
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
  "UL",
]);
/**
 * Checks whether a node is a block level element.
 * @param node The node to check.
 * @returns `true` when the node is a block level element.
 */
const isBlockTag = (node) => require_util.isTag(node) && BLOCK_TAGS.has(node.nodeName);
/**
 * Checks whether a node was parsed inside a preformatted element,
 * the whitespace of such a node is meaningful.
 * @param node The node to check.
 * @returns `true` when the node is a preformatted element or a descendant of one.
 */
const isPreformatted = (node) => {
  let current = node;
  while (current) {
    if (
      require_util.isTag(current) &&
      (current.nodeName === "PRE" || current.nodeName === "TEXTAREA")
    )
      return true;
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
  },
};
const ownerDocumentDescriptor = {
  enumerable: false,
  configurable: false,
  get() {
    return this[OWNER];
  },
};
const textContentDescriptor = {
  enumerable: false,
  configurable: false,
  get() {
    return textContent(this);
  },
  set(newContent) {
    if (require_util.isTag(this)) {
      this.replaceChildren();
      this.appendChild(createBasicNode("#text", newContent));
    } else this.nodeValue = newContent;
  },
};
const idDescriptor = {
  enumerable: true,
  configurable: false,
  get() {
    return this.attributes.get("id") ?? "";
  },
};
const classNameDescriptor = {
  enumerable: true,
  configurable: false,
  get() {
    return this.attributes.get("class") ?? "";
  },
};
const tagNameDescriptor = {
  enumerable: true,
  configurable: false,
  get() {
    return this[TAG_NAME];
  },
};
const attributesDescriptor = {
  enumerable: true,
  configurable: false,
  get() {
    return this[ATTRS];
  },
};
const innerHTMLDescriptor = {
  enumerable: false,
  configurable: false,
  get() {
    return innerHTML(this);
  },
};
const innerTextDescriptor = {
  enumerable: false,
  configurable: false,
  get() {
    return innerText(this, isPreformatted(this));
  },
};
const preformattedDescriptor = {
  enumerable: false,
  configurable: false,
  get() {
    return isPreformatted(this);
  },
};
const outerHTMLDescriptor = {
  enumerable: false,
  configurable: false,
  get() {
    return outerHTML(this);
  },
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
  const validNodes = nodes.map(convertToNode).filter(require_util.isNode);
  const index = parent.childNodes.indexOf(this);
  if (index > -1) {
    parent.childNodes.splice(index, 0, ...validNodes);
    validNodes.forEach((n, i) => {
      if (require_util.isTag(n)) {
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
  const validNodes = nodes.map(convertToNode).filter(require_util.isNode);
  const index = parent.childNodes.indexOf(this);
  if (index > -1) {
    parent.childNodes.splice(index + 1, 0, ...validNodes);
    validNodes.forEach((n, i) => {
      if (require_util.isTag(n)) {
        const childIndex = parent.children.indexOf(this);
        parent.children.splice(childIndex + 1 + i, 0, n);
        ownerDocument?.register(n);
      }
      setupChildNode(n, parent, ownerDocument);
    });
  }
}
const isRootNode = (node) => node[IS_ROOT] === true;
const registryOf = (node) => (isRootNode(node) ? node : node[REGISTRY]);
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
  if (!require_util.isNode(child)) throw new Error(`${require_util.DOM_ERROR} Invalid node.`);
  const registry = registryOf(this);
  const ownerDocument = isRootNode(this) ? void 0 : registry;
  this.childNodes.push(child);
  if (require_util.isTag(child)) {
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
  if (!childNode || !require_util.isTag(childNode))
    throw new Error("DomError: the childNode parameter must be a valid DOMNode");
  if (this.children.includes(childNode)) return true;
  let currentParent = childNode.parentNode;
  while (currentParent) {
    if (currentParent === this) return true;
    currentParent = currentParent.parentNode;
  }
  return false;
}
function removeChild(childNode) {
  if (!childNode || !require_util.isNode(childNode))
    throw new Error("DomError: the childNode parameter must be a valid ChildNode");
  if (require_util.isTag(childNode)) {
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
  return queryAll(this).find((n) => n.matches(selector)) ?? null;
}
function querySelectorAll(selector) {
  return queryAll(this).filter((n) => n.matches(selector));
}
function getElementsByTagName(tagName) {
  const all = queryAll(this);
  if (tagName === "*") return all;
  const queryUpper = require_util.toUpperCase(tagName);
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
  getElementsByClassName,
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
  after: afterNode,
});
Object.defineProperties(elementProto, {
  textContent: textContentDescriptor,
  parentNode: parentNodeDescriptor,
  parentElement: parentNodeDescriptor,
  ownerDocument: ownerDocumentDescriptor,
  innerHTML: innerHTMLDescriptor,
  innerText: innerTextDescriptor,
  outerHTML: outerHTMLDescriptor,
  preformatted: preformattedDescriptor,
});
const textProto = Object.assign(Object.create(null), {
  remove: removeNode,
  before: beforeNode,
  after: afterNode,
});
Object.defineProperties(textProto, {
  textContent: textContentDescriptor,
  parentNode: parentNodeDescriptor,
  parentElement: parentNodeDescriptor,
  ownerDocument: ownerDocumentDescriptor,
  preformatted: preformattedDescriptor,
});
const documentElementDescriptor = {
  enumerable: true,
  configurable: false,
  get() {
    return this.children.find((n) => n.nodeName === "HTML");
  },
};
const headDescriptor = {
  enumerable: true,
  configurable: false,
  get() {
    return this.children
      .find((n) => n.nodeName === "HTML")
      ?.children.find((n) => n.nodeName === "HEAD");
  },
};
const bodyDescriptor = {
  enumerable: true,
  configurable: false,
  get() {
    return this.children
      .find((n) => n.nodeName === "HTML")
      ?.children.find((n) => n.nodeName === "BODY");
  },
};
/**
 * Removes a node and all of its element descendants from the document's flat
 * registry. Text/comment nodes are never registered, so they are ignored.
 * @param child The removed node
 * @param ownerDocument The root node whose registry should be cleaned up
 */
const deregisterSubtree = (child, ownerDocument) => {
  if (!require_util.isTag(child) || !ownerDocument) return;
  const subtree = [child];
  collectSubtree(child, subtree);
  for (let i = 0; i < subtree.length; i++) {
    subtree[i].cleanup();
    ownerDocument.deregister(subtree[i]);
  }
};
const textContent = (node) => {
  const parts = [];
  const stack = [
    {
      kind: "node",
      node,
    },
  ];
  while (stack.length) {
    const task = stack.pop();
    if (task.kind === "raw") {
      parts.push(task.value);
      continue;
    }
    const current = task.node;
    if (!require_util.isTag(current)) {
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
      if (!first && (previousBlock || block))
        sequence.push({
          kind: "raw",
          value: "\n",
        });
      sequence.push({
        kind: "node",
        node: child,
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
  const stack = [
    {
      kind: "node",
      node,
      preserve,
    },
  ];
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
      if (require_util.isTag(child) && (child.nodeName === "SCRIPT" || child.nodeName === "STYLE"))
        continue;
      const block = isBlockTag(child);
      if (!keep && !first && (previousBlock || block)) sequence.push({ kind: "sep" });
      if (!require_util.isTag(child))
        sequence.push({
          kind: "text",
          value: child.nodeValue,
          keep,
        });
      else
        sequence.push({
          kind: "node",
          node: child,
          preserve: keep,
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
const escapeAttribute = (value) => (value.includes('"') ? value.replace(/"/g, "&quot;") : value);
/**
 * Escapes the "<" of a text node, so a text node can never be re-parsed as a
 * tag when the node is serialized. The content of script and style elements
 * is raw text and is not escaped.
 * @param value The text content.
 * @returns The escaped text.
 */
const escapeText = (value) => (value.includes("<") ? value.replace(/</g, "&lt;") : value);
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
        if (!first && (previousBlock || block))
          sequence.push({
            kind: "raw",
            value: "\n",
          });
        if (require_util.isTag(child))
          sequence.push({
            kind: "node",
            node: child,
            depth,
            indented: block,
          });
        else
          sequence.push({
            kind: "raw",
            value: rawText ? child.nodeValue : escapeText(child.nodeValue),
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
    const isSelfClosing = require_util.selfClosingTags.has(tagName);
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
    for (const [key, val] of attributes)
      attrStr += ` ${key}="${escapeAttribute(require_util.trim(val))}"`;
    const sequence = [
      {
        kind: "raw",
        value: `${space}<${tagName}${attrStr}${isSelfClosing ? " /" : ""}>`,
      },
    ];
    if (visibleCount) {
      if (hasBlockChild)
        sequence.push({
          kind: "raw",
          value: "\n",
        });
      sequence.push({
        kind: "children",
        node,
        depth: depth + 1,
      });
      if (hasBlockChild)
        sequence.push({
          kind: "raw",
          value: `\n${space}`,
        });
    }
    sequence.push({
      kind: "raw",
      value: !isSelfClosing ? `</${tagName}>` : "",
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
const innerHTML = (node, depth = 0) =>
  serialize({
    kind: "children",
    node,
    depth,
  });
/**
 * Generates HTML string for a node including its opening/closing tags
 * @param node The node to stringify
 * @param depth Current indentation depth
 * @returns outerHTML string
 */
const outerHTML = (node, depth = 0, indented = true) =>
  serialize({
    kind: "node",
    node,
    depth,
    indented,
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
    require_util.defineProperties(root, {
      documentElement: documentElementDescriptor,
      head: headDescriptor,
      body: bodyDescriptor,
      register: {
        enumerable: false,
        value: registerChild,
      },
      deregister: {
        enumerable: false,
        value: deregisterChild,
      },
    });
  }
  if (childNodes?.length) node.append(...childNodes);
  return node;
}
const convertToNode = (n) => {
  if (require_util.isPrimitive(n)) {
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
    if (require_util.isObj(first) && !require_util.isNode(first)) {
      const source = first;
      const keys = Object.keys(source);
      for (let i = 0; i < keys.length; i++) attributes.set(keys[i], source[keys[i]]);
    } else childNodes.push(convertToNode(first));
  }
  for (let i = 0; i < args.length; i++) {
    const child = convertToNode(args[i]);
    if (require_util.isNode(child)) childNodes.push(child);
  }
  const node = createNode.call(this, require_util.toUpperCase(tagName), ...childNodes);
  node[TAG_NAME] = tagName;
  node[ATTRS] = attributes;
  const charset = attributes.get("charset");
  if (tagName === "meta" && charset) this.charset = require_util.toUpperCase(charset);
  require_util.defineProperty(node, "tagName", tagNameDescriptor);
  require_util.defineProperty(node, "attributes", attributesDescriptor);
  require_util.defineProperty(node, "id", idDescriptor);
  require_util.defineProperty(node, "className", classNameDescriptor);
  return node;
}
/**
 * Creates a new `Document` like root node.
 *
 * @returns a new root node
 */
const createDocument = () => createNode.call(null, "#document");
Object.defineProperty(exports, "createBasicNode", {
  enumerable: true,
  get: function () {
    return createBasicNode;
  },
});
Object.defineProperty(exports, "createDocument", {
  enumerable: true,
  get: function () {
    return createDocument;
  },
});
Object.defineProperty(exports, "createElement", {
  enumerable: true,
  get: function () {
    return createElement;
  },
});
Object.defineProperty(exports, "createNode", {
  enumerable: true,
  get: function () {
    return createNode;
  },
});
Object.defineProperty(exports, "matchesSelector", {
  enumerable: true,
  get: function () {
    return matchesSelector;
  },
});
Object.defineProperty(exports, "selectorCache", {
  enumerable: true,
  get: function () {
    return selectorCache;
  },
});

//# sourceMappingURL=prototype-Dc3tKMIK.cjs.map
