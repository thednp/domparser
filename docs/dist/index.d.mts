import { ChildElementList, ChildLike, ChildNode, ChildNodeList, CommentLike, CommentNode, DOMNode, DOMNodeAttributes, DomParserOptions, DomParserRepair, DomParserResult, ElementAPI, GetAttributesOptions, HTMLToken, MatchFunction, MaybeChildNode, MaybeChildNodeList, NodeAPI, NodeLike, NodeLikeAttributes, ParseResult, ParserOptions, RootLike, RootNode, SelectorPart, TagAttr, TagNames, TextLike, TextNode, TextOrComment, TextToken, TokenizerOptions } from "./types-9cb7b389.mjs";
import { createBasicNode, createDocument, createElement, createNode } from "./dom.mjs";
import { FetchPageOptions, LoadError, Page, PageArticle, PageField, PageHeading, PageLink, PageScript, PageSpa, ParsePageOptions, ToTextOptions, fetchPage, parsePage } from "./load.mjs";
import { Parser } from "./parser.mjs";
import { DomParser } from "./dom-parser.mjs";
export declare const ATTR_REGEX: RegExp;
/**
 * Decodes the character references of a string: the named XML entities
 * (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&apos;`) and the numeric references
 * (decimal `&#160;` and hexadecimal `&#x1F;`). Unknown references are kept
 * as they are, invalid code points become `�`, the same way a browser
 * replaces them.
 * @param value the string to decode
 * @returns the decoded string
 */
export declare const decodeEntities: (value: string) => string;
/**
 * Get attributes from a string token and return an object
 * @param token the string token
 * @param decode Whether to decode the character references of the values
 * @returns the attributes object
 */
export declare const getBaseAttributes: (token: string, decode?: boolean) => NodeLikeAttributes;
/**
 * Get attributes from a string token and return an object.
 * In addition to the base tool, this also filters configured
 * unsafe attributes.
 * @param tagStr the string token
 * @param config an optional set of options
 * @returns the attributes object
 */
export declare const getAttributes: (tagStr: string, config?: Partial<GetAttributesOptions>) => NodeLikeAttributes;
/**
 * Converts a string to lowercase.
 * @param str The string to convert.
 * @returns The lowercase string.
 */
export declare const toLowerCase: (str: string) => string;
/**
 * Converts a string to uppercase.
 * @param str The string to convert.
 * @returns The uppercase string.
 */
export declare const toUpperCase: (str: string) => string;
/**
 * Cached case variants of a tag name.
 */
export type TagCase = {
  lower: string;
  upper: string;
  component: boolean;
};
/**
 * Returns the cached case variants of a tag name.
 * The lower case name is used for the self closing tag lookup,
 * the upper case name is used as the node name and a tag name that
 * starts with an upper case letter or contains a dash is a component.
 * @param tagName The tag name.
 * @returns The cached case variants.
 */
export declare const getTagCase: (tagName: string) => TagCase;
/**
 * Checks if a string starts with a specified prefix.
 * @param str The string to check.
 * @param prefix The prefix to search for.
 * @param position The position to start looking from.
 * @returns `true` if the string starts with the prefix, `false` otherwise.
 */
export declare const startsWith: (str: string, prefix: string, position?: number) => boolean;
/**
 * Checks if a string ends with a specified suffix.
 * @param str The string to check.
 * @param suffix The suffix to search for.
 * @param position The position to start looking from.
 * @returns `true` if the string ends with the suffix, `false` otherwise.
 */
export declare const endsWith: (str: string, suffix: string, position?: number) => boolean;
/**
 * Creates a string from a character code.
 * @param char The character code.
 * @returns The string representation of the character code.
 */
export declare const fromCharCode: (char: number) => string;
/**
 * Returns the character code at a specific index in a string.
 * @param str The string to check.
 * @param index The index of the character to get the code for.
 * @returns The character code at the specified index.
 */
export declare const charCodeAt: (str: string, index: number) => number;
/**
 * Defines a property on an object.
 * @param obj The object to define the property on.
 * @param propName The name of the property.
 * @param desc The property descriptor.
 * @returns The object after defining the property.
 */
export declare const defineProperty: <T extends Record<string, unknown>>(obj: T, propName: PropertyKey, desc: PropertyDescriptor) => T;
/**
 * Defines multiple properties on an object.
 * @param obj The object to define properties on.
 * @param props An object where keys are property names and values are property descriptors.
 * @returns The object after defining the properties.
 */
