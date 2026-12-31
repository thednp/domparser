// types.ts
export type TagNames = keyof HTMLElementTagNameMap | keyof SVGElementTagNameMap;
export type TagAttr<T extends TagNames> = (HTMLElementTagNameMap & SVGElementTagNameMap)[T];

/**
 * Represents a text node in the DOM
 */
export type NodeLike = {
  tagName: string;
  nodeName: string;
  attributes: NodeLikeAttributes;
  children: ChildLike[];
  nodeValue?: string;
};

/**
 * Represents a text node in the DOM
 */
export type TextNode = TextLike & {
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

export type TextLike = {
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
export type CommentNode = CommentLike & {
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
export type CommentLike = {
  nodeName: string;
  nodeValue: string;
  // just shut up Typescript
  tagName?: string;
  children?: ChildLike[];
  attributes?: Record<string, string>;
};

export type TextOrComment = TextNode | CommentNode;
export type ChildNode = DOMNode | TextNode | CommentNode;
export type ChildLike = NodeLike | TextLike | CommentLike;
export type ChildNodeList = ChildNode[];
export type MaybeChildNodeList = MaybeChildNode[];
export type ChildElementList = DOMNode[];

/**
 * Node API
 */
export type NodeAPI = {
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
export type ElementAPI = {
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
export type DOMNode = NodeAPI & ElementAPI;
export type MaybeChildNode = ChildNode | string | number;

/**
 * Represents the root document node
 */
export type RootNode = Omit<NodeAPI, "nodeName" | "ownerDocument"> &
  Omit<ElementAPI, "attributes" | "tagName"> & {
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
    createElement: (
      tagName: TagNames,
      first?: MaybeChildNode | NodeLikeAttributes,
      ...childNodes: MaybeChildNode[]
    ) => DOMNode;
    createElementNS: (
      namespace: string,
      tagName: keyof SVGElementTagNameMap,
      first?: MaybeChildNode | NodeLikeAttributes,
      ...childNodes: MaybeChildNode[]
    ) => DOMNode;
    createComment: (value: string) => CommentNode;
    createTextNode: (value: string) => TextNode;
  };

/**
 * Represents a lighter root document node
 */
export type RootLike = {
  nodeName: "#document";
  children: ChildLike[];
};

/**
 * HTML parsing token
 */
export type HTMLToken = {
  // tokenType: string;
  tokenType: "tag" | "text" | "comment" | "doctype";
  value: string;
  isSC?: boolean;
};

export interface TokenizerOptions {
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
   * elements is raw text and is not decoded, the content of title and
   * textarea elements is RCDATA and the references are decoded like any
   * other text.
   * Default: `false`, the references are passed through as they are.
   */
  decodeEntities?: boolean;
}

export type TextToken = {
  tokenType: "text" | "comment";
  value: string;
};

/**
 * A single tag imbalance repaired while parsing in `lenient` mode.
 * Collected only when `DomParser({ lenient: true })` is used.
 */
export type DomParserRepair = {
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
export type DomParserOptions = {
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
   * content of script and style elements is raw text and is not decoded,
   * the content of title and textarea elements is RCDATA and the references
   * are decoded like any other text.
   * Default: `false`, the references are passed through as they are.
   */
  decodeEntities: boolean;
};

/**
 * Lightweight Parser configuration options
 */
export type ParserOptions = {
  /** Decode the character references of the text nodes and the attribute values. Default: `false`. */
  decodeEntities?: boolean;
  /** Keep the original whitespace of the text nodes. Default: `false`. */
  preserveWhitespace?: boolean;
};

/**
 * Parser result containing the simplidied DOM tree
 * and component/tag information
 */
export type ParseResult = {
  root: RootLike;
  components: string[];
  tags: string[];
};

/**
 * Parser result containing the DOM tree
 * and component/tag information
 */
export type DomParserResult = {
  root: RootNode;
  components: string[];
  tags: string[];
  /** Tag imbalances repaired while parsing, only populated in `lenient` mode. */
  repairs?: DomParserRepair[];
};

/**
 * Represents a part of a CSS selector
 */
export type SelectorPart = {
  type: "#" | "." | "[" | "";
  name: string;
  value?: string;
  /** The operator of an attribute selector: `=`, `*=`, `^=`, `$=`, `~=` or `|=`. */
  op?: string;
};

/**
 * Represents NodeLike attributes
 */
export type NodeLikeAttributes = Record<string, string>;
/**
 * Represents DOMNode attributes
 */
export type DOMNodeAttributes = Map<string, string>;

/**
 * Options for the attributes parser.
 */
export type GetAttributesOptions = {
  unsafeAttrs: Set<string>;
  /** Decode the character references of the attribute values. Default: `false`. */
  decodeEntities?: boolean;
};

/**
 * Selector match function
 */
export type MatchFunction = (node: DOMNode) => boolean;
