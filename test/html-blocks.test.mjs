import assert from "node:assert/strict";
import { renderMarkdownInHtml } from "../src/html-blocks.mjs";

const block = (text) => `[BLOCK:${text}]`;
const inline = (text) => `[INLINE:${text}]`;
const render = (source) => renderMarkdownInHtml(source, block, inline);

const cases = [
  {
    name: "blank lines enable Markdown",
    input: "<div>\n\n**bold**\n\n</div>",
    expected: "<div>[BLOCK:\n\n**bold**\n\n]</div>",
  },
  {
    name: "no blank lines keep raw Markdown",
    input: "<div>\n**bold**\n</div>",
    expected: "<div>\n**bold**\n</div>",
  },
  {
    name: "markdown attribute enables Markdown",
    input: '<div markdown="1">\n**bold**\n</div>',
    expected: "<div>[BLOCK:\n**bold**\n]</div>",
  },
  {
    name: "markdown span mode",
    input: '<div markdown="span">**bold**</div>',
    expected: "<div>[INLINE:**bold**]</div>",
  },
  {
    name: "details with summary and blank line",
    input: "<details>\n<summary>Title</summary>\n\n**bold**\n\n</details>",
    expected: "<details>[BLOCK:\n<summary>Title</summary>\n\n**bold**\n\n]</details>",
  },
  {
    name: "markdown zero keeps raw",
    input: '<div markdown="0">\n\n**bold**\n\n</div>',
    expected: '<div>\n\n**bold**\n\n</div>',
  },
  {
    name: "nested block processed in later pass",
    input:
      '<div markdown="1">\n<div markdown="1">\n**bold**\n</div>\n</div>',
    expected:
      "<div>[BLOCK:\n<div>[BLOCK:\n**bold**\n]</div>\n]</div>",
  },
  {
    name: "fenced code is not treated as block HTML",
    input: "```html\n<div>\n\n**x**\n\n</div>\n```",
    expected: "```html\n<div>\n\n**x**\n\n</div>\n```",
  },
];

for (const testCase of cases) {
  assert.equal(render(testCase.input), testCase.expected, testCase.name);
  console.log(`ok - ${testCase.name}`);
}

console.log(`\n${cases.length} cases passed`);
