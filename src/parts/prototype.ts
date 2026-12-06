// prototype.ts
import { trim } from "./util.ts";
import { matchesSelector } from "./selectors.ts";
import {
  defineProperties,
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
 * Recursively collects all DOMNode descendants into the output array.
 * @param node The node to collect from
 * @param output Accumulator array
 */
const collectSubtree = (node: DOMNode, output: DOMNode[]) => {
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
 * @param node The node whose children to stringify
 * @returns textContent string
 */
const textContent = (node: ChildNode): string => {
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
const innerHTML = (node: DOMNode, depth = 0): string => {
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

  const childIsText = visibleCount === 1 && !firstVisibleIsTag;
  const space = depth && !childIsText ? "  ".repeat(depth) : "";
  const parts: string[] = [];
  for (let i = 0; i < childNodes.length; i++) {
    const child = childNodes[i];
    if (child.nodeName !== "#comment") {
      parts.push(isTag(child) ? outerHTML(child, depth) : space + child.nodeValue);
    }
  }
  return parts.join("\n");
};

/**
 * Generates HTML string for a node including its opening/closing tags
 * @param node The node to stringify
 * @param depth Current indentation depth
 * @returns outerHTML string
 */
const outerHTML = (node: DOMNode, depth = 0): string => {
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
  for (const [key, val] of attributes) {
    attrStr += ` ${key}="${trim(val)}"`;
  }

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
export function createBasicNode<T extends "#text" | "#comment">(
  nodeName: T,
  text: string,
): TextNode | CommentNode {
  return {
    nodeName,
    // nodeValue: nodeName !== "#text" ? `<${text}>` : text,
    nodeValue: text,
  } as TextNode | CommentNode;
}

function setupChildNode(child: ChildNode, parent: DOMNode | RootNode, ownerDocument?: RootNode) {
  defineProperties(child, {
    textContent: {
      enumerable: false,
      configurable: true,
      get: () => textContent(child),
      set: (newContent: string) => {
        if (isTag(child)) {
          child.replaceChildren();
          child.appendChild(createBasicNode("#text", newContent));
        } else {
          child.nodeValue = newContent;
        }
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

  // Define recursive before and after methods
  child.before = (...nodes: ChildNodeList) => {
    const validNodes = nodes.map(convertToNode).filter(isNode);
    const index = parent.childNodes.indexOf(child);
    if (index > -1) {
      parent.childNodes.splice(index, 0, ...validNodes);
      validNodes.forEach((n, i) => {
        if (isTag(n)) {
          const childIndex = (parent as DOMNode).children.indexOf(child as DOMNode);
          (parent as DOMNode).children.splice(childIndex + i, 0, n);
          ownerDocument?.register(n);
        }
        setupChildNode(n, parent, ownerDocument); // Setup new nodes
      });
    }
  };

  child.after = (...nodes: ChildNodeList) => {
    const validNodes = nodes.map(convertToNode).filter(isNode);
    const index = parent.childNodes.indexOf(child);
    if (index > -1) {
      parent.childNodes.splice(index + 1, 0, ...validNodes);
      validNodes.forEach((n: ChildNode, i: number) => {
        if (isTag(n)) {
          const childIndex = (parent as DOMNode).children.indexOf(child as DOMNode);
          (parent as DOMNode).children.splice(childIndex + 1 + i, 0, n);
          ownerDocument?.register(n);
        }
        setupChildNode(n, parent, ownerDocument); // Setup new nodes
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
export function createNode(
  this: RootNode | null,
  nodeName: string,
  ...childNodes: ChildNodeList
): Omit<DOMNode, "tagName" | "attributes"> | RootNode {
  const ALL: ChildElementList = [];
  const CHILDREN: ChildElementList = [];
  const CHILDNODES: ChildNodeList = [];
  const nodeIsRoot = nodeName === "#document";
  const ownerDocument = this && this.nodeName === "#document" ? this : undefined;

  const node = {
    nodeName,
    appendChild(child: ChildNode) {
      if (!isNode(child)) {
        throw new Error(`${DOM_ERROR} Invalid node.`);
      }
      CHILDNODES.push(child);
      if (isTag(child)) {
        ALL.push(child);
        CHILDREN.push(child);
        ownerDocument?.register(child);
      }

      setupChildNode(child, node as unknown as DOMNode, ownerDocument);
    },
    append(...nodes: ChildNodeList) {
      for (const child of nodes) {
        node.appendChild(child);
      }
    },
    cleanup: () => {
      CHILDREN.length = 0;
      CHILDNODES.length = 0;
    },

    // Root document methods
    ...(nodeName === "#document" && {
      createElement(
        tagName: keyof HTMLElementTagNameMap | keyof SVGElementTagNameMap,
        first?: NodeLikeAttributes | MaybeChildNode,
        ...rest: MaybeChildNode[]
      ) {
        return createElement.call(node as RootNode, tagName, first, ...rest);
      },
      createElementNS(
        _ns: string,
        tagName: keyof SVGElementTagNameMap & keyof HTMLElementTagNameMap,
        first?: NodeLikeAttributes | MaybeChildNode,
        ...rest: MaybeChildNode[]
      ) {
        return createElement.call(node as RootNode, tagName, first, ...rest);
      },
      createComment(content: string) {
        return createBasicNode("#comment", content);
      },
      createTextNode(content: string) {
        return createBasicNode("#text", content);
      },
      getElementById(id: string) {
        return ALL.find((n) => n.attributes.get("id") === id) ?? null;
      },
    }),

    // Element methods
    ...(!nodeIsRoot && {
      matches(selector: string) {
        return matchesSelector(node as unknown as DOMNode, selector);
      },
    }),
    // Shared methods
    contains: (childNode: DOMNode) => {
      if (!childNode || !isTag(childNode)) {
        throw new Error("DomError: the childNode parameter must be a valid DOMNode");
      }
      if ((node as DOMNode | RootNode).children.includes(childNode)) {
        return true;
      }

      let currentParent = childNode.parentNode;
      while (currentParent) {
        if (currentParent === node) {
          return true;
        }
        currentParent = currentParent.parentNode;
      }
      return false;
    },
    removeChild(childNode: ChildNode) {
      if (!childNode || !isNode(childNode)) {
        throw new Error("DomError: the childNode parameter must be a valid ChildNode");
      }

      if (isTag(childNode)) {
        const idx = CHILDREN.indexOf(childNode);
        if (idx > -1) CHILDREN.splice(idx, 1);
        deregisterSubtree(childNode, nodeIsRoot ? (node as unknown as RootNode) : ownerDocument);
      }

      const idx = CHILDNODES.indexOf(childNode);
      if (idx > -1) CHILDNODES.splice(idx, 1);
    },
    replaceChildren: (...newChildren: DOMNode[]) => {
      const registry = nodeIsRoot ? (node as unknown as RootNode) : ownerDocument;
      for (let i = 0; i < CHILDNODES.length; i++) {
        deregisterSubtree(CHILDNODES[i], registry);
      }
      CHILDNODES.length = 0;
      CHILDREN.length = 0;
      node.append(...newChildren);
    },
    querySelector(selector: string) {
      const all = nodeIsRoot
        ? ALL
        : (() => {
            const a: DOMNode[] = [];
            collectSubtree(node as unknown as DOMNode, a);
            return a;
          })();
      return all.find((n) => n.matches(selector)) ?? null;
    },
    querySelectorAll(selector: string) {
      const all = nodeIsRoot
        ? ALL
        : (() => {
            const a: DOMNode[] = [];
            collectSubtree(node as unknown as DOMNode, a);
            return a;
          })();
      return all.filter((n) => n.matches(selector));
    },
    getElementsByTagName(tagName: string) {
      const all = nodeIsRoot
        ? ALL
        : (() => {
            const a: DOMNode[] = [];
            collectSubtree(node as unknown as DOMNode, a);
            return a;
          })();
      if (tagName === "*") return all;
      const queryUpper = toUpperCase(tagName);
      return all.filter((n) => n.nodeName === queryUpper);
    },
    getElementsByClassName(className: string) {
      const all = nodeIsRoot
        ? ALL
        : (() => {
            const a: DOMNode[] = [];
            collectSubtree(node as unknown as DOMNode, a);
            return a;
          })();
      const q = " " + className + " ";
      return all.filter((n) => {
        const classAttr = n.attributes.get("class");
        return classAttr ? (" " + classAttr + " ").includes(q) : false;
      });
    },
  };

  // Define enumerable getters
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

  // Add root-specific properties
  if (nodeIsRoot) {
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
          const doc = CHILDREN.find((n) => n.nodeName === "HTML");
          return doc?.children.find((n) => n.nodeName === "HEAD");
        },
      },
      body: {
        enumerable: true,
        get: () => {
          const doc = CHILDREN.find((n) => n.nodeName === "HTML");
          return doc?.children.find((n) => n.nodeName === "BODY");
        },
      },
      register: {
        enumerable: false,
        value: (child: DOMNode) => {
          ALL.push(child);
        },
      },
      deregister: {
        enumerable: false,
        value: (child: DOMNode) => {
          const idx = ALL.indexOf(child);
          if (idx > -1) ALL.splice(idx, 1);
        },
      },
    });
  } else {
    // Add HTML generation methods
    defineProperties(node, {
      innerHTML: {
        enumerable: false,
        get: () => innerHTML(node as unknown as DOMNode),
      },
      outerHTML: {
        enumerable: false,
        get: () => outerHTML(node as unknown as DOMNode),
      },
    });
  }

  // Add any initial children
  if (childNodes?.length) {
    node.append(...childNodes);
  }

  return node as unknown as RootNode | Omit<DOMNode, "tagName" | "attributes">;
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
      attributes = new Map(Object.entries(first));
    } else {
      childNodes.push(convertToNode(first as string | number | ChildNode));
    }
  }

  // Add remaining children
  const nodes = args.map(convertToNode).filter(isNode);
  childNodes.push(...nodes);

  const node = createNode.call(this, toUpperCase(tagName), ...childNodes) as DOMNode;

  const charset = attributes.get("charset");
  if (tagName === "meta" && charset) {
    this.charset = toUpperCase(charset);
  }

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
  // define Element attributes methods
  node.hasAttribute = (attrName: string) => attributes.has(attrName);
  node.getAttribute = (attrName: string) => attributes.get(attrName) ?? null;
  node.setAttribute = (attrName: string, attrValue: string) => {
    attributes.set(attrName, attrValue);
  };
  node.removeAttribute = (attrName: string) => {
    attributes.delete(attrName);
  };
  node.hasAttributeNS = (_namespace: string, attrName: string) => attributes.has(attrName);
  node.getAttributeNS = (_namespace: string, attrName: string) => attributes.get(attrName) ?? null;
  node.setAttributeNS = (_namespace: string, attrName, attrValue: string) => {
    attributes.set(attrName, attrValue);
  };
  node.removeAttributeNS = (_namespace: string, attrName: string) => {
    attributes.delete(attrName);
  };
  // define Element parent selector
  node.closest = (selector: string) => {
    if (!selector) throw new Error("DomError: selector must be a string");
    if (node.matches(selector)) return node;
    let currentParent = node.parentNode as DOMNode;
    while (currentParent && currentParent.nodeName !== "#document") {
      if (currentParent.matches(selector)) {
        return currentParent;
      }
      currentParent = currentParent.parentNode as DOMNode;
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
export const createDocument = () => createNode.call(null, "#document") as RootNode;