export declare const defineProperties: <T extends Record<string, unknown>>(obj: T, props: Record<PropertyKey, PropertyDescriptor>) => T;
/**
 * Checks if a node is an object.
 * @param node The object to check.
 * @returns `true` if the node is an object, `false` otherwise.
 */
export declare const isObj: (node: unknown) => node is object;
/**
 * Checks if a node is a root object (`RootNode` or `RootLike`).
 * @param node The object to check.
 * @returns `true` if the node is an object, `false` otherwise.
 */
export declare const isRoot: (node: RootLike | RootNode | ChildLike | ChildNode) => node is RootLike | RootNode;
/**
 * Checks if a node is a tag node (`NodeLike` or `DOMNode`).
 * @param node The node to check.
 * @returns `true` if the node is a tag node, `false` otherwise.
 */
export declare const isTag: (node: ChildLike | ChildNode) => node is NodeLike | DOMNode;
/**
 * Checks if a node is a root node (`RootLike` or `RootNode`),
 * a tag node (`NodeLike` or `DOMNode`), a comment node
 * (`CommentLike` or `CommentNode`) or text node (`TextLike` or `TextNode`).
 * @param node The node to check.
 * @returns `true` if the node is a tag node, `false` otherwise.
 */
export declare const isNode: (node: ChildLike | ChildNode | RootLike | RootNode | NodeLikeAttributes | string | number) => node is ChildLike | NodeLike | DOMNode;
/**
 * Checks if a value is a primitive (number or string).
 * @param val The value to check.
 * @returns `true` if the value is a primitive, `false` otherwise.
 */
export declare const isPrimitive: <T extends number | string>(val: unknown) => val is T;
/**
 * Trim a string value.
 * @param str A string value
 * @returns The trimmed value of the same string.
 */
export declare const trim: (str: string) => string;
/**
 * Set of self-closing HTML tags used by the `Parser`.
 */
export declare const selfClosingTags: Set<string>;
export declare const escape: (str: string) => string;
export declare const DOM_ERROR = "DomParserError:";
/**
 * Extracts the tag name from a token without splitting the string.
 * @param token The tag token.
 * @param stopAtSlash Also stop at `/` and `>` characters.
 * @returns The tag name.
 */
export declare const getTagName: (token: string, stopAtSlash?: boolean) => string;
/**
 * Tokenizes an HTML string into an array of HTML tokens.
 * These tokens represent opening tags, closing tags, text content, and comments.
 * @param html The HTML string to tokenize.
 * @returns An array of `HTMLToken` objects.
 */
export declare const tokenize: (html: string, options?: TokenizerOptions) => HTMLToken[];
export declare const selectorCache: Map<string, MatchFunction> & {
  hit: () => void;
  miss: () => void;
  getMatchFunction: (selector: string, maxSize?: number) => MatchFunction;
  clear: () => void;
  getStats: () => {
    size: number;
    hits: number;
    misses: number;
    hitRate: number;
  };
};
/**
 * Checks if a node matches one or mode CSS selectors.
 * @param node The `DOMNode` object to test against the selector.
 * @param selector The CSS selector string.
 * @returns `true` if the node matches the selector, `false` otherwise.
 */
export declare const matchesSelector: (node: DOMNode, selector: string) => boolean;
export declare const version: string;
export { type ChildElementList, type ChildLike, type ChildNode, type ChildNodeList, type CommentLike, type CommentNode, type DOMNode, type DOMNodeAttributes, DomParser, type DomParserOptions, type DomParserRepair, type DomParserResult, type ElementAPI, FetchPageOptions, type GetAttributesOptions, type HTMLToken, LoadError, type MatchFunction, type MaybeChildNode, type MaybeChildNodeList, type NodeAPI, type NodeLike, type NodeLikeAttributes, Page, PageArticle, PageField, PageHeading, PageLink, PageScript, PageSpa, ParsePageOptions, type ParseResult, Parser, type ParserOptions, type RootLike, type RootNode, type SelectorPart, type TagAttr, type TagNames, type TextLike, type TextNode, type TextOrComment, type TextToken, ToTextOptions, type TokenizerOptions, createBasicNode, createDocument, createElement, createNode, fetchPage, parsePage };
//# sourceMappingURL=index.d.mts.map