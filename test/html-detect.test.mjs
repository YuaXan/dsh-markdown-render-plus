import assert from "node:assert/strict";
import fs from "node:fs";
import { containsRawHtml } from "../src/html-detect.mjs";

const cases = [
  ["plain Markdown", "# Title\n\nText with `code` and **bold**.", false],
  ["inline HTML", "A <span style=\"color:red\">red</span> word.", true],
  ["block HTML", "<div align=\"center\">x</div>", true],
  ["HTML in fenced code", "```html\n<div>x</div>\n```", false],
  ["HTML in tilde fence", "~~~\n<div>x</div>\n~~~", false],
  ["HTML in inline code", "Use `<div>` literally.", false],
  ["autolink", "See <https://example.com/a>.", false],
  ["email autolink", "Mail <user@example.com>.", false],
  ["comparison", "a < b and c > d", false],
  ["HTML comment only", "<!-- a note -->", false],
  ["details", "<details>\n<summary>x</summary>\n</details>", true],
];

for (const [name, input, expected] of cases) {
  assert.equal(containsRawHtml(input), expected, name);
  console.log(`ok - ${name}`);
}

for (const name of ["README.md", "README_zh.md"]) {
  const source = fs.readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
  assert.equal(containsRawHtml(source), false, name);
  console.log(`ok - ${name} uses the native renderer`);
}

assert.equal(
  containsRawHtml(fs.readFileSync(new URL("../demo.md", import.meta.url), "utf8")),
  true,
  "demo.md must use the HTML renderer",
);
console.log("ok - demo.md uses the HTML renderer");

console.log(`\n${cases.length + 3} cases passed`);
