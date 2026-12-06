const fs = require("node:fs");
const oldLib = require("./fixtures/v0.1-latest/dist/index.cjs");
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
  const b = JSON.stringify(newLib.tokenize(html));
  console.log(f, a === b ? "identical" : "DIFFERENT");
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
  '<script>let x = "</script>";</script>',
  "<script>let x = `</script>`;</script>",
  '<style>x{content:"</style>"}</style>',
  "<pre>  hello\n world </pre>",
  "<html>Test</html",
  '<meta name="description>',
  '<style id=someid" />',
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
  const b = JSON.stringify(newLib.tokenize(html));
  if (a !== b) {
    console.log("DIFF", JSON.stringify(html));
    console.log("old:", a);
    console.log("new:", b);
    failed = true;
  }
}

if (failed) process.exitCode = 1;
