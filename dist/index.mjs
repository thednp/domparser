import { ATTR_REGEX, DOM_ERROR, charCodeAt, decodeEntities, defineProperties, defineProperty, endsWith, escape, fromCharCode, getAttributes, getBaseAttributes, getTagCase, getTagName, isNode, isObj, isPrimitive, isRoot, isTag, selfClosingTags, startsWith, toLowerCase, toUpperCase, tokenize, trim } from "./util-52ff1ed7.mjs";
import { createBasicNode, createDocument, createElement, createNode, matchesSelector, selectorCache } from "./prototype-0f701be0.mjs";
import { LoadError, fetchPage, parsePage } from "./load.mjs";
import { Parser } from "./parser.mjs";
import { DomParser } from "./dom-parser.mjs";
// src/index.ts
const version = "0.4.0";
export { ATTR_REGEX, DOM_ERROR, DomParser, LoadError, Parser, charCodeAt, createBasicNode, createDocument, createElement, createNode, decodeEntities, defineProperties, defineProperty, endsWith, escape, fetchPage, fromCharCode, getAttributes, getBaseAttributes, getTagCase, getTagName, isNode, isObj, isPrimitive, isRoot, isTag, matchesSelector, parsePage, selectorCache, selfClosingTags, startsWith, toLowerCase, toUpperCase, tokenize, trim, version };

//# sourceMappingURL=index.mjs.map