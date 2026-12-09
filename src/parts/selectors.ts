// selectors.ts
import type { DOMNode, MatchFunction, SelectorPart } from "./types.d.ts";
import { endsWith, startsWith, toLowerCase } from "./util.ts";

/**
 * Create a selector cache to help improve `match` based queries
 * (matches, querySelector, querySelectorAll).
 */
const createSelectorCache = () => {
  const cache = new Map<string, MatchFunction>();
  let hits = 0;
  let misses = 0;

  const hit = () => {
    hits += 1;
  };
  const miss = () => {
    misses += 1;
  };

  const getMatchFunction = (selector: string, maxSize = 100): MatchFunction => {
    let matchFn = cache.get(selector);

    if (!matchFn) {
      miss();
      // If cache is full, remove oldest entry
      if (cache.size >= maxSize) {
        const firstKey = cache.keys().next().value;
        cache.delete(firstKey as string);
      }

      // Parse selector parts once and create a matcher function
      const selectorGroups = selector.split(",").map((s) => parseSelector(s.trim()));

      matchFn = (node: DOMNode): boolean =>
        selectorGroups.some((parts) => parts.length > 0 && matchParts(node, parts));

      cache.set(selector, matchFn);
    } else {
      hit();
    }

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
    // prevent division by ZERO
    hitRate: hits / (hits + misses || 1),
  });

  return Object.assign(cache, { hit, miss, getMatchFunction, clear, getStats });
};

export const selectorCache = createSelectorCache();

// Selector RegExp, one match per simple selector: a compound selector such
// as `div.card` yields the tag part and the class part separately
const SELECTOR_REGEX = /(\*|[.#]?[\w-]+|\[[\w-]+(?:[*^$~|]?=[^\]]+)?\])/g;

/**
 * Parses a CSS selector string into an array of selector parts.
 * Each part represents a segment of the selector (e.g., tag name, class, id, attribute).
 * Combinators and pseudo selectors are not supported, they are ignored.
 * @param selector The CSS selector string to parse.
 * @returns An array of `SelectorPart` objects representing the parsed selector.
 */
const parseSelector = (selector: string): SelectorPart[] => {
  const parts: SelectorPart[] = [];
  const matches = selector.match(SELECTOR_REGEX) ?? [];

  for (const match of matches) {
    if (startsWith(match, "#")) {
      parts.push({ type: "#", name: "id", value: match.slice(1) });
    } else if (startsWith(match, ".")) {
      parts.push({ type: ".", name: "class", value: match.slice(1) });
    } else if (startsWith(match, "[")) {
      const inner = match.slice(1, -1);
      const eq = inner.indexOf("=");
      if (eq < 0) {
        parts.push({ type: "[", name: inner });
      } else {
        let name = inner.slice(0, eq);
        let op = "=";
        const last = name.charAt(name.length - 1);
        if (last === "*" || last === "^" || last === "$" || last === "~" || last === "|") {
          op = last + "=";
          name = name.slice(0, -1);
        }
        parts.push({ type: "[", name, value: inner.slice(eq + 1).replace(/['"]/g, ""), op });
      }
    } else {
      parts.push({ type: "", name: toLowerCase(match), value: match.toUpperCase() });
    }
  }
  return parts;
};

/**
 * Checks if a node matches pre-parsed selector parts.
 * @param node The `DOMNode` object to test against the selector.
 * @param parts Pre-parsed selector parts.
 * @returns `true` if the node matches the selector, `false` otherwise.
 */
const matchParts = (node: DOMNode, parts: SelectorPart[]): boolean =>
  parts.every((part) => {
    switch (part.type) {
      case "#": {
        return node.attributes.get("id") === part.value;
      }
      case ".": {
        const classAttr = node.attributes.get("class");
        return classAttr ? (" " + classAttr + " ").includes(" " + part.value + " ") : false;
      }
      case "[": {
        const attrValue = node.attributes.get(part.name);
        if (attrValue === undefined) return false;
        if (part.value === undefined) return true;
        switch (part.op) {
          case "*=":
            return attrValue.includes(part.value);
          case "^=":
            return startsWith(attrValue, part.value);
          case "$=":
            return endsWith(attrValue, part.value);
          case "~=":
            return (" " + attrValue + " ").includes(" " + part.value + " ");
          case "|=":
            return attrValue === part.value || startsWith(attrValue, part.value + "-");
          default:
            return attrValue === part.value;
        }
      }
      default: {
        // the universal selector matches every element, but not text,
        // comment or root nodes (their names start with "#")
        return part.value === "*"
          ? node.nodeName.charCodeAt(0) !== 35
          : node.nodeName === part.value;
      }
    }
  });

/**
 * Checks if a node matches one or mode CSS selectors.
 * @param node The `DOMNode` object to test against the selector.
 * @param selector The CSS selector string.
 * @returns `true` if the node matches the selector, `false` otherwise.
 */
export const matchesSelector = (node: DOMNode, selector: string): boolean => {
  const matcher = selectorCache.getMatchFunction(selector);
  return matcher(node);
};
