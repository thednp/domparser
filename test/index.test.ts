import {
  ATTR_REGEX,
  DOMNode,
  decodeEntities,
  getAttributes,
  getBaseAttributes,
  getTagCase,
  getTagName,
  Parser,
  DomParser,
  DomParserRepair,
  TextNode,
  selectorCache,
  NodeLike,
  escape,
  tokenize,
  isRoot,
  isNode,
  isTag,
  isPrimitive,
  fromCharCode,
  charCodeAt,
  endsWith,
} from "../src/index.ts";
import { describe, expect, test } from "vite-plus/test";

describe(`Test DOMParser`, () => {
  test(`Test Dom parsing`, () => {
    const testSample = `
<!doctype html>
<html>
  <head>
    <meta charset="UTF-8">
    <title>Example</title>
    <style id="my-style">p {margin: 0}</style>
  </head>
  <body>
    <h1>Sample</h1>
    <!--
      this is a comment
      <span>this is a span inside comment</span>
    -->
    <![CDATA[
      /* This could contain unescaped chars like < or & */
    ]]>
    <path d='M0 0L5 5'></path>
    <path d='M0 0L10 5' />
    <icon id="fancy" class="no-display" />
    <button class="button" data-url="https://test.com">
      <icon id="icon" />
      Click me
    </button>
    <Command id="comment">
      <some-element>Text</some-element>
    </Command>
    <button data-click="yes" onclick="sayno;" disabled />
  </body>
</html>
`.trim();

    const { root: doc } = DomParser().parseFromString(testSample);

    expect(doc.parentElement).toBeUndefined();
    // expect(doc.documentElement?.outerHTML.length).toEqual(629);
    expect(doc.documentElement?.outerHTML.length).toEqual(472);
    expect(doc.all.length).toEqual(15);
    expect(doc.head?.children[2].childNodes[0].ownerDocument).toEqual(doc);
    expect((doc.head?.parentNode as DOMNode).tagName).toEqual("html");
    expect((doc.head?.parentElement as DOMNode).tagName).toEqual("html");
    expect(doc.head?.innerHTML).toContain("meta");
    expect(doc.head?.innerHTML).toContain("title");
    expect(doc.head?.innerHTML).toContain("style");
    expect((doc.head?.children[2].childNodes[0] as TextNode).textContent).toEqual("p {margin: 0}");
    expect((doc.head?.children[2].childNodes[0].parentNode as DOMNode).tagName).toEqual("style");
    expect(doc.getElementById("my-style")?.attributes.get("id")).toEqual("my-style");
    (doc.head?.children[2].childNodes[0] as TextNode).textContent = "p{margin:0}";
    expect((doc.head?.children[2].childNodes[0] as TextNode).textContent).toEqual("p{margin:0}");

    expect(doc.getElementById("does-not-exist")).toEqual(null);
    expect(doc.querySelector("#does-not-exist")).toEqual(null);
    expect(doc.querySelector(".does-not-exist")).toEqual(null);
    expect(doc.querySelectorAll("#does-not-exist")).toEqual([]);
    expect(doc.querySelectorAll(".does-not-exist")).toEqual([]);
    expect(doc.querySelector(":not-supported")).toEqual(null);
    expect(doc.querySelector(":")).toEqual(null);
    expect(doc.querySelectorAll("::deep")).toEqual([]);
    expect(doc.querySelector('[data-url="https://test.com"]')?.tagName).toEqual("button");
    expect(doc.querySelector("[disabled]")?.tagName).toEqual("button");
    expect(doc.getElementsByTagName("*").length).toEqual(15);

    const button = doc.querySelector("button") as DOMNode;
    button.textContent = "Click ME";
    expect(button.childNodes[0].textContent).toEqual("Click ME");

    button.before(doc.createElement("span", "This is a span"));
    expect(button.parentElement?.children.length).toEqual(8);
    button.after(doc.createElement("span", "This is a second span"));
    expect(button.parentElement?.children.length).toEqual(9);
    // before/after with text nodes and detached nodes
    const sibling = doc.createElement("em", "text");
    doc.body?.append(sibling);
    sibling.before("leading text");
    sibling.after(doc.createElement("b", "bold"));
    sibling.after("trailing text");
    sibling.remove();
    sibling.before("ignored");
    sibling.after("ignored too");
    // removeChild branches: text child, detached element, double removal
    const textChild = doc.createTextNode("temporary");
    doc.body?.append(textChild);
    doc.body?.removeChild(textChild);
    const detached = doc.createElement("em");
    doc.body?.removeChild(detached);
    const duplicate = doc.createElement("span");
    doc.body?.append(duplicate);
    doc.body?.removeChild(duplicate);
    doc.body?.removeChild(duplicate);
    // re-appending a detached node keeps its prototype and placement
    const moved = doc.createElement("u", { id: "moved" });
    doc.body?.append(moved);
    doc.body?.removeChild(moved);
    doc.body?.append(moved);
    const movedText = doc.createTextNode("moved text");
    doc.body?.append(movedText);
    doc.body?.removeChild(movedText);
    doc.body?.append(movedText);
  });

  test(`Test DOM methods`, () => {
    const { root: doc } = DomParser().parseFromString();

    doc.append(
      doc.createElement(
        "html",
        { class: "html-class" },
        doc.createElement(
          "head",
          doc.createElement("meta", {
            charset: "utf-8",
          }),
          doc.createElement("title", "This is a title"),
          doc.createElement("meta", {
            name: "description",
            content: "Some description",
          }),
        ),
        doc.createElement(
          "body",
          { id: "my-body", "data-url": "https://nice.com" },
          doc.createElement("h1", "This is a heading"),
          doc.createElement(
            "p",
            { class: "lead" },
            "This is a paragraph ",
            doc.createElement("a", { href: "#" }, "with a link"),
            "and some more text",
          ),
          doc.createComment("This is a comment"),
          "This is a text",
          "<!-- This is a comment again -->",
          doc.createTextNode("This is a text node via doc.createTextNode"),
          doc.createElementNS(
            "http://www.w3.org/2000/svg",
            "svg",
            {
              xmlns: "http://www.w3.org/2000/svg",
            },
            doc.createElementNS("http://www.w3.org/2000/svg", "path", {
              d: "M0 0L10 10",
            }),
            doc.createElementNS("http://www.w3.org/2000/svg", "path", {
              d: "M0 0L10 10",
            }),
          ),
        ),
      ),
    );

    expect(doc.charset).toEqual("UTF-8");
    expect(doc.all.length).toEqual(12);
    expect(doc.contains(doc.body as DOMNode)).toBeTruthy();
    expect(doc.body?.getAttribute("id")).toEqual("my-body");
    expect(doc.documentElement).toBeDefined();
    expect(doc.documentElement?.outerHTML).toBeDefined();
    expect(doc.documentElement?.outerHTML).not.contain("<!doctype html>");
    expect(doc.documentElement?.outerHTML).toContain('data-url="https://nice.com"');
    expect(doc.head).toBeDefined();
    expect(doc.body).toBeDefined();
    expect(doc.body?.childNodes[2]).toBeDefined();
    expect(doc.body?.childNodes[2].nodeName).toEqual("#comment");
    expect(doc.body?.childNodes[3].nodeName).toEqual("#text");
    expect(doc.body?.childNodes[4].nodeName).toEqual("#comment");
    expect(doc.querySelector("head")?.tagName).toEqual("head");
    expect(doc.querySelectorAll("p, h1").length, "selector can handle multiple selectors").toEqual(
      2,
    );
    expect(doc.getElementById("my-body")?.tagName).toEqual("body");
    expect(doc.getElementsByTagName("body")[0]?.tagName).toEqual("body");
    expect(doc.getElementsByClassName("html-class")[0]?.tagName).toEqual("html");
    expect(doc.querySelector(".html-class")?.tagName).toEqual("html");
    expect(doc.querySelectorAll(".html-class")[0]?.tagName).toEqual("html");
    // console.log(doc.querySelector("head")?.textContent);
    expect(doc.querySelector("head")?.textContent).toContain("This is a title");
    expect(doc.querySelector("svg")?.textContent).toContain("");
    doc.querySelector("svg")?.setAttributeNS("http://www.w3.org/2000/svg", "viewBox", "0 0 25 25");
    doc.querySelector("svg")?.setAttribute("class", "svg-icon");
    expect(doc.querySelector("svg")?.hasAttribute("class")).toBeTruthy();
    expect(doc.querySelector("svg")?.getAttribute("class")).toEqual("svg-icon");
    expect(doc.querySelector("svg")?.getAttribute("id")).toBeNull();
    expect(
      doc.querySelector("svg")?.hasAttributeNS("http://www.w3.org/2000/svg", "viewBox"),
    ).toBeTruthy();
    expect(
      doc.querySelector("svg")?.getAttributeNS("http://www.w3.org/2000/svg", "viewBox"),
    ).toEqual("0 0 25 25");
    expect(
      doc.querySelector("svg")?.getAttributeNS("http://www.w3.org/2000/svg", "preserveAspectRatio"),
    ).toBeNull();
    expect(
      doc.querySelector("svg")?.hasAttributeNS("http://www.w3.org/2000/svg", "xmlns"),
    ).toBeTruthy();

    doc.querySelector("svg")?.removeAttribute("class");
    expect(doc.querySelector("svg")?.hasAttribute("class")).toBeFalsy();

    doc.querySelector("svg")?.removeAttributeNS("http://www.w3.org/2000/svg", "viewBox");
    expect(
      doc.querySelector("svg")?.hasAttributeNS("http://www.w3.org/2000/svg", "viewBox"),
    ).toBeFalsy();
    // console.log('before delete \n', doc.documentElement?.outerHTML);
    doc.querySelector("svg")?.remove();
    // console.log('after delete \n', doc.documentElement?.outerHTML);
    expect(doc.querySelector("svg")).toBeNull();

    expect(doc.body?.closest("body")?.tagName).toEqual("body");
    expect(doc.body?.closest("html")?.tagName).toEqual("html");
    expect(doc.body?.closest(".does-not-exist")).toBeNull();
    try {
      // @ts-expect-error
      doc.body?.closest();
    } catch (er) {
      expect(er).toBeDefined();
      expect((er as Error).message).toEqual("DomError: selector must be a string");
    }

    expect(doc.body?.contains(doc.querySelector("h1") as DOMNode)).toBeTruthy();
    expect(doc.body?.contains(doc.querySelector("meta") as DOMNode)).toBeFalsy();
    expect(doc.documentElement?.contains(doc.querySelector("h1") as DOMNode)).toBeTruthy();
    // element-level queries (covers collectSubtree)
    expect(doc.body?.querySelector("h1")?.tagName).toEqual("h1");
    expect(doc.body?.querySelectorAll("p").length).toBeGreaterThan(0);
    expect(doc.body?.getElementsByTagName("p").length).toBeGreaterThan(0);
    expect(doc.body?.getElementsByClassName("lead").length).toBeGreaterThan(0);
    try {
      // @ts-expect-error
      doc.body?.contains();
    } catch (er) {
      expect(er).toBeDefined();
      expect((er as Error).message).toEqual(
        "DomError: the childNode parameter must be a valid DOMNode",
      );
    }

    doc.body?.replaceChildren(
      doc.createElement("h1", "This is a new heading"),
      doc.createElement("p", "This is a new paragraph"),
    );

    // removed/replaced subtrees must not linger in the root registry
    const doc3 = DomParser().parseFromString();
    const wrap = doc3.root.createElement("div", { id: "wrap" });
    wrap.append(doc3.root.createElement("span", { id: "inner" }));
    doc3.root.append(doc3.root.createElement("body"), wrap);

    expect(doc3.root.querySelector("#inner")?.id).toEqual("inner");
    wrap.remove();
    expect(doc3.root.querySelector("#wrap")).toBeNull();
    expect(doc3.root.querySelector("#inner")).toBeNull();

    const replacementBody = doc3.root.createElement("body");
    doc3.root.append(replacementBody);
    const removedWrap = doc3.root.createElement("div", { id: "removed-wrap" });
    removedWrap.append(doc3.root.createElement("span", { id: "removed-inner" }));
    replacementBody.append(removedWrap);
    expect(doc3.root.querySelector("#removed-inner")?.id).toEqual("removed-inner");

    replacementBody.replaceChildren(doc3.root.createElement("p", { id: "replacement" }));
    expect(doc3.root.querySelector("#removed-wrap")).toBeNull();
    expect(doc3.root.querySelector("#removed-inner")).toBeNull();
    expect(doc3.root.querySelector("#replacement")?.id).toEqual("replacement");

    doc3.root.replaceChildren(doc3.root.createElement("html"));
    expect(doc3.root.querySelector("#replacement")).toBeNull();
    expect(doc3.root.all.length).toEqual(1);

    // non-node children passed to createElement are ignored
    const nonNodeChild = doc3.root.createElement("div", { id: "non-node" }, {} as never);
    expect(nonNodeChild.children.length).toEqual(0);

    try {
      // @ts-expect-error
      doc.body?.removeChild({});
    } catch (er) {
      expect(er).toBeDefined();
      expect((er as Error).message).toEqual(
        "DomError: the childNode parameter must be a valid ChildNode",
      );
    }

    // edge case, test cache
    selectorCache.clear();
    // test hitRate when empty
    expect(selectorCache.getStats()).toEqual({ size: 0, hits: 0, misses: 0, hitRate: 0 });
    const tagNames = [
      "html",
      "body",
      "button",
      "p",
      "div",
      "a",
      "svg",
      "path",
      "h1",
      "h2",
      "ul",
      "li",
    ];
    const classes = ["my-body", "btn", "container", "link", "flex", "hidden", "active"];
    const selectors = new Set<string>();
    const attributes = [{ "aria-hidden": "false" }, { disabled: "false" }, { tabindex: "1" }];
    let idx = 0;
    for (const tag of tagNames) {
      for (const cls of classes) {
        for (const att of attributes) {
          const sel =
            idx % 2
              ? tag + "." + cls
              : idx % 3
                ? "." + cls
                : idx % 4
                  ? tag + "[" + Object.keys(att)[0] + "]"
                  : tag;
          selectors.add(sel);
          idx += 1;
          if (selectors.size === 101) break;
        }
        if (selectors.size === 101) break;
      }
      if (selectors.size === 101) break;
    }
    // first pass: 101 unique selectors → triggers eviction at 101st
    selectors.forEach((sel) => doc.querySelector(sel));
    const statsAfterPass1 = selectorCache.getStats();
    expect(statsAfterPass1.size).toEqual(100);
    expect(statsAfterPass1.misses).toEqual(101);
    // clear and verify reset
    selectorCache.clear();
    expect(selectorCache.getStats()).toEqual({
      hitRate: 0,
      hits: 0,
      misses: 0,
      size: 0,
    });
  });

  test(`Test serializer escaping`, () => {
    // a quote inside an attribute value cannot break out of the attribute
    const quoted = DomParser().parseFromString(`<div title='say "hi"'>x</div>`).root;
    expect(quoted.querySelector("div")?.outerHTML).toEqual(
      `<div title="say &quot;hi&quot;">x</div>`,
    );

    const doc = DomParser().parseFromString("<div>x</div>").root;
    const div = doc.querySelector("div") as DOMNode;
    div.setAttribute("title", `"><script>alert(1)</script>`);
    expect(div.outerHTML).toEqual(`<div title="&quot;><script>alert(1)</script>">x</div>`);

    // a "<" inside a text node cannot be re-parsed as a tag
    div.textContent = "a < b";
    expect(div.innerHTML).toEqual("a &lt; b");
    expect(div.outerHTML).toEqual(`<div title="&quot;><script>alert(1)</script>">a &lt; b</div>`);

    // the content of a script element is raw text and is not escaped
    const scriptDoc = DomParser().parseFromString("<script>if (a<b) {}</script>").root;
    expect(scriptDoc.querySelector("script")?.innerHTML).toEqual("if (a<b) {}");
  });

  test(`Test deep nesting`, () => {
    // the serializer, the text walkers and the registry sync are iterative,
    // a depth that overflows the call stack of a recursive walk is fine
    const depth = 20000;
    const html = "<div>".repeat(depth) + "x" + "</div>".repeat(depth);
    const root = DomParser().parseFromString(html).root;
    expect(root.querySelectorAll("div").length).toEqual(depth);
    const div = root.querySelector("div") as DOMNode;
    expect(div.textContent).toEqual("x");
    expect(div.innerText).toEqual("x");
    div.remove();
    expect(root.all.length).toEqual(0);

    const spanHtml = "<span>".repeat(depth) + "y" + "</span>".repeat(depth);
    const spanRoot = DomParser().parseFromString(spanHtml).root;
    const span = spanRoot.querySelector("span") as DOMNode;
    expect(span.innerHTML).toContain("y");
    expect(span.outerHTML.startsWith("<span>")).toBe(true);
    expect(span.outerHTML.endsWith("</span>")).toBe(true);
  });

  test(`Test universal and attribute operator selectors`, () => {
    const { root } = DomParser().parseFromString(
      `<div id="main-nav" class="nav-bar primary" lang="en-US" data-tags="alpha beta"><p>x</p><span>y</span></div>`,
    );
    expect(root.querySelectorAll("*").length).toEqual(3);
    expect(root.querySelectorAll("*.nav-bar").length).toEqual(1);
    expect(root.querySelectorAll("div#main-nav.nav-bar").length).toEqual(1);
    expect(root.querySelectorAll("span#main-nav").length).toEqual(0);
    expect(root.querySelector("p")?.matches("*")).toBe(true);
    expect(root.querySelectorAll("[id=main-nav]").length).toEqual(1);
    expect(root.querySelectorAll("[class*=nav]").length).toEqual(1);
    expect(root.querySelectorAll("[class*=missing]").length).toEqual(0);
    expect(root.querySelectorAll("[id^=main]").length).toEqual(1);
    expect(root.querySelectorAll("[id$=nav]").length).toEqual(1);
    expect(root.querySelectorAll("[data-tags~=beta]").length).toEqual(1);
    expect(root.querySelectorAll("[data-tags~=gamma]").length).toEqual(0);
    expect(root.querySelectorAll("[lang|=en]").length).toEqual(1);
    expect(root.querySelectorAll("[lang|=en-US]").length).toEqual(1);
    expect(root.querySelectorAll("[lang|=fr]").length).toEqual(0);
    expect(root.querySelectorAll("[class]").length).toEqual(1);
    expect(root.querySelectorAll("[missing*=x]").length).toEqual(0);
  });

  test(`Test node accessors are not configurable`, () => {
    const div = DomParser().parseFromString("<div>x</div>").root.querySelector("div") as DOMNode;
    expect(Object.getOwnPropertyDescriptor(div, "tagName")?.configurable).toBe(false);
    expect(() => {
      delete (div as { tagName?: string }).tagName;
    }).toThrow(TypeError);
    expect(div.tagName).toEqual("div");
  });

  test(`Test ATTR_REGEX`, () => {
    // the regex captures the tag name first, then every attribute name
    const names = [...`div id="a" class="b" hidden`.matchAll(ATTR_REGEX)].map((m) => m[1]);
    expect(names).toEqual(["div", "id", "class", "hidden"]);
  });

  test(`Test decodeEntities`, () => {
    expect(decodeEntities("plain text")).toEqual("plain text");
    expect(decodeEntities("a & b")).toEqual("a & b");
    expect(decodeEntities("&amp;&lt;&gt;&quot;&apos;")).toEqual("&<>\"'");
    expect(decodeEntities("&#65;&#x42;&#X43;")).toEqual("ABC");
    expect(decodeEntities("Fish &amp; Chips")).toEqual("Fish & Chips");
    expect(decodeEntities("&amp;amp;")).toEqual("&amp;");
    // invalid code points become the replacement character
    expect(decodeEntities("&#0;")).toEqual("\uFFFD");
    expect(decodeEntities("&#xD800;")).toEqual("\uFFFD");
    expect(decodeEntities("&#x110000;")).toEqual("\uFFFD");
    // unknown and malformed references are kept as they are
    expect(decodeEntities("&copy;")).toEqual("&copy;");
    expect(decodeEntities("&#xZZ;")).toEqual("&#xZZ;");
    const longRef = "&" + "x".repeat(40) + ";";
    expect(decodeEntities(longRef)).toEqual(longRef);
  });

  test(`Test decodeEntities option`, () => {
    const html = `<div><p title="Tom &amp; Jerry &#8212; ok">Fish &amp; Chips</p><script>a &amp;&amp; b</script></div>`;

    // disabled by default: the references are passed through as they are
    const raw = DomParser().parseFromString(html).root;
    expect(raw.querySelector("p")?.getAttribute("title")).toEqual("Tom &amp; Jerry &#8212; ok");
    expect(raw.querySelector("p")?.textContent).toEqual("Fish &amp; Chips");

    // DomParser decodes the text and the attribute values, the content of a
    // script element is raw text and stays as it is
    const decoded = DomParser({ decodeEntities: true }).parseFromString(html).root;
    expect(decoded.querySelector("p")?.getAttribute("title")).toEqual("Tom & Jerry — ok");
    expect(decoded.querySelector("p")?.textContent).toEqual("Fish & Chips");
    expect(decoded.querySelector("script")?.textContent).toEqual("a &amp;&amp; b");

    // the light Parser decodes as well when asked to
    const light = Parser({ decodeEntities: true }).parseFromString(html).root;
    const lightParagraph = light.children?.[0]?.children?.[0];
    expect(lightParagraph?.attributes?.title).toEqual("Tom & Jerry — ok");
    expect(lightParagraph?.children?.[0]?.nodeValue).toEqual("Fish & Chips");
    const lightRaw = Parser().parseFromString(html).root;
    // @ts-expect-error - this is ok
    expect(lightRaw.children[0]?.children[0].attributes.title).toEqual(
      "Tom &amp; Jerry &#8212; ok",
    );

    // the tokenizer decodes the text tokens only, the tag tokens keep the
    // references of the attribute values for the attribute scanners
    const tokens = tokenize(html, { decodeEntities: true });
    expect(tokens[1].value).toEqual(`p title="Tom &amp; Jerry &#8212; ok"`);
    expect(tokens[2].value).toEqual("Fish & Chips");
    expect(tokenize("Fish &amp; Chips", { decodeEntities: true })).toEqual([
      { tokenType: "text", value: "Fish & Chips", isSC: false },
    ]);

    // the attribute helpers accept the flag directly
    expect(getBaseAttributes(`div title="a &amp; b"`, true).title).toEqual("a & b");
    expect(getBaseAttributes(`div title="a &amp; b"`).title).toEqual("a &amp; b");
    expect(getAttributes(`div title="a &amp; b"`, { decodeEntities: true }).title).toEqual("a & b");
    expect(
      getAttributes(`div title="a &amp; b" data-x="1"`, {
        unsafeAttrs: new Set(["data-x"]),
        decodeEntities: true,
      }),
    ).toEqual({ title: "a & b" });
  });

  test(`Test Parser with HTML Markup`, () => {
    const html = `
<html>
  <head>
    <meta charset="UTF-8">
    <title>Example</title>
    <style id="my-style">p {margin: 0}</style>
  </head>
  <body>
    <h1>Hello World!</h1>
    <p class="example" aria-hidden="true">This is an example.</p>
    <text-element />
    Some text node.
    <Counter count="0" />
  </body>
</html>`.trim();
    const parser = Parser();

    const { root, components, tags } = parser.parseFromString(html);

    expect(components).toEqual(["text-element", "Counter"]);
    expect(tags).toEqual(["html", "head", "meta", "title", "style", "body", "h1", "p"]);
    expect(root.nodeName).toEqual("#document");
    expect(root.children.length).toEqual(1);
    expect(root.children.length).toBeGreaterThan(0);
    if (root.children.length > 0) {
      expect((root.children[0] as NodeLike).tagName).toEqual("html");
    }
  });

  test(`Test Parser with SVG Markup`, () => {
    const svgMarkup = `
    <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 768 767.999994" preserveAspectRatio="xMidYMid meet" width="2rem" height="2rem" class="w-8 h-8">
        <defs>
            <clipPath id="5499afe1a4">
                <path d="M 215.664062 352.992188 L 398 352.992188 L 398 586 L 215.664062 586 Z M 215.664062 352.992188" clip-rule="nonzero"></path>
            </clipPath>
        </defs>
        <path fill="#f44336" d="M 192.09375 -0.09375 C 86.0625 -0.09375 0.09375 85.875 0.09375 191.90625 L 0.09375 575.90625 C 0.09375 681.9375 86.0625 767.90625 192.09375 767.90625 L 576.09375 767.90625 C 682.125 767.90625 768.09375 681.9375 768.09375 575.90625 L 768.09375 191.90625 C 768.09375 85.875 682.125 -0.09375 576.09375 -0.09375 Z M 192.09375 -0.09375 " fill-opacity="1" fill-rule="nonzero"></path>
    </svg>`.trim();

    const parser = Parser();

    const { root, components, tags } = parser.parseFromString(svgMarkup);
    // const svg = root.children[0] as NodeLike & { children: (NodeLike & { children: (NodeLike & { children: NodeLike[] })[] })[] };
    const svg = root.children[0] as NodeLike;

    expect(components).toEqual([]);
    expect(tags).toEqual(["svg", "defs", "clipPath", "path"]);
    // @ts-expect-error - expecting tagName to be undefined
    expect(root.tagName).toBeUndefined();
    expect(root.nodeName).toEqual("#document");
    expect(svg.nodeName).toEqual("SVG");
    expect(svg.tagName).toEqual("svg");
    expect(svg.children?.length).toEqual(2);
    expect(svg.children?.[0].tagName).toEqual("defs");
    expect(svg.children?.[0].nodeName).toEqual("DEFS");
    expect(svg.children?.[0].children?.length).toEqual(1);
    expect(svg.children?.[0].children?.[0].tagName).toEqual("clipPath");
    expect(svg.children?.[0].children?.[0]?.attributes?.["id"]).toEqual("5499afe1a4");
    expect(svg.children?.[0].children?.[0]?.children?.length).toEqual(1);
    expect(svg.children?.[0].children?.[0].children?.[0].tagName).toEqual("path");
    expect(svg.children?.[0].children?.[0].children?.[0].attributes?.["clip-rule"]).toEqual(
      "nonzero",
    );
    expect(svg.children?.[0].children?.[0].children?.[0].attributes?.["d"]).toEqual(
      "M 215.664062 352.992188 L 398 352.992188 L 398 586 L 215.664062 586 Z M 215.664062 352.992188",
    );
  });

  test(`Test Filtering`, () => {
    const svgMarkup = `
<svg xmlns="http://www.w3.org/2000/svg"
  id="svg" class="svg-class"
  xmlns:xlink="http://www.w3.org/1999/xlink"
  href="https://a.com/some-url"
  src="https://a.com/some-url?foo=bar&baz=yes"
  data-url="data:/path/to/some-url.svg"
  data-template="&lt;span data-uri='some-value'&gt;&lt;/span&gt;"
  data-other-url="javascript:/path/to/some-url.js"
  data-other-url="vbscript:/path/to/some-url.script"
  disabled
  action="https://a.com/some-url"
  formaction="https://a.com/some-url"
>
  <title>Svg Title</title>
  <link href="https://sample.link">
  <defs>
    <clipPath>Something to delete</clipPath>
  </defs>
  <path d="M 215.664062 352.992188 L 398 352.992188 L 398 586 L 215.664062 586 Z M 215.664062 352.992188" clip-rule="nonzero"></path>
  <g>
    <g><path d="M 215.664062 352.992188 L 398 352.992188"></path></g>
  </g>
</svg>`.trim();

    const parser = DomParser({
      filterTags: ["defs", "title", "link"],
      filterAttrs: ["clip-rule", "formaction"],
    });

    const { root, components, tags } = parser.parseFromString(svgMarkup);
    const svg = root.children[0];

    expect(components).toEqual([]);
    expect(tags).toEqual(["svg", "path", "g"]);
    expect(svg.nodeName).toEqual("SVG");
    expect(svg.id).toEqual("svg");
    expect(svg.className).toEqual("svg-class");
    expect(svg.tagName).toEqual("svg");
    expect(svg.attributes.get("disabled")).toBeDefined();
    expect(svg.attributes.get("formaction")).toBeUndefined();
    expect(svg.attributes.get("data-template")).toEqual(
      "&lt;span data-uri='some-value'&gt;&lt;/span&gt;",
    );
    expect(svg.children.length).toEqual(2);
    expect(svg.children[0].tagName).toEqual("path");
    expect(svg.children[0].id).toEqual("");
    expect(svg.children[0].className).toEqual("");
    expect(svg.children[0].attributes.get("clip-rule")).toBeUndefined();
    expect(svg.children[0].attributes.get("d")).toBeDefined();
  });

  test(`Test #text node`, () => {
    expect(getAttributes("")).toEqual({});
    expect(getAttributes("img / src='x'")).toEqual({ src: "x" });
    expect(getAttributes("input type=text disabled")).toEqual({ type: "text", disabled: "" });
    expect(getAttributes("x a = b")).toEqual({ a: "", b: "" });
    expect(getAttributes("x a= b")).toEqual({ a: "", b: "" });
    // whitespace variants between tag name and attributes
    expect(getAttributes("x\ta=1")).toEqual({ a: "1" });
    expect(getAttributes("x\na=1")).toEqual({ a: "1" });
    expect(getAttributes("x\ra=1")).toEqual({ a: "1" });
    expect(getAttributes("x\u00a0a=1")).toEqual({ a: "1" });
    expect(getAttributes("x\u1680a=1")).toEqual({ a: "1" });
    expect(getAttributes("x\u2000a=1")).toEqual({ a: "1" });
    expect(getAttributes("x\u200aa=1")).toEqual({ a: "1" });
    expect(getAttributes("x\u2028a=1")).toEqual({ a: "1" });
    expect(getAttributes("x\u2029a=1")).toEqual({ a: "1" });
    expect(getAttributes("x\u202fa=1")).toEqual({ a: "1" });
    expect(getAttributes("x\u205fa=1")).toEqual({ a: "1" });
    expect(getAttributes("x\u3000a=1")).toEqual({ a: "1" });
    expect(getAttributes("x\ufeffa=1")).toEqual({ a: "1" });
    expect(getAttributes("x  ")).toEqual({});
    expect(getAttributes("x a=")).toEqual({ a: "" });
    expect(getAttributes('x a="b')).toEqual({ a: "", '"b': "" });
    expect(getAttributes("x a=1", { unsafeAttrs: new Set() })).toEqual({ a: "1" });
    expect(getAttributes("x a=1 b=2", { unsafeAttrs: new Set(["b"]) })).toEqual({ a: "1" });
    expect(Parser().parseFromString("Some text node").root.children[0]).toEqual({
      nodeName: "#text",
      nodeValue: "Some text node",
    });
  });

  test(`Test #comment node`, () => {
    expect(
      Parser().parseFromString("<!-- this is a comment <span>with a span</span> -->").root
        .children[0],
    ).toEqual({
      nodeName: "#comment",
      nodeValue: "<!-- this is a comment <span>with a span</span> -->",
    });
    expect(
      Parser().parseFromString("<!-- this is a comment <span>with a span</span> -->").root.children
        .length,
    ).toEqual(1);
  });

  test(`Test tag name cache`, () => {
    const names = Array.from({ length: 600 }, (_, index) => `xtag${index}`);
    const markup = names.map((name) => `<${name}></${name}>`).join("");
    const { tags } = Parser().parseFromString(markup);
    expect(tags.length).toEqual(names.length);
    expect(tags[0]).toEqual("xtag0");
    expect(tags[names.length - 1]).toEqual("xtag599");
    expect(getTagCase("div")).toEqual({
      lower: "div",
      upper: "DIV",
      component: false,
    });
    expect(getTagCase("Div")).toEqual({
      lower: "div",
      upper: "DIV",
      component: true,
    });
    expect(getTagCase("my-element")).toEqual({
      lower: "my-element",
      upper: "MY-ELEMENT",
      component: true,
    });
    // the tag name ends at the whitespace or at the slash
    expect(getTagName('div class="a"')).toEqual("div");
    expect(getTagName('div class="a"', true)).toEqual("div");
    expect(getTagName("path/", true)).toEqual("path");
    expect(getTagName("path/")).toEqual("path/");
  });

  test(`Test invalid tag names`, () => {
    const light = Parser().parseFromString("<div></></div>");
    expect(light.root.children.length).toEqual(1);
    expect(light.root.children[0].nodeName).toEqual("DIV");
    expect(light.tags).toEqual(["div"]);
    expect(() => DomParser().parseFromString("<div></></div>")).toThrow(
      "DomParserError: Invalid tag name.",
    );
    expect(() => DomParser().parseFromString("<div>< /></div>")).toThrow(
      "DomParserError: Invalid tag name.",
    );
  });

  test(`Test lenient mode`, () => {
    const parser = DomParser({ lenient: true });

    // a closing tag that matches an ancestor closes everything below it
    const implicit = parser.parseFromString("<div><span><em>x</em></div>");
    expect(implicit.repairs).toEqual([{ type: "implicit-close", tag: "span" }]);
    expect(implicit.root.children.length).toEqual(1);
    expect(implicit.root.children[0].nodeName).toEqual("DIV");
    expect(implicit.root.children[0].children.length).toEqual(1);
    expect(implicit.root.children[0].children[0].nodeName).toEqual("SPAN");

    // a closing tag without an open tag is discarded
    const discarded = parser.parseFromString("<div>x</div></span>");
    expect(discarded.repairs).toEqual([{ type: "discard-closer", tag: "span" }]);
    expect(discarded.root.children.length).toEqual(1);

    // tags left open at the end of the document are closed implicitly
    const unclosed = parser.parseFromString("<div><span>x");
    expect(unclosed.repairs).toEqual([
      { type: "unclosed-eof", tag: "span" },
      { type: "unclosed-eof", tag: "div" },
    ]);
    expect(unclosed.root.children.length).toEqual(1);
    expect(unclosed.root.children[0].children.length).toEqual(1);

    // tags without a name are discarded
    const invalid = parser.parseFromString("<div></></div>");
    expect(invalid.repairs).toEqual([{ type: "invalid-tag", tag: "" }]);
    expect(invalid.root.children.length).toEqual(1);

    // an empty script block emits an empty text token
    const empty = parser.parseFromString("<script></script>");
    expect(empty.repairs).toEqual([]);
    expect(empty.root.children.length).toEqual(1);

    // a filtered tag that is closed by an ancestor is repaired as well
    const filtered = DomParser({ lenient: true, filterTags: ["iframe"] });
    const filteredResult = filtered.parseFromString("<div><iframe>x</div>");
    expect(filteredResult.repairs).toEqual([{ type: "implicit-close", tag: "iframe" }]);
    expect(filteredResult.root.children.length).toEqual(1);

    // strict mode still throws and reports no repairs
    const strict = DomParser();
    expect(strict.parseFromString("<div></div>").repairs).toEqual([]);
    expect(() => strict.parseFromString("<div><span></div>")).toThrow(
      "DomParserError: Mismatched closing tag: </div>. Expected closing tag for <span>.",
    );
    expect(() => strict.parseFromString("</div>")).toThrow(
      "DomParserError: Mismatched closing tag: </div>. No open tag found.",
    );
    expect(() => strict.parseFromString("<div>")).toThrow("DomParserError: Unclosed tag: <div>.");
  });

  test(`Test closing tags with attributes`, () => {
    // the attributes of a closing tag are ignored, the browsers match the name
    // of the tag only
    const light = Parser().parseFromString(`<div>x</div class="y">`);
    expect(light.root.children.length).toEqual(1);
    expect(light.root.children[0].nodeName).toEqual("DIV");
    expect(light.root.children?.[0]?.children?.length).toEqual(1);

    const dom = DomParser().parseFromString(`<div>x</div class="y">`);
    expect(dom.root.children.length).toEqual(1);
    expect(dom.root.children[0].nodeName).toEqual("DIV");
    expect(dom.root.children[0].childNodes.length).toEqual(1);
    expect(dom.root.children[0].childNodes[0].nodeValue).toEqual("x");

    const lenient = DomParser({ lenient: true }).parseFromString(`<div>x</div class="y">`);
    expect(lenient.repairs).toEqual([]);
    expect(lenient.root.children.length).toEqual(1);
  });

  test(`Test empty text nodes`, () => {
    // an empty script block does not create an empty text node, the same way a
    // browser does not create one
    const light = Parser().parseFromString("<div><script></script>x</div>");
    expect(light.root.children[0]?.children?.length).toEqual(2);
    expect(light?.root?.children[0]?.children?.[0]?.nodeName).toEqual("SCRIPT");
    expect(light?.root?.children?.[0]?.children?.[0]?.children?.length).toEqual(0);
    expect(light?.root?.children?.[0]?.children?.[1]?.nodeName).toEqual("#text");
    expect(light?.root?.children?.[0]?.children?.[1]?.nodeValue).toEqual("x");

    const dom = DomParser().parseFromString("<div><style></style>x</div>");
    expect(dom.root.children[0].childNodes.length).toEqual(2);
    expect(dom.root.children[0].childNodes[0].nodeName).toEqual("STYLE");
    // @ts-expect-error - yea
    expect(dom.root.children[0]?.childNodes?.[0]?.childNodes?.length).toEqual(0);
    expect(dom.root.children[0].childNodes[1].nodeValue).toEqual("x");
  });

  test(`Test chunk boundaries`, () => {
    const source = "<script>a</script x=<y>rest";
    const reference = tokenize(source);
    // the raw text closing tag can end after the chunk, the source that was
    // consumed with it must not be read again
    for (let chunkSize = 4; chunkSize <= 40; chunkSize += 1) {
      expect(tokenize(source, { chunkSize })).toEqual(reference);
    }

    // a source without any tag is a single text token
    expect(tokenize("plain text without tags", { chunkSize: 8 })).toEqual([
      { tokenType: "text", value: "plain text without tags", isSC: false },
    ]);

    // a text run that ends after the chunk continues in the next chunk
    const marked = "<div>text<span>x</span></div>";
    const markedReference = tokenize(marked);
    for (let chunkSize = 4; chunkSize <= 40; chunkSize += 1) {
      expect(tokenize(marked, { chunkSize })).toEqual(markedReference);
    }
  });

  test(`Test lenient mode warnings`, () => {
    const warnings: string[] = [];
    const original = console.warn;
    console.warn = (...args: unknown[]) => {
      warnings.push(args.join(" "));
    };
    try {
      const parser = DomParser({ lenient: true });
      parser.parseFromString("<div><span></div>");
      expect(warnings).toEqual(["[domparser] Implicitly closed <span>."]);
    } finally {
      console.warn = original;
    }

    // the repair callback replaces the console warnings
    const repairs: DomParserRepair[] = [];
    const quiet = DomParser({
      lenient: true,
      onRepair: (repair) => repairs.push(repair),
    });
    const quietWarnings: string[] = [];
    console.warn = (...args: unknown[]) => {
      quietWarnings.push(args.join(" "));
    };
    try {
      quiet.parseFromString("<div><span></div>");
    } finally {
      console.warn = original;
    }
    expect(quietWarnings).toEqual([]);
    expect(repairs).toEqual([{ type: "implicit-close", tag: "span" }]);
  });

  test(`Test lenient mode warning cap`, () => {
    const warnings: string[] = [];
    const original = console.warn;
    console.warn = (...args: unknown[]) => {
      warnings.push(args.join(" "));
    };
    try {
      const parser = DomParser({ lenient: true });
      const markup = Array.from({ length: 15 }, (_, index) => `<div${index}>`).join("");
      parser.parseFromString(markup);
    } finally {
      console.warn = original;
    }
    expect(warnings.length).toEqual(11);
    expect(warnings[0]).toEqual(
      "[domparser] Implicitly closed <div14> at the end of the document.",
    );
    expect(warnings[10]).toEqual("[domparser] 5 further repair(s) were suppressed.");
  });

  test(`Test block aware serialization`, () => {
    const parse = (html: string) => DomParser().parseFromString(html).root.children[0];

    // block level children are placed on their own line
    const blocks = parse("<div><p>a</p><p>b</p></div>");
    expect(blocks.outerHTML).toEqual("<div>\n  <p>a</p>\n  <p>b</p>\n</div>");
    expect(blocks.innerHTML).toEqual("<p>a</p>\n<p>b</p>");

    // inline children are serialized without any whitespace between them
    const inline = parse("<div>Hello<b>world</b></div>");
    expect(inline.outerHTML).toEqual("<div>Hello<b>world</b></div>");
    expect(inline.textContent).toEqual("Helloworld");

    // the whitespace of a code block is not fabricated anymore
    const code = parse("<pre><code><span>npx</span><span>sv</span></code></pre>");
    expect(code.outerHTML).toEqual("<pre><code><span>npx</span><span>sv</span></code></pre>");

    // a list keeps one item per line
    const list = parse("<ul><li>one</li><li>two</li></ul>");
    expect(list.outerHTML).toEqual("<ul>\n  <li>one</li>\n  <li>two</li>\n</ul>");

    // text after a block level child is concatenated, with no separators
    const mixed = parse("<div><p>a</p>tail<span>b</span></div>");
    expect(mixed.textContent).toEqual("atailb");

    // a line break element contributes no text
    expect(parse("<div>line1<br>line2</div>").textContent).toEqual("line1line2");

    // a script element contributes its text, with no separators around it
    expect(parse("<div>a<script>var x=1;</script>b</div>").textContent).toEqual("avar x=1;b");

    // comments are not serialized
    const commented = parse("<div><!-- c --><span>a</span></div>");
    expect(commented.outerHTML).toEqual("<div><span>a</span></div>");

    // comments are not part of the text content
    expect(commented.textContent).toEqual("a");
  });

  test(`Test innerText`, () => {
    const parse = (html: string) => DomParser().parseFromString(html).root.children[0];

    // block level children break the text flow
    expect(parse("<ul><li>one</li><li>two</li></ul>").innerText).toEqual("one\ntwo");
    expect(parse("<div><p>a</p>tail<span>b</span></div>").innerText).toEqual("a\ntailb");

    // a line break element breaks the text flow
    expect(parse("<div>a<br>b</div>").innerText).toEqual("a\nb");

    // whitespace runs collapse into a single space
    expect(parse("<div>  lots   of \n space  </div>").innerText).toEqual("lots of space");

    // script and style are not rendered
    expect(
      parse("<div><script>var x = 1;</script><style>a { color: red }</style><p>text</p></div>")
        .innerText,
    ).toEqual("text");

    // comments are not rendered
    expect(parse("<div><!-- comment -->text</div>").innerText).toEqual("text");

    // the whitespace of a preformatted block is kept
    expect(parse("<pre>  a  \n  b  </pre>").innerText).toEqual("  a  \n  b  ");

    // a script or style element has no rendered text
    expect(parse("<script>var x = 1;</script>").innerText).toEqual("");
    expect(parse("<style>a { color: red }</style>").innerText).toEqual("");

    // an empty element has no text
    expect(parse("<div></div>").innerText).toEqual("");

    // a line break before a block does not add another line
    expect(parse("<div><br><p>a</p></div>").innerText).toEqual("\na");

    // text that follows an inline element is kept together
    expect(parse("<div><b>x</b>text</div>").innerText).toEqual("xtext");

    // a text node with leading whitespace does not start the line with a space
    const doc = DomParser().parseFromString("<div></div>");
    const div = doc.root.children[0];
    div.appendChild(doc.root.createTextNode("  spaced"));
    expect(div.innerText).toEqual("spaced");

    // whitespace-only text between blocks is dropped
    expect(parse("<div>\n  <p>a</p>\n</div>").innerText).toEqual("a");

    // a whitespace-only text node at a line boundary renders nothing
    const preserved = DomParser({ preserveWhitespace: true }).parseFromString(
      "<div>a<br>   </div>",
    );
    expect(preserved.root.children[0].innerText).toEqual("a\n");

    // the whitespace of a preformatted block inside a regular node is kept
    expect(parse("<div><pre>  keep  </pre></div>").innerText).toEqual("  keep  ");

    // a preformatted block followed by a block keeps its trailing whitespace
    expect(parse("<div><pre>x </pre><p>z</p></div>").innerText).toEqual("x \nz");

    // a preformatted block inside a block starts its own line and keeps its trailing whitespace
    expect(parse("<p>a<pre>b </pre></p>").innerText).toEqual("a\nb ");
  });

  test(`Test preformatted nodes`, () => {
    const parse = (html: string) => DomParser().parseFromString(html).root.children[0];

    // a preformatted element and its descendants are flagged
    const pre = parse("<pre><code>  a  </code></pre>");
    expect(pre.preformatted).toEqual(true);
    expect(pre.children[0].preformatted).toEqual(true);
    expect((pre.children[0].childNodes[0] as TextNode).preformatted).toEqual(true);

    // a regular element is not flagged
    const div = parse("<div><span>text</span></div>");
    expect(div.preformatted).toEqual(false);
    expect(div.children[0].preformatted).toEqual(false);

    // a textarea is preformatted as well
    expect(parse("<textarea>  a  </textarea>").preformatted).toEqual(true);

    // the whitespace of the descendants of a preformatted element is kept
    expect(parse("<pre><code>  a  \n  b  </code></pre>").children[0].innerText).toEqual(
      "  a  \n  b  ",
    );
  });

  test(`Test whitespace preservation`, () => {
    // by default the whitespace only text nodes are dropped
    const compact = DomParser().parseFromString("<div>\n  <span>a</span>\n</div>");
    expect(compact.root.children[0].childNodes.length).toEqual(1);

    // with the option enabled the original whitespace is kept
    const preserved = DomParser({ preserveWhitespace: true }).parseFromString(
      "<div>\n  <span>a</span>\n</div>",
    );
    const div = preserved.root.children[0];
    expect(div.childNodes.length).toEqual(3);
    expect((div.childNodes[0] as TextNode).nodeValue).toEqual("\n  ");
    expect((div.childNodes[2] as TextNode).nodeValue).toEqual("\n");
    expect(div.innerHTML).toEqual("\n  <span>a</span>\n");

    // the content of a script element keeps its whitespace as well
    const script = DomParser({ preserveWhitespace: true }).parseFromString(
      "<script>  var x = 1;  </script>",
    );
    expect((script.root.children[0].childNodes[0] as TextNode).nodeValue).toEqual("  var x = 1;  ");
  });

  test(`Test raw text elements`, () => {
    // the content of a script or a style is raw text, only the matching
    // closing tag ends it, the quotes and the backticks have no meaning
    const unbalanced = DomParser({ lenient: true }).parseFromString(
      `<div>before</div><script>// don't panic\nvar a = 1;</script><div>after</div>`,
    );
    expect(unbalanced.root.all).toHaveLength(3);
    expect(unbalanced.root.children[2].textContent).toEqual("after");
    expect((unbalanced.root.children[1].childNodes[0] as TextNode).nodeValue).toEqual(
      "// don't panic\nvar a = 1;",
    );

    // a style tag does not end a script
    const mixed = DomParser().parseFromString(`<script>a</style>b</script>c`);
    expect(mixed.root.all).toHaveLength(1);
    expect((mixed.root.children[0].childNodes[0] as TextNode).nodeValue).toEqual("a</style>b");
    expect(mixed.root.childNodes[1].nodeValue).toEqual("c");

    // the character that follows the closing tag is not dropped
    const tail = DomParser().parseFromString(`<script>a</script>b`);
    expect(tail.root.all).toHaveLength(1);
    expect(tail.root.childNodes[1].nodeValue).toEqual("b");

    // the name of the tag is case insensitive
    const upper = DomParser().parseFromString(`<SCRIPT>a</SCRIPT>b`);
    expect(upper.root.all).toHaveLength(1);
    expect(upper.root.children[0].tagName).toEqual("SCRIPT");
    expect(upper.root.childNodes[1].nodeValue).toEqual("b");

    // a longer name that starts with the same letters is not a raw text tag
    const longer = DomParser().parseFromString(`<scripture>a</scripture>b`);
    expect(longer.root.all).toHaveLength(1);
    expect(longer.root.children[0].tagName).toEqual("scripture");
    expect(longer.root.childNodes[1].nodeValue).toEqual("b");

    // the closing tag of a raw text element is matched case insensitively
    const mixedCase = DomParser().parseFromString(`<script>a</ScRiPt>b`);
    expect(mixedCase.root.all).toHaveLength(1);
    expect(mixedCase.root.childNodes[1].nodeValue).toEqual("b");
  });

  test(`Test RCDATA elements`, () => {
    // the content of a title or a textarea is RCDATA, only the matching
    // closing tag ends it, the tags inside it are not parsed
    const title = DomParser().parseFromString(`<title><b>not bold</b></title><p>after</p>`);
    expect(title.root.all).toHaveLength(2);
    expect((title.root.children[0].childNodes[0] as TextNode).nodeValue).toEqual("<b>not bold</b>");
    expect(title.root.children[1].tagName).toEqual("p");

    const textarea = DomParser().parseFromString(
      `<div><textarea><Command id="c">text</Command></textarea></div>`,
    );
    expect(textarea.root.all).toHaveLength(2);
    expect(textarea.root.children[0].children[0].tagName).toEqual("textarea");
    expect((textarea.root.children[0].children[0].childNodes[0] as TextNode).nodeValue).toEqual(
      `<Command id="c">text</Command>`,
    );

    // the character references are decoded like any other text when the
    // entities are decoded, and stay as they are when they are not
    const decoded = DomParser({ decodeEntities: true }).parseFromString(
      `<title>&amp; &#65; &lt;title&gt;</title>`,
    );
    expect((decoded.root.children[0].childNodes[0] as TextNode).nodeValue).toEqual("& A <title>");
    const raw = DomParser().parseFromString(`<title>&amp;</title>`);
    expect((raw.root.children[0].childNodes[0] as TextNode).nodeValue).toEqual("&amp;");

    // the content of a script stays raw when the entities are decoded
    const script = DomParser({ decodeEntities: true }).parseFromString(
      `<script>a &amp;&amp; b</script>`,
    );
    expect((script.root.children[0].childNodes[0] as TextNode).nodeValue).toEqual("a &amp;&amp; b");

    // an unterminated RCDATA element keeps its text, the references are decoded
    const unterminated = DomParser({ lenient: true, decodeEntities: true }).parseFromString(
      `<textarea>a &amp; b`,
    );
    expect((unterminated.root.children[0].childNodes[0] as TextNode).nodeValue).toEqual("a & b");

    // the closing tag of an RCDATA element is matched case insensitively
    const upper = DomParser().parseFromString(`<TITLE>a</TITLE>b`);
    expect(upper.root.children[0].tagName).toEqual("TITLE");
    expect(upper.root.childNodes[1].nodeValue).toEqual("b");

    // a longer name that starts with the same letters is not an RCDATA tag
    const longer = DomParser().parseFromString(`<titled>a</titled>b`);
    expect(longer.root.children[0].tagName).toEqual("titled");
    expect(longer.root.childNodes[1].nodeValue).toEqual("b");

    const longerTextarea = DomParser().parseFromString(`<textareax>a</textareax>b`);
    expect(longerTextarea.root.children[0].tagName).toEqual("textareax");
    expect(longerTextarea.root.childNodes[1].nodeValue).toEqual("b");
  });

  test(`Test edge cases`, () => {
    // @ts-expect-error - this is normal
    expect(escape(null)).toEqual("");
    expect(getAttributes("")).toEqual({});
    expect(Parser().parseFromString(), "parse an empty string").toEqual({
      root: { nodeName: "#document", children: [] },
      components: [],
      tags: [],
    });
    expect(
      Parser().parseFromString("<!doctype html><span />").root.children[0],
      "doctype tags must be stripped",
    ).toEqual({
      tagName: "span",
      nodeName: "SPAN",
      children: [],
      attributes: {},
    });
    expect(DomParser().parseFromString("<html></html>").root.documentElement?.innerHTML).toEqual(
      "",
    );
    expect(DomParser().parseFromString("<html></html>").root.documentElement?.outerHTML).toContain(
      "<html></html>",
    );
    expect(DomParser().parseFromString("<html></html>").root.documentElement?.outerHTML).toContain(
      "<html></html>",
    );
    expect(
      DomParser().parseFromString("<html><h1>This is<br>title</h1></html>").root.documentElement
        ?.textContent,
    ).toEqual("This istitle");

    type AdvancedNode = DOMNode & { classList?: "string" };
    const myNodes: AdvancedNode[] = [];
    DomParser({
      onNodeCallback: (n) => {
        Object.assign(n, { classList: "nice" });
        myNodes.push(n as AdvancedNode);
        // console.log(n);
        return n;
      },
    }).parseFromString("<html></html>");
    expect(myNodes.length).toEqual(1);
    expect(myNodes[0].classList).toEqual("nice");
    try {
      DomParser().parseFromString("<html></span>");
    } catch (er) {
      expect(er).toBeDefined();
      expect((er as Error).message).toEqual(
        "DomParserError: Mismatched closing tag: </span>. Expected closing tag for <html>.",
      );
    }
    try {
      DomParser().parseFromString("</html>");
    } catch (er) {
      expect(er).toBeDefined();
      expect((er as Error).message).toEqual(
        "DomParserError: Mismatched closing tag: </html>. No open tag found.",
      );
    }
    try {
      DomParser().parseFromString("<html><p><span><clipPath></p></html>");
    } catch (er) {
      expect(er).toBeDefined();
      expect((er as Error).message).toEqual(
        "DomParserError: Mismatched closing tag: </p>. Expected closing tag for <clippath>.",
      );
    }
    try {
      // @ts-expect-error
      DomParser().parseFromString({});
    } catch (er) {
      expect(er).toBeDefined();
      expect((er as Error).message).toEqual("DomParserError: 1st parameter is not a string.");
    }
    try {
      // @ts-expect-error
      DomParser("test").parseFromString("<html>Test</html");
    } catch (er) {
      expect(er).toBeDefined();
      expect((er as Error).message).toEqual("DomParserError: 1st parameter is not an object.");
    }
    try {
      // @ts-expect-error
      DomParser().parseFromString("<html>Test</html>").root.append("Some text node");
    } catch (er) {
      expect(er).toBeDefined();
      expect((er as Error).message).toEqual("DomParserError: Invalid node.");
    }
    try {
      DomParser().parseFromString("<html>Test</html");
    } catch (er) {
      expect(er).toBeDefined();
      expect((er as Error).message).toEqual("DomParserError: Unclosed tag: <html>.");
    }
    // case-insensitive tag matching
    expect(
      DomParser().parseFromString('<DIV><BR><META charset="utf-8"></DIV>').root.all,
    ).toHaveLength(3);
    expect(DomParser().parseFromString("<HTML></HTML>").root.all).toHaveLength(1);
    expect(
      DomParser({ filterTags: ["script"] }).parseFromString("<SCRIPT>test</SCRIPT>").root.all,
    ).toHaveLength(0);
    // case-insensitive filterAttrs
    expect(
      DomParser({ filterAttrs: ["DISABLED"] })
        .parseFromString("<button disabled></button>")
        .root.all[0].attributes.has("disabled"),
    ).toBeFalsy();
    // convertToNode handles empty strings and comments
    const doc2 = DomParser().parseFromString();
    const p = doc2.root.createElement("p", "", "real text");
    doc2.root.append(p);
    expect(p.textContent).toEqual("real text");
    const span = doc2.root.createElement("span", "<!-- comment -->", "text");
    expect(span.childNodes[0].nodeName).toEqual("#comment");
    expect(span.childNodes[0].textContent).toEqual("<!-- comment -->");
    // expect(DomParser().parseFromString("<pre><script>let a = 0;<\/script></pre>").root.all).toHaveLength(1);
    expect(
      DomParser().parseFromString('<pre>&lt;script type"js"&gt;let a = 0;&lt;/script&gt;</pre>')
        .root.all,
    ).toHaveLength(1);
    // the content of a script or a style is raw text, only the matching
    // closing tag ends it, the same way the browsers handle it
    const rawText = [
      `
        <script>
          var test = "<script>let a = 0;</script>";
        </script>
      `,
      "<script>var test = `<script>let a = 0;</script>`;</script>",
      "<script>var test = '<script>let a = 0;</script>';</script>",
      '<style> head { display: none } body { margin: 0 } header { content: "</style>" }</style>',
      `
      <style>
        head { display: none }
        body { margin: 0 }
        header { content: '</style>' }
      </style>`,
    ];
    for (const html of rawText) {
      // the closing tag inside the raw text ends the element, the leftover
      // closing tag has no open tag to close
      expect(() => DomParser().parseFromString(html)).toThrow(
        "DomParserError: Mismatched closing tag: </",
      );
      const { root, repairs } = DomParser({ lenient: true }).parseFromString(html);
      expect(root.all).toHaveLength(1);
      expect(repairs).toHaveLength(1);
      expect(repairs[0].type).toEqual("discard-closer");
    }
    expect(DomParser().parseFromString(`<style id=someid" />`).root.all).toHaveLength(1);
    // an unterminated quoted value drops the tag, the same way a browser does
    expect(DomParser().parseFromString(`<meta name="description>`).root.all).toHaveLength(0); // isRoot / isNode / isTag / isPrimitive type guards
    const { root } = DomParser().parseFromString("<html></html>");
    expect(isRoot(root)).toBeTruthy();
    expect(isRoot({ nodeName: "#document", children: [] })).toBeTruthy();
    expect(isRoot(null as never)).toBeFalsy();
    expect(isNode(root)).toBeTruthy();
    expect(isNode(null as never)).toBeFalsy();
    expect(isTag(root.documentElement!)).toBeTruthy();
    expect(isPrimitive("hello")).toBeTruthy();
    expect(isPrimitive(42)).toBeTruthy();
    expect(isPrimitive(null)).toBeFalsy();
    expect(fromCharCode(60)).toEqual("<");
    expect(charCodeAt("<", 0)).toEqual(60);
    expect(endsWith("script", "t")).toBeTruthy();
    expect(tokenize("<script>var x = 1;")).toEqual([
      { tokenType: "tag", value: "script", isSC: false },
      { tokenType: "text", value: "var x = 1;", isSC: false },
    ]);
    // the content of a raw text element is skipped when it is over the limit
    expect(tokenize("<script>var x = 1;", { maxScriptSize: 2 })).toEqual([
      { tokenType: "tag", value: "script", isSC: false },
    ]);
    expect(tokenize("<>")).toEqual([]);
    expect(tokenize("<script>var x = 1;</script>", { maxScriptSize: 0 })).toEqual([
      { tokenType: "tag", value: "script", isSC: false },
      { tokenType: "tag", value: "/script", isSC: false },
    ]);
    expect(tokenize("<script>var x = 1;</script>", { maxScriptSize: 2 })).toEqual([
      { tokenType: "tag", value: "script", isSC: false },
      { tokenType: "tag", value: "/script", isSC: false },
    ]);
    expect(tokenize("<script>let a = 'x'; let b = 'y';</script>")).toEqual([
      { tokenType: "tag", value: "script", isSC: false },
      { tokenType: "text", value: "let a = 'x'; let b = 'y';", isSC: false },
      { tokenType: "tag", value: "/script", isSC: false },
    ]);
    expect(tokenize(`<script>let a = 'say "hi"';</script>`)).toEqual([
      { tokenType: "tag", value: "script", isSC: false },
      { tokenType: "text", value: `let a = 'say "hi"';`, isSC: false },
      { tokenType: "tag", value: "/script", isSC: false },
    ]);
    expect(tokenize("<script>if (a<b) {}</script>")).toEqual([
      { tokenType: "tag", value: "script", isSC: false },
      { tokenType: "text", value: "if (a<b) {}", isSC: false },
      { tokenType: "tag", value: "/script", isSC: false },
    ]);
    expect(tokenize("<script>x</style>y</script>")).toEqual([
      { tokenType: "tag", value: "script", isSC: false },
      { tokenType: "text", value: "x</style>y", isSC: false },
      { tokenType: "tag", value: "/script", isSC: false },
    ]);
    expect(tokenize("<script>// don't panic</script>")).toEqual([
      { tokenType: "tag", value: "script", isSC: false },
      { tokenType: "text", value: "// don't panic", isSC: false },
      { tokenType: "tag", value: "/script", isSC: false },
    ]);
    expect(tokenize("<script>a</script>b")).toEqual([
      { tokenType: "tag", value: "script", isSC: false },
      { tokenType: "text", value: "a", isSC: false },
      { tokenType: "tag", value: "/script", isSC: false },
      { tokenType: "text", value: "b", isSC: false },
    ]);
    // the closing tag of a raw text element is not terminated, the content of
    // the element is the rest of the source
    expect(tokenize("<script>a</script")).toEqual([
      { tokenType: "tag", value: "script", isSC: false },
      { tokenType: "text", value: "a</script", isSC: false },
    ]);
    // the closing tag of a raw text element is not closed, the content of the
    // element ends at the name of the closing tag
    expect(tokenize("<script>a</script ")).toEqual([
      { tokenType: "tag", value: "script", isSC: false },
      { tokenType: "text", value: "a", isSC: false },
      { tokenType: "tag", value: "/script", isSC: false },
    ]);
    // a closing tag with a longer name does not close the element
    expect(tokenize("<script>a</scriptx>b</script>c")).toEqual([
      { tokenType: "tag", value: "script", isSC: false },
      { tokenType: "text", value: "a</scriptx>b", isSC: false },
      { tokenType: "tag", value: "/script", isSC: false },
      { tokenType: "text", value: "c", isSC: false },
    ]);
    // the attributes of the closing tag are ignored, a ">" inside a quoted
    // value does not end the tag
    expect(tokenize('<script>a</script foo="x>y">b')).toEqual([
      { tokenType: "tag", value: "script", isSC: false },
      { tokenType: "text", value: "a", isSC: false },
      { tokenType: "tag", value: "/script", isSC: false },
      { tokenType: "text", value: "b", isSC: false },
    ]);
    // a quote inside an unquoted value is a part of that value
    expect(tokenize("<script>a</script foo=it's>b")).toEqual([
      { tokenType: "tag", value: "script", isSC: false },
      { tokenType: "text", value: "a", isSC: false },
      { tokenType: "tag", value: "/script", isSC: false },
      { tokenType: "text", value: "b", isSC: false },
    ]);
    expect(tokenize("<!>")).toEqual([{ tokenType: "tag", value: "!", isSC: false }]);
    expect(tokenize("<!x>")).toEqual([{ tokenType: "tag", value: "!x", isSC: false }]);
    expect(tokenize("<!notdoctype>")).toEqual([
      { tokenType: "tag", value: "!notdoctype", isSC: false },
    ]);
    expect(tokenize('<div "x">')).toEqual([{ tokenType: "tag", value: 'div "x"', isSC: false }]);
    expect(tokenize("<!DOCTYPE html>")).toEqual([
      { tokenType: "doctype", value: "!DOCTYPE html", isSC: false },
    ]);
  });
});
