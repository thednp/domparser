// types.ts
type TagNames = keyof HTMLElementTagNameMap | keyof SVGElementTagNameMap;
type TagAttr<T extends TagNames> = (HTMLElementTagNameMap & SVGElementTagNameMap)[T];
/**
 * Represents a text node in the DOM
 */
type NodeLike = {
  tagName: string;
  nodeName: string;
  attributes: NodeLikeAttributes;
  children: ChildLike[];
  nodeValue?: string;
};
/**
 * Represents a text node in the DOM
 */
type TextNode = TextLike & {
  remove: () => void;
  nodeName: "#text";
  get textContent(): string;
  set textContent(newValue: string);
  readonly ownerDocument: RootNode;
  readonly parentNode: RootNode | DOMNode;
  /** `true` when the node is inside a preformatted element. */
  readonly preformatted: boolean;
  before: (...nodes: MaybeChildNodeList) => void;
  after: (...nodes: MaybeChildNodeList) => void;
};
type TextLike = {
  nodeName: string;
  nodeValue: string;
  // just shut up Typescript
  tagName?: string;
  children?: ChildLike[];
  attributes?: Record<string, string>;
};
/**
 * Represents a comment node in the DOM
 */
type CommentNode = CommentLike & {
  remove: () => void;
  nodeName: "#comment";
  readonly textContent: string;
  readonly ownerDocument: RootNode;
  readonly parentNode: RootNode | DOMNode;
  /** `true` when the node is inside a preformatted element. */
  readonly preformatted: boolean;
  before: (...nodes: MaybeChildNodeList) => void;
  after: (...nodes: MaybeChildNodeList) => void;
};
type CommentLike = {
  nodeName: string;
  nodeValue: string;
  // just shut up Typescript
  tagName?: string;
  children?: ChildLike[];
  attributes?: Record<string, string>;
};
type TextOrComment = TextNode | CommentNode;
type ChildNode = DOMNode | TextNode | CommentNode;
type ChildLike = NodeLike | TextLike | CommentLike;
type ChildNodeList = ChildNode[];
type MaybeChildNodeList = MaybeChildNode[];
type ChildElementList = DOMNode[];
/**
 * Node API
 */
type NodeAPI = {
  nodeName: string;
  readonly ownerDocument: RootNode;
  readonly parentElement: DOMNode | null;
  readonly parentNode: RootNode | DOMNode;
  get textContent(): string;
  set textContent(newValue: string);
  childNodes: ChildNode[];
  nodeValue?: string;
  before: (...nodes: MaybeChildNodeList) => void;
  after: (...nodes: MaybeChildNodeList) => void;
};
/**
 * Node API
 */
type ElementAPI = {
  readonly tagName: TagNames;
  readonly attributes: Map<string, string>;
  readonly textContent: string;
  readonly innerHTML: string;
  readonly innerText: string;
  /** `true` when the node is a preformatted element or a descendant of one. */
  readonly preformatted: boolean;
  readonly id: string;
  readonly className: string;
  readonly outerHTML: string;
  append: (...nodes: ChildNodeList) => void;
  appendChild: (node: ChildNode) => void;
  querySelector: (selector: string) => DOMNode | null;
  querySelectorAll: (selector: string) => DOMNode[];
  getElementsByTagName: (tagName: string) => DOMNode[];
  getElementsByClassName: (className: string) => DOMNode[];
  closest: (selector: string) => DOMNode | null;
  contains: (node: DOMNode) => boolean;
  matches: (selector: string) => boolean;
  hasAttribute: (attrName: string) => boolean;
  getAttribute: (attrName: string) => string | null;
  setAttribute: (attrName: string, attrValue: string) => void;
  removeAttribute: (attrName: string) => void;
  hasAttributeNS: (ns: string, attrName: string) => boolean;
  getAttributeNS: (ns: string, attrName: string) => string | null;
  setAttributeNS: (ns: string, attrName: string, attrValue: string) => void;
  removeAttributeNS: (ns: string, attrName: string) => void;
  replaceChildren: (...children: DOMNode[]) => void;
  removeChild: (child: ChildNode) => void;
  remove: () => void;
  cleanup: () => void;
  children: DOMNode[];
};
/**
 * Represents an element node in the DOM
 */
