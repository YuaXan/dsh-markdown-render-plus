import assert from "node:assert/strict";
import fs from "node:fs";
import { htmlToMarkdown } from "../src/html-to-markdown.mjs";

const cases = [
  {
    name: "simple table",
    input: "前言\n\n<table><tr><td>项目</td><td>要求</td></tr><tr><td>尺寸</td><td>300 x 210 mm</td></tr></table>\n\n后记",
    includes: ["| 项目 | 要求 |", "| --- | --- |", "| 尺寸 | 300 x 210 mm |"],
    excludes: ["<table", "<td"],
  },
  {
    name: "multiline indented table",
    input: "## 参数\n\n<table>\n  <tr>\n    <td>项目</td>\n    <td>要求</td>\n  </tr>\n  <tr>\n    <td>尺寸</td>\n    <td>300 x 210 x 100 mm</td>\n  </tr>\n</table>",
    includes: ["| 项目 | 要求 |", "| 尺寸 | 300 x 210 x 100 mm |"],
    excludes: ["<table"],
  },
  {
    name: "colspan approximation",
    input: "<table><tr><td colspan=\"2\">合计</td></tr><tr><td>1</td><td>2</td></tr></table>",
    includes: ["| 合计 |  |", "| 1 | 2 |"],
  },
  {
    name: "inline tags",
    input: "这是 <b>加粗</b>、<i>斜体</i>、<code>a &lt; b</code> 和 <a href=\"https://example.com/x\">链接</a>。<br>下一行",
    includes: ["**加粗**", "*斜体*", "`a < b`", "[链接](https://example.com/x)", "下一行"],
    excludes: ["<b>", "<i>", "<a "],
  },
  {
    name: "unsafe link is removed but text stays",
    input: "<a href=\"javascript:alert(1)\">点我</a>",
    includes: ["点我"],
    excludes: ["javascript:"],
  },
  {
    name: "pre code block",
    input: "<pre><code class=\"language-js\">if (a &lt; b) {\n  run();\n}</code></pre>",
    includes: ["```js", "if (a < b) {", "```"],
  },
  {
    name: "script and style dropped",
    input: "前<script>alert(1)</script>中<style>.x{color:red}</style>后",
    includes: ["前中后"],
    excludes: ["alert", "color:red", "<script"],
  },
  {
    name: "fenced code untouched",
    input: "```html\n<table><tr><td>x</td></tr></table>\n```",
    includes: ["<table><tr><td>x</td></tr></table>"],
    excludes: ["| x |"],
  },
  {
    name: "inline code untouched",
    input: "`<b>not bold</b>` and <b>bold</b>",
    includes: ["`<b>not bold</b>`", "**bold**"],
  },
  {
    name: "lists and headings",
    input: "<h2>标题</h2><ul><li>一</li><li>二</li></ul>",
    includes: ["## 标题", "- 一", "- 二"],
    excludes: ["<h2>"],
  },
  {
    name: "entities",
    input: "<p>A &amp; B &lt; C &nbsp; D &#65;</p>",
    includes: ["A & B < C", "D A"],
  },
  {
    name: "markdown autolink preserved",
    input: "见 <https://example.com/a> 和 <b>粗体</b>",
    includes: ["<https://example.com/a>", "**粗体**"],
  },
  {
    name: "comparison sign is not a tag",
    input: "当 a < b 且 b > c 时",
    includes: ["a < b 且 b > c"],
  },
  {
    name: "image",
    input: "<img src=\"https://example.com/a.png\" alt=\"图\" title=\"标题\">",
    includes: ["![图](https://example.com/a.png \"标题\")"],
  },
  {
    name: "blockquote",
    input: "<blockquote><p>引用一</p><p>引用二</p></blockquote>",
    includes: ["> 引用一", "> 引用二"],
  },
  {
    name: "fenced blocks do not swallow inline code",
    input: "Use `plugin_manager` first.\n\n```text\nplugin_manager install_bundle\n```\n\nThen read `client.js`.",
    includes: ["`plugin_manager`", "```text", "plugin_manager install_bundle", "`client.js`"],
    excludes: ["DSHMD_CODE"],
  },
  {
    name: "unclosed inline code does not swallow a fence",
    input: "An unmatched ` tick before.\n\n```text\nfence\n```\n\nA `pair` after.",
    includes: ["An unmatched ` tick before.", "```text", "fence", "`pair`"],
    excludes: ["DSHMD_CODE"],
  },
];

for (const testCase of cases) {
  const actual = htmlToMarkdown(testCase.input);
  for (const expected of testCase.includes ?? []) {
    assert.ok(
      actual.includes(expected),
      `${testCase.name}: expected to include ${JSON.stringify(expected)}\n--- actual ---\n${actual}`,
    );
  }
  for (const forbidden of testCase.excludes ?? []) {
    assert.ok(
      !actual.includes(forbidden),
      `${testCase.name}: expected to exclude ${JSON.stringify(forbidden)}\n--- actual ---\n${actual}`,
    );
  }
  assert.ok(
    !/\u0000DSHMD_(?:CODE|BLOCK|LITERAL)_/.test(actual),
    `${testCase.name}: an internal placeholder leaked into the output\n--- actual ---\n${actual}`,
  );
  console.log(`ok - ${testCase.name}`);
}

for (const readmeName of ["README.md", "README_zh.md"]) {
  const readme = fs.readFileSync(
    new URL(`../${readmeName}`, import.meta.url),
    "utf8",
  );
  const readmeOutput = htmlToMarkdown(readme);
  assert.ok(
    !/\u0000DSHMD_(?:CODE|BLOCK|LITERAL)_/.test(readmeOutput),
    `${readmeName} must not leak internal placeholders when rendered`,
  );
  console.log(`ok - ${readmeName} renders without placeholder leaks`);
}

console.log(`\n${cases.length + 2} cases passed`);
