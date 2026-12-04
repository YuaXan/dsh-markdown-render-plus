import assert from "node:assert/strict";
import { splitMermaidFences } from "../src/mermaid-fences.mjs";

const cases = [
  {
    name: "plain markdown is one segment",
    input: "# Title\n\nText.",
    expected: [{ type: "markdown", text: "# Title\n\nText." }],
  },
  {
    name: "one diagram between paragraphs",
    input: "Before.\n\n```mermaid\ngraph TD\n  A --> B\n```\n\nAfter.",
    expected: [
      { type: "markdown", text: "Before.\n" },
      { type: "mermaid", code: "graph TD\n  A --> B" },
      { type: "markdown", text: "\n\nAfter." },
    ],
  },
  {
    name: "tilde fence and info string",
    input: "~~~mermaid title\ngraph TD\n~~~",
    expected: [{ type: "mermaid", code: "graph TD" }],
  },
  {
    name: "non-mermaid fence keeps its mermaid sample",
    input: "```html\n<table></table>\n```\n\n```mermaid\ngraph TD\n```",
    expected: [
      { type: "markdown", text: "```html\n<table></table>\n```\n" },
      { type: "mermaid", code: "graph TD" },
    ],
  },
  {
    name: "unclosed mermaid fence stays markdown",
    input: "Before\n\n```mermaid\ngraph TD",
    expected: [{ type: "markdown", text: "Before\n\n```mermaid\ngraph TD" }],
  },
  {
    name: "two diagrams",
    input: "A\n\n```mermaid\ngraph TD\n```\n\nB\n\n```mermaid\nsequenceDiagram\n```",
    expected: [
      { type: "markdown", text: "A\n" },
      { type: "mermaid", code: "graph TD" },
      { type: "markdown", text: "\n\nB\n" },
      { type: "mermaid", code: "sequenceDiagram" },
    ],
  },
];

for (const testCase of cases) {
  assert.deepEqual(splitMermaidFences(testCase.input), testCase.expected, testCase.name);
  console.log(`ok - ${testCase.name}`);
}

console.log(`\n${cases.length} cases passed`);
