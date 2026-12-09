const fs = require("node:fs");
const oldLib = require("./fixtures/v0.1-latest/dist/index.cjs");
const v021Lib = require("./fixtures/v0.2.1/dist/index.cjs");
const newLib = require("../dist/index.cjs");

const files = [
  "sample-small.html",
  "sample-medium.html",
  "sample-large.html",
  "sample-deep.html",
  "sample-svg.html",
];
let failed = false;

for (const f of files) {
  const html = fs.readFileSync(require("node:path").join(__dirname, "fixtures", f), "utf8");
  const a = JSON.stringify(oldLib.tokenize(html));
  const a021 = JSON.stringify(v021Lib.tokenize(html));
  const b = JSON.stringify(newLib.tokenize(html));
  console.log(f, a === b ? "identical" : "DIFFERENT");
  if (a021 !== b) {
    console.log("  v0.2.1 DIFFERENT");
    failed = true;
  }
  if (a !== b) {
    failed = true;
    // find first divergence
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (a[i] !== b[i]) {
        console.log("first divergence at", i);
        console.log("old:", a.slice(Math.max(0, i - 80), i + 80));
        console.log("new:", b.slice(Math.max(0, i - 80), i + 80));
        break;
      }
    }
  }
}

const cases = [
  "<!-- comment -->",
  "<![CDATA[<x>&]]>",
  "<pre>  hello\n world </pre>",
  "<html>Test</html",
  "<button disabled></button>",
  "",
  "text before <div>text inside</div> after",
  "<div class='x'>a & b</div>",
  '<div title="multi word">x</div>',
  "<self-closing />",
  '<Custom-Element attr="1">inner</Custom-Element>',
];

for (const html of cases) {
  const a = JSON.stringify(oldLib.tokenize(html));
  const a021 = JSON.stringify(v021Lib.tokenize(html));
  const b = JSON.stringify(newLib.tokenize(html));
  if (a !== b || a021 !== b) {
    console.log("DIFF", JSON.stringify(html));
    console.log("old:", a);
    console.log("v0.2.1:", a021);
    console.log("new:", b);
    failed = true;
  }
}

// The value of an attribute is quoted only when the quote follows the equals
// sign, a ">" inside a quoted value does not end the tag. The 0.1.x release
// ended the tag at the first ">" and dropped the attributes of the tag when
// a quote was left open. These cases are the intentional divergences of the
// 0.3.0 release, they match the browser behavior.
const attributeCases = [
  '<div title="a > b">x</div>',
  '<div class="not-has-[>code]">x</div>',
  '<style id=someid" />',
  '<meta name="description>',
  '<div title="unclosed><p>hello</p>',
];

for (const html of attributeCases) {
  const a = JSON.stringify(oldLib.tokenize(html));
  const a021 = JSON.stringify(v021Lib.tokenize(html));
  const b = JSON.stringify(newLib.tokenize(html));
  if (a === b || a021 === b) {
    console.log("EXPECTED DIFF", JSON.stringify(html));
    console.log("the quoted attribute values were not fixed");
    failed = true;
  } else {
    console.log("quoted attribute fixed", JSON.stringify(html));
  }
}

// The content of a script or a style is raw text, only the matching closing
// tag ends it, the quotes and the backticks have no meaning inside it.
// The 0.1.x and 0.2.1 releases tracked the quotes and the backticks, an unbalanced one
// swallowed the rest of the document. These cases are the intentional
// divergences of the 0.3.0 release, they match the browser behavior.
const rawTextCases = [
  '<script>let x = "</script>";</script>',
  "<script>let x = `</script>`;</script>",
  '<style>x{content:"</style>"}</style>',
];

for (const html of rawTextCases) {
  const a = JSON.stringify(oldLib.tokenize(html));
  const a021 = JSON.stringify(v021Lib.tokenize(html));
  const b = JSON.stringify(newLib.tokenize(html));
  if (a === b || a021 === b) {
    console.log("EXPECTED DIFF", JSON.stringify(html));
    console.log("the raw text handling was not fixed");
    failed = true;
  } else {
    console.log("raw text fixed", JSON.stringify(html));
  }
}

if (failed) process.exitCode = 1;