type DOMNode = NodeAPI & ElementAPI;
type MaybeChildNode = ChildNode | string | number;
/**
 * Represents the root document node
 */
type RootNode = Omit<NodeAPI, "nodeName" | "ownerDocument"> & Omit<ElementAPI, "attributes" | "tagName"> & {
  nodeName: "#document";
  charset?: string;
  doctype?: string;
  readonly all: DOMNode[];
  readonly documentElement: DOMNode | undefined;
  readonly head: DOMNode | undefined;
  readonly body: DOMNode | undefined;
  register: (node: DOMNode) => void;
  deregister: (node: DOMNode) => void;
  getElementById: (id: string) => DOMNode | null;
  createElement: (tagName: TagNames, first?: MaybeChildNode | NodeLikeAttributes, ...childNodes: MaybeChildNode[]) => DOMNode;
  createElementNS: (namespace: string, tagName: keyof SVGElementTagNameMap, first?: MaybeChildNode | NodeLikeAttributes, ...childNodes: MaybeChildNode[]) => DOMNode;
  createComment: (value: string) => CommentNode;
  createTextNode: (value: string) => TextNode;
};
/**
 * Represents a lighter root document node
 */
type RootLike = {
  nodeName: "#document";
  children: ChildLike[];
};
/**
 * HTML parsing token
 */
type HTMLToken = {
  // tokenType: string;
  tokenType: "tag" | "text" | "comment" | "doctype";
  value: string;
  isSC?: boolean;
};
interface TokenizerOptions {
  /** Maximum size in bytes for script content. Default 102400 (100KB) */
  maxScriptSize?: number;
  /** Chunk size in bytes. Default 65536 (64KB) */
  chunkSize?: number;
  /**
   * Keep the original whitespace of the text nodes and the whitespace only
   * text nodes that are dropped by default.
   * Default: `false`, which keeps the token output compact.
   */
  preserveWhitespace?: boolean;
  /**
   * Decode the character references of the text tokens: the named XML
   * entities (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&apos;`) and the numeric
   * references (decimal and hexadecimal). The content of script and style
   * elements is raw text and is not decoded.
   * Default: `false`, the references are passed through as they are.
   */
  decodeEntities?: boolean;
}
type TextToken = {
  tokenType: "text" | "comment";
  value: string;
};
/**
 * A single tag imbalance repaired while parsing in `lenient` mode.
 * Collected only when `DomParser({ lenient: true })` is used.
 */
type DomParserRepair = {
  /** `implicit-close`: an open tag was auto-closed because a closing tag matched an ancestor. */
  /** `discard-closer`: a closing tag had no matching open tag and was ignored. */
  /** `unclosed-eof`: an open tag was never closed before the end of input. */
  /** `invalid-tag`: a tag without a name was ignored. */
  type: "implicit-close" | "discard-closer" | "unclosed-eof" | "invalid-tag";
  /** The affected tag name, always lowercase. */
  tag: string;
};
/**
 * Parser configuration options
 */
type DomParserOptions = {
  onNodeCallback: (node: DOMNode, parent: RootNode | DOMNode, root: RootNode) => ChildNode;
  filterTags: string[];
  filterAttrs: string[];
  /**
   * Repair tag imbalances instead of throwing, the way browser parsers do:
   * a closing tag that matches an ancestor implicitly closes everything below it,
   * a closing tag with no matching open tag is discarded, and tags left open at the
   * end of input are closed implicitly. Programmer errors (wrong argument type) still throw.
   * Default: `false`, which preserves the strict throwing behavior.
   */
  lenient: boolean;
  /**
   * Receives every repair applied in `lenient` mode.
   * When provided, the parser does not write repair warnings to the console.
   */
  onRepair: (repair: DomParserRepair) => void;
  /**
   * Keep the original whitespace of the text nodes and the whitespace only
   * text nodes that are dropped by default.
   * Default: `false`, which keeps the tree compact.
   */
  preserveWhitespace: boolean;
  /**
   * Decode the character references of the text nodes and the attribute
   * values: the named XML entities (`&amp;`, `&lt;`, `&gt;`, `&quot;`,
   * `&apos;`) and the numeric references (decimal and hexadecimal). The
   * content of script and style elements is raw text and is not decoded.
   * Default: `false`, the references are passed through as they are.
   */
  decodeEntities: boolean;
};
/**
 * Lightweight Parser configuration options
 */
