// prototype.ts
import { trim } from "./util.ts";
import { matchesSelector, selectorCache } from "./selectors.ts";
import {
  defineProperties,
  defineProperty,
  DOM_ERROR,
  isNode,
  isObj,
  isPrimitive,
  isTag,
  selfClosingTags,
  toUpperCase,
} from "./util.ts";

import type {
  ChildElementList,
  ChildNode,
  ChildNodeList,
  CommentNode,
  DOMNode,
  MaybeChildNode,
  NodeLikeAttributes,
  RootNode,
  TagNames,
  TextNode,
} from "./types.d.ts";

/**
 * Block level elements, they start on their own line when serialized
 * and they break the text flow when the text is rendered.
 */
const BLOCK_TAGS = new Set([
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
const isBlockTag = (node: ChildNode): boolean => isTag(node) && BLOCK_TAGS.has(node.nodeName);

/**
 * Checks whether a node was parsed inside a preformatted element,
 * the whitespace of such a node is meaningful.
 * @param node The node to check.
 * @returns `true` when the node is a preformatted element or a descendant of one.
 */
const isPreformatted = (node: ChildNode): boolean => {
  let current: ChildNode | undefined = node;
  while (current) {
    if (isTag(current) && (current.nodeName === "PRE" || current.nodeName === "TEXTAREA")) {
      return true;
    }
    current = current.parentNode as ChildNode | undefined;
  }
  return false;
};

/**
 * Collects all DOMNode descendants into the output array in document order.
 * The walk is iterative, the depth of the tree cannot overflow the stack.
 * @param node The node to collect from
 * @param output Accumulator array
 */
const collectSubtree = (node: DOMNode, output: DOMNode[]) => {
  const stack: DOMNode[] = [];
  const { children } = node;
  for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
  while (stack.length) {
    const current = stack.pop() as DOMNode;
    output.push(current);
    const currentChildren = current.children;
    for (let i = currentChildren.length - 1; i >= 0; i--) stack.push(currentChildren[i]);
  }
};

// Hidden per-node state, kept out of `Object.keys`/JSON by using symbols.
const PARENT = Symbol("parent");
const OWNER = Symbol("owner");
const REGISTRY = Symbol("registry");
const IS_ROOT = Symbol("root");
const TAG_NAME = Symbol("tagName");
const ATTRS = Symbol("attributes");

const parentNodeDescriptor: PropertyDescriptor = {
  enumerable: false,
  configurable: false,
  get(this: ChildNode) {
    return (this as unknown as Record<symbol, unknown>)[PARENT];
  },
};

const ownerDocumentDescriptor: PropertyDescriptor = {
  enumerable: false,
  configurable: false,
  get(this: ChildNode) {
    return (this as unknown as Record<symbol, unknown>)[OWNER];
  },
};

const textContentDescriptor: PropertyDescriptor = {
  enumerable: false,
  configurable: false,
  get(this: ChildNode) {
    return textContent(this);
  },
  set(this: ChildNode, newContent: string) {
    if (isTag(this)) {
      this.replaceChildren();
      this.appendChild(createBasicNode("#text", newContent));
    } else {
      this.nodeValue = newContent;
    }
  },
};

const idDescriptor: PropertyDescriptor = {
  enumerable: true,
  configurable: false,
  get(this: DOMNode) {
    return this.attributes.get("id") ?? "";
  },
};

const classNameDescriptor: PropertyDescriptor = {
  enumerable: true,
  configurable: false,
  get(this: DOMNode) {
    return this.attributes.get("class") ?? "";
  },
};

const tagNameDescriptor: PropertyDescriptor = {
  enumerable: true,
  configurable: false,
  get(this: DOMNode) {
    return (this as unknown as Record<symbol, unknown>)[TAG_NAME] as string;
  },
};

const attributesDescriptor: PropertyDescriptor = {
  enumerable: true,
  configurable: false,
  get(this: DOMNode) {
    return (this as unknown as Record<symbol, unknown>)[ATTRS] as Map<string, string>;
  },
};

const innerHTMLDescriptor: PropertyDescriptor = {
  enumerable: false,
  configurable: false,
  get(this: DOMNode) {
    return innerHTML(this);
  },
};

const innerTextDescriptor: PropertyDescriptor = {
  enumerable: false,
  configurable: false,
  get(this: DOMNode) {
    return innerText(this, isPreformatted(this));
  },
};

const preformattedDescriptor: PropertyDescriptor = {
  enumerable: false,
  configurable: false,
  get(this: ChildNode) {
    return isPreformatted(this);
  },
};

const outerHTMLDescriptor: PropertyDescriptor = {
  enumerable: false,
  configurable: false,
  get(this: DOMNode) {
    return outerHTML(this);
  },
};

function hasAttribute(this: DOMNode, attrName: string) {
  return this.attributes.has(attrName);
}

function getAttribute(this: DOMNode, attrName: string) {
  return this.attributes.get(attrName) ?? null;
}

function setAttribute(this: DOMNode, attrName: string, attrValue: string) {
  this.attributes.set(attrName, attrValue);
}

function removeAttribute(this: DOMNode, attrName: string) {
  this.attributes.delete(attrName);
}

function hasAttributeNS(this: DOMNode, _namespace: string, attrName: string) {
  return this.attributes.has(attrName);
}

function getAttributeNS(this: DOMNode, _namespace: string, attrName: string) {
  return this.attributes.get(attrName) ?? null;
}

function setAttributeNS(this: DOMNode, _namespace: string, attrName: string, attrValue: string) {
  this.attributes.set(attrName, attrValue);
}

function removeAttributeNS(this: DOMNode, _namespace: string, attrName: string) {
  this.attributes.delete(attrName);
}

function closest(this: DOMNode, selector: string) {
  if (!selector) throw new Error("DomError: selector must be a string");
  if (this.matches(selector)) return this;
  let currentParent = this.parentNode as DOMNode;
  while (currentParent && currentParent.nodeName !== "#document") {
    if (currentParent.matches(selector)) return currentParent;
    currentParent = currentParent.parentNode as DOMNode;
  }
  return null;
}

function removeNode(this: ChildNode) {
  (this.parentNode as DOMNode).removeChild(this);
}

function beforeNode(this: ChildNode, ...nodes: MaybeChildNode[]) {
  const parent = this.parentNode as DOMNode;
  const ownerDocument = registryOf(this as unknown as DOMNode);
  const validNodes = nodes.map(convertToNode).filter(isNode);
  const index = parent.childNodes.indexOf(this);
  if (index > -1) {
    parent.childNodes.splice(index, 0, ...validNodes);
    validNodes.forEach((n, i) => {
      if (isTag(n)) {
        const childIndex = parent.children.indexOf(this as DOMNode);
        parent.children.splice(childIndex + i, 0, n);
        ownerDocument?.register(n);
      }
      setupChildNode(n, parent, ownerDocument);
    });
  }
}

function afterNode(this: ChildNode, ...nodes: MaybeChildNode[]) {
  const parent = this.parentNode as DOMNode;
  const ownerDocument = registryOf(this as unknown as DOMNode);
  const validNodes = nodes.map(convertToNode).filter(isNode);
  const index = parent.childNodes.indexOf(this);
  if (index > -1) {
    parent.childNodes.splice(index + 1, 0, ...validNodes);
    validNodes.forEach((n: ChildNode, i: number) => {
      if (isTag(n)) {
        const childIndex = parent.children.indexOf(this as DOMNode);
        parent.children.splice(childIndex + 1 + i, 0, n);
        ownerDocument?.register(n);
      }
      setupChildNode(n, parent, ownerDocument);
    });
  }
}

const isRootNode = (node: DOMNode | RootNode) =>
  (node as unknown as Record<symbol, unknown>)[IS_ROOT] === true;

const registryOf = (node: DOMNode | RootNode): RootNode | undefined =>
  isRootNode(node)
    ? (node as RootNode)
    : ((node as unknown as Record<symbol, unknown>)[REGISTRY] as RootNode | undefined);

/**
 * Returns the flat list of element descendants for a root or element node.
 * @param node The node to query
 * @returns Element list
 */
const queryAll = (node: DOMNode | RootNode): ChildElementList => {
  if (isRootNode(node)) return (node as RootNode).all;
  const output: DOMNode[] = [];
  collectSubtree(node as DOMNode, output);
  return output;
};

function appendChild(this: DOMNode, child: ChildNode) {
  if (!isNode(child)) {
    throw new Error(`${DOM_ERROR} Invalid node.`);
  }
  const registry = registryOf(this as unknown as DOMNode);
  const ownerDocument = isRootNode(this as unknown as RootNode) ? undefined : registry;
  this.childNodes.push(child);
  if (isTag(child)) {
    this.children.push(child);
    registry?.register(child);
  }

  setupChildNode(child, this, ownerDocument);
}

function append(this: DOMNode, ...nodes: ChildNodeList) {
  for (let i = 0; i < nodes.length; i++) {
    this.appendChild(nodes[i]);
  }
}

function cleanup(this: DOMNode) {
  this.children.length = 0;
  this.childNodes.length = 0;
}

function contains(this: DOMNode | RootNode, childNode: DOMNode) {
  if (!childNode || !isTag(childNode)) {
    throw new Error("DomError: the childNode parameter must be a valid DOMNode");
  }
  if ((this as DOMNode).children.includes(childNode)) return true;

  let currentParent = childNode.parentNode;
  while (currentParent) {
    if (currentParent === this) return true;
    currentParent = currentParent.parentNode;
  }
  return false;
}

function removeChild(this: DOMNode | RootNode, childNode: ChildNode) {
  if (!childNode || !isNode(childNode)) {
    throw new Error("DomError: the childNode parameter must be a valid ChildNode");
  }

  if (isTag(childNode)) {
    const idx = (this as DOMNode).children.indexOf(childNode);
    if (idx > -1) (this as DOMNode).children.splice(idx, 1);
    deregisterSubtree(childNode, registryOf(this));
  }

  const idx = (this as DOMNode).childNodes.indexOf(childNode);
  if (idx > -1) (this as DOMNode).childNodes.splice(idx, 1);
}

function replaceChildren(this: DOMNode | RootNode, ...newChildren: DOMNode[]) {
  const registry = registryOf(this);
  for (let i = 0; i < (this as DOMNode).childNodes.length; i++) {
    deregisterSubtree((this as DOMNode).childNodes[i], registry);
  }
  (this as DOMNode).childNodes.length = 0;
  (this as DOMNode).children.length = 0;
  (this as DOMNode).append(...newChildren);
}

function querySelector(this: DOMNode | RootNode, selector: string) {
  const match = selectorCache.getMatchFunction(selector);
  return queryAll(this).find((n) => match(n)) ?? null;
}

function querySelectorAll(this: DOMNode | RootNode, selector: string) {
  const match = selectorCache.getMatchFunction(selector);
  return queryAll(this).filter((n) => match(n));
}

function getElementsByTagName(this: DOMNode | RootNode, tagName: string) {
  const all = queryAll(this);
  if (tagName === "*") return all;
  const queryUpper = toUpperCase(tagName);
  return all.filter((n) => n.nodeName === queryUpper);
}

function getElementsByClassName(this: DOMNode | RootNode, className: string) {
  const q = " " + className + " ";
  return queryAll(this).filter((n) => {
    const classAttr = n.attributes.get("class");
    return classAttr ? (" " + classAttr + " ").includes(q) : false;
  });
}

function matches(this: DOMNode, selector: string) {
  return matchesSelector(this, selector);
}

function createElementNS(
  this: RootNode,
  _ns: string,
  tagName: TagNames,
  first?: NodeLikeAttributes | MaybeChildNode,
  ...rest: MaybeChildNode[]
) {
  return createElement.call(this, tagName, first, ...rest);
}

function createComment(content: string): CommentNode {
  return createBasicNode("#comment", content) as CommentNode;
}

function createTextNode(content: string): TextNode {
  return createBasicNode("#text", content) as TextNode;
}

function getElementById(this: RootNode, id: string) {
  return this.all.find((n) => n.attributes.get("id") === id) ?? null;
}

function registerChild(this: RootNode, child: DOMNode) {
  this.all.push(child);
}

function deregisterChild(this: RootNode, child: DOMNode) {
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

const documentElementDescriptor: PropertyDescriptor = {
  enumerable: true,
  configurable: false,
  get(this: RootNode) {
    return this.children.find((n) => n.nodeName === "HTML");
  },
};

const headDescriptor: PropertyDescriptor = {
  enumerable: true,
  configurable: false,
  get(this: RootNode) {
    const doc = this.children.find((n) => n.nodeName === "HTML");
    return doc?.children.find((n) => n.nodeName === "HEAD");
  },
};

const bodyDescriptor: PropertyDescriptor = {
  enumerable: true,
  configurable: false,
  get(this: RootNode) {
    const doc = this.children.find((n) => n.nodeName === "HTML");
    return doc?.children.find((n) => n.nodeName === "BODY");
  },
};

/**
 * Removes a node and all of its element descendants from the document's flat
 * registry. Text/comment nodes are never registered, so they are ignored.
 * @param child The removed node
 * @param ownerDocument The root node whose registry should be cleaned up
 */
const deregisterSubtree = (child: ChildNode, ownerDocument?: RootNode) => {
  if (!isTag(child) || !ownerDocument) return;

  const subtree: DOMNode[] = [child];
  collectSubtree(child, subtree);
  for (let i = 0; i < subtree.length; i++) {
    subtree[i].cleanup();
    ownerDocument.deregister(subtree[i]);
  }
};

/**
 * Generates text string from node's children textContent.
 * The comment nodes are not part of the text content, the same way the
 * native DOM API does it. The walk is iterative, the depth of the tree
 * cannot overflow the stack.
 * @param node The node whose children to stringify
 * @returns textContent string
 */
type TextTask = { kind: "node"; node: ChildNode } | { kind: "raw"; value: string };

const textContent = (node: ChildNode): string => {
  const parts: string[] = [];
  const stack: TextTask[] = [{ kind: "node", node }];

  while (stack.length) {
    const task = stack.pop() as TextTask;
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

    // build the child sequence in order, then push it reversed: a line break
    // is only added around block level children, inline children keep the
    // text together
    const sequence: TextTask[] = [];
    let previousBlock = false;
    let first = true;
    for (let i = 0; i < childNodes.length; i++) {
      const child = childNodes[i];
      if (child.nodeName === "#comment") continue;
      const block = isBlockTag(child);
      if (!first && (previousBlock || block)) sequence.push({ kind: "raw", value: "\n" });
      sequence.push({ kind: "node", node: child });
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
const collapseWhitespace = (text: string): string => text.replace(/\s+/g, " ");

/**
 * Removes the trailing horizontal whitespace of the last line.
 * @param text The text to trim.
 * @returns The trimmed text.
 */
const trimLineEnd = (text: string): string => text.replace(/[^\S\n]+$/, "");

/**
 * Generates the rendered text of a node, the way a browser renders it:
 * block level elements break the text flow, inline elements do not,
 * whitespace runs collapse into a single space and the text of `pre`
 * elements and their descendants is kept as it is. The walk is iterative,
 * the depth of the tree cannot overflow the stack.
 * @param node The node to stringify
 * @param preserve Whether the whitespace of the node is meaningful
 * @returns innerText string
 */
type InnerTextTask =
  | { kind: "node"; node: DOMNode; preserve: boolean }
  | { kind: "text"; value: string; keep: boolean }
  | { kind: "sep" }
  | { kind: "trim" };

const innerText = (node: DOMNode, preserve: boolean): string => {
  const rootKeep = preserve || node.nodeName === "PRE" || node.nodeName === "TEXTAREA";
  let output = "";
  const stack: InnerTextTask[] = [{ kind: "node", node, preserve }];

  while (stack.length) {
    const task = stack.pop() as InnerTextTask;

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

    const current = task.node;
    const { childNodes, nodeName } = current;
    if (nodeName === "SCRIPT" || nodeName === "STYLE") continue;
    if (nodeName === "BR") {
      output += "\n";
      continue;
    }
    if (!childNodes.length) continue;

    const keep = task.preserve || nodeName === "PRE" || nodeName === "TEXTAREA";
    const sequence: InnerTextTask[] = [];
    let previousBlock = false;
    let first = true;

    for (let i = 0; i < childNodes.length; i++) {
      const child = childNodes[i];
      if (child.nodeName === "#comment") continue;

      // script and style are not rendered, they neither break the text flow nor add text
      if (isTag(child) && (child.nodeName === "SCRIPT" || child.nodeName === "STYLE")) continue;

      const block = isBlockTag(child);
      if (!keep && !first && (previousBlock || block)) sequence.push({ kind: "sep" });

      if (!isTag(child)) {
        sequence.push({ kind: "text", value: child.nodeValue, keep });
      } else {
        sequence.push({ kind: "node", node: child, preserve: keep });
      }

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
const escapeAttribute = (value: string): string =>
  value.includes('"') ? value.replace(/"/g, "&quot;") : value;

/**
 * Escapes the "<" of a text node, so a text node can never be re-parsed as a
 * tag when the node is serialized. The content of script and style elements
 * is raw text and is not escaped.
 * @param value The text content.
 * @returns The escaped text.
 */
const escapeText = (value: string): string =>
  value.includes("<") ? value.replace(/</g, "&lt;") : value;

type SerializeTask =
  | { kind: "node"; node: DOMNode; depth: number; indented: boolean }
  | { kind: "children"; node: DOMNode; depth: number }
  | { kind: "raw"; value: string };

const serialize = (initial: SerializeTask): string => {
  const parts: string[] = [];
  const stack: SerializeTask[] = [initial];

  while (stack.length) {
    const task = stack.pop() as SerializeTask;

    if (task.kind === "raw") {
      parts.push(task.value);
      continue;
    }

    if (task.kind === "children") {
      const { node, depth } = task;
      const { childNodes } = node;
      const rawText = node.nodeName === "SCRIPT" || node.nodeName === "STYLE";
      const sequence: SerializeTask[] = [];
      let previousBlock = false;
      let first = true;

      for (let i = 0; i < childNodes.length; i++) {
        const child = childNodes[i];
        if (child.nodeName === "#comment") continue;

        const block = isBlockTag(child);
        // a line break is only added around block level children,
        // inline children are serialized without any whitespace between them
        if (!first && (previousBlock || block)) sequence.push({ kind: "raw", value: "\n" });
        if (isTag(child)) {
          sequence.push({ kind: "node", node: child, depth, indented: block });
        } else {
          sequence.push({
            kind: "raw",
            value: rawText ? child.nodeValue : escapeText(child.nodeValue),
          });
        }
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
    for (const [key, val] of attributes) {
      attrStr += ` ${key}="${escapeAttribute(trim(val))}"`;
    }

    const sequence: SerializeTask[] = [
      { kind: "raw", value: `${space}<${tagName}${attrStr}${isSelfClosing ? " /" : ""}>` },
    ];
    if (visibleCount) {
      if (hasBlockChild) sequence.push({ kind: "raw", value: "\n" });
      sequence.push({ kind: "children", node, depth: depth + 1 });
      if (hasBlockChild) sequence.push({ kind: "raw", value: `\n${space}` });
    }
    sequence.push({ kind: "raw", value: !isSelfClosing ? `</${tagName}>` : "" });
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
const innerHTML = (node: DOMNode, depth = 0): string =>
  serialize({ kind: "children", node, depth });

/**
 * Generates HTML string for a node including its opening/closing tags
 * @param node The node to stringify
 * @param depth Current indentation depth
 * @returns outerHTML string
 */
const outerHTML = (node: DOMNode, depth = 0, indented = true): string =>
  serialize({ kind: "node", node, depth, indented });

/**
 * Creates a basic text or comment node.
 * @param nodeName The node name ("#text" or "#comment").
 * @param text The text content of the node.
 * @returns A TextNode or CommentNode object.
 */
export function createBasicNode<T extends "#text" | "#comment">(
  nodeName: T,
  text: string,
): TextNode | CommentNode {
  const node = Object.create(textProto) as TextNode | CommentNode;
  node.nodeName = nodeName;
  node.nodeValue = text;
  return node;
}

function setupChildNode(child: ChildNode, parent: DOMNode | RootNode, ownerDocument?: RootNode) {
  const state = child as unknown as Record<symbol, unknown>;
  state[PARENT] = parent;
  state[OWNER] = ownerDocument;
  if (state[REGISTRY] === undefined && ownerDocument) state[REGISTRY] = ownerDocument;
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
export function createNode(
  this: RootNode | null,
  nodeName: string,
  ...childNodes: ChildNodeList
): Omit<DOMNode, "tagName" | "attributes"> | RootNode {
  const nodeIsRoot = nodeName === "#document";
  const ownerDocument = this && this.nodeName === "#document" ? this : undefined;
  const node = Object.create(nodeIsRoot ? treeProto : elementProto) as
    | Omit<DOMNode, "tagName" | "attributes">
    | RootNode;

  node.nodeName = nodeName;
  (node as unknown as Record<string, unknown>).childNodes = [];
  (node as unknown as Record<string, unknown>).children = [];
  (node as unknown as Record<symbol, unknown>)[IS_ROOT] = nodeIsRoot;
  (node as unknown as Record<symbol, unknown>)[OWNER] = ownerDocument;
  (node as unknown as Record<symbol, unknown>)[REGISTRY] = nodeIsRoot ? node : ownerDocument;

  if (nodeIsRoot) {
    const root = node as RootNode;
    (root as unknown as Record<string, unknown>).all = [];
    root.createElement = createElement;
    root.createElementNS = createElementNS as RootNode["createElementNS"];
    root.createComment = createComment;
    root.createTextNode = createTextNode;
    root.getElementById = getElementById;
    defineProperties(root, {
      documentElement: documentElementDescriptor,
      head: headDescriptor,
      body: bodyDescriptor,
      register: { enumerable: false, value: registerChild },
      deregister: { enumerable: false, value: deregisterChild },
    });
  }

  // Add any initial children
  if (childNodes?.length) {
    (node as RootNode).append(...childNodes);
  }

  return node;
}

const convertToNode = (n: string | number | ChildNode) => {
  if (isPrimitive(n)) {
    const s = String(n);
    if (s.startsWith("<!--")) {
      return createBasicNode("#comment", s);
    }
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
export function createElement(
  this: RootNode,
  tagName: TagNames,
  first?: NodeLikeAttributes | MaybeChildNode,
  ...args: MaybeChildNode[]
): DOMNode {
  const childNodes: ChildNodeList = [];
  let attributes = new Map<string, string>();

  // Handle first argument
  if (first) {
    if (isObj(first) && !isNode(first)) {
      // Convert attributes object to Map
      const source = first as NodeLikeAttributes;
      const keys = Object.keys(source);
      for (let i = 0; i < keys.length; i++) {
        attributes.set(keys[i], source[keys[i]]);
      }
    } else {
      childNodes.push(convertToNode(first as string | number | ChildNode));
    }
  }

  // Add remaining children
  for (let i = 0; i < args.length; i++) {
    const child = convertToNode(args[i]);
    if (isNode(child)) childNodes.push(child);
  }

  const node = createNode.call(this, toUpperCase(tagName), ...childNodes) as DOMNode;
  (node as unknown as Record<symbol, unknown>)[TAG_NAME] = tagName;
  (node as unknown as Record<symbol, unknown>)[ATTRS] = attributes;

  const charset = attributes.get("charset");
  if (tagName === "meta" && charset) {
    this.charset = toUpperCase(charset);
  }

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
export const createDocument = () => createNode.call(null, "#document") as RootNode;