type ParserOptions = {
  /** Decode the character references of the text nodes and the attribute values. Default: `false`. */
  decodeEntities?: boolean;
  /** Keep the original whitespace of the text nodes. Default: `false`. */
  preserveWhitespace?: boolean;
};
/**
 * Parser result containing the simplidied DOM tree
 * and component/tag information
 */
type ParseResult = {
  root: RootLike;
  components: string[];
  tags: string[];
};
/**
 * Parser result containing the DOM tree
 * and component/tag information
 */
type DomParserResult = {
  root: RootNode;
  components: string[];
  tags: string[];
  /** Tag imbalances repaired while parsing, only populated in `lenient` mode. */
  repairs?: DomParserRepair[];
};
/**
 * Represents a part of a CSS selector
 */
type SelectorPart = {
  type: "#" | "." | "[" | "";
  name: string;
  value?: string;
  /** The operator of an attribute selector: `=`, `*=`, `^=`, `$=`, `~=` or `|=`. */
  op?: string;
};
/**
 * Represents NodeLike attributes
 */
type NodeLikeAttributes = Record<string, string>;
/**
 * Represents DOMNode attributes
 */
type DOMNodeAttributes = Map<string, string>;
/**
 * Options for the attributes parser.
 */
type GetAttributesOptions = {
  unsafeAttrs: Set<string>;
  /** Decode the character references of the attribute values. Default: `false`. */
  decodeEntities?: boolean;
};
/**
 * Selector match function
 */
type MatchFunction = (node: DOMNode) => boolean;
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
/**
 * Creates a basic text or comment node.
 * @param nodeName The node name ("#text" or "#comment").
 * @param text The text content of the node.
 * @returns A TextNode or CommentNode object.
 */
export declare function createBasicNode<T extends "#text" | "#comment">(nodeName: T, text: string): TextNode | CommentNode;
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
export declare function createNode(this: RootNode | null, nodeName: string, ...childNodes: ChildNodeList): Omit<DOMNode, "tagName" | "attributes"> | RootNode;
/**
 * Creates a new `Element` like node
 * @param this The RootNode instance
 * @param tagName Tag name for the element
 * @param first Optional attributes or first child
 * @param args Additional child nodes
 * @returns New element node
 */
export declare function createElement(this: RootNode, tagName: TagNames, first?: NodeLikeAttributes | MaybeChildNode, ...args: MaybeChildNode[]): DOMNode;
/**
 * Creates a new `Document` like root node.
 *
 * @returns a new root node
 */
export declare const createDocument: () => RootNode;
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
export declare function Parser(options?: ParserOptions): {
  parseFromString(htmlString?: string): ParseResult;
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
export declare const DomParser: (config?: Partial<DomParserOptions>) => {
  parseFromString(htmlString?: string): {
    root: RootNode;
    components: string[];
    tags: string[];
    repairs: DomParserRepair[];
  };
};
export declare const version: string;
export type { ChildElementList, ChildLike, ChildNode, ChildNodeList, CommentLike, CommentNode, DOMNode, DOMNodeAttributes, DomParserOptions, DomParserRepair, DomParserResult, ElementAPI, GetAttributesOptions, HTMLToken, MatchFunction, MaybeChildNode, MaybeChildNodeList, NodeAPI, NodeLike, NodeLikeAttributes, ParseResult, ParserOptions, RootLike, RootNode, SelectorPart, TagAttr, TagNames, TextLike, TextNode, TextOrComment, TextToken, TokenizerOptions };
//# sourceMappingURL=index.d.mts.map