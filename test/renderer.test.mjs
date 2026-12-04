import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost/",
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.Element = dom.window.Element;
globalThis.Node = dom.window.Node;
globalThis.HTMLElement = dom.window.HTMLElement;

const { createHtmlRenderer } = await import("../src/html-renderer-entry.js");

const renderer = createHtmlRenderer({
  resolveImage: (source) =>
    source === "image.png" ? "/api/file?path=image.png" : source,
});

const source = [
  "# Title",
  "",
  'A <span style="color: red;">red</span> word.',
  "",
  "<details>",
  "<summary>More</summary>",
  "",
  "**bold** and [link](https://example.com)",
  "",
  "</details>",
  "",
  '<img src="image.png" alt="x" width="120" height="60">',
  "",
  '<iframe src="https://example.com/embed"></iframe>',
  "",
  "<script>alert(1)</script>",
  "",
  '<div markdown="1">',
  "**forced**",
  "</div>",
  "",
  "<div>",
  "**raw**",
  "</div>",
  "",
  '<table><tr><td rowspan="2">A</td><td>B</td></tr></table>',
  "",
  '<span style="background-image: url(javascript:alert(1))">unsafe style</span>',
  '<span style="position: fixed; color: red;">overlay</span>',
  "",
  '<a href="javascript:alert(1)">unsafe link</a>',
  "",
  "```mermaid",
  "graph TD",
  "  A --> B",
  "```",
].join("\n");

const html = renderer.render(source);

assert.ok(html.includes('<span style="color: red;">red</span>'), "inline style");
assert.ok(html.includes("<details>"), "details");
assert.ok(html.includes("<summary>More</summary>"), "summary");
assert.ok(html.includes("<strong>bold</strong>"), "Markdown inside details");
assert.ok(html.includes('target="_blank"'), "external link target");
assert.ok(html.includes('src="/api/file?path=image.png"'), "local image resolution");
assert.ok(html.includes('width="120"'), "image width");
assert.ok(html.includes('height="60"'), "image height");
assert.ok(html.includes("<iframe"), "iframe allowed");
assert.ok(
  html.includes('sandbox="allow-scripts allow-presentation"'),
  "iframe sandbox",
);
assert.ok(!html.includes("<script"), "script removed");
assert.ok(html.includes("<strong>forced</strong>"), "markdown attribute");
assert.ok(html.includes("**raw**"), "raw block keeps Markdown literal");
assert.ok(html.includes('rowspan="2"'), "rowspan preserved");
assert.ok(!html.includes("url(javascript:"), "unsafe CSS URL removed");
assert.ok(!html.includes("position: fixed"), "overlay CSS position removed");
assert.ok(!html.includes('href="javascript:'), "unsafe link removed");
assert.ok(html.includes("data-mermaid-code="), "Mermaid placeholder");

console.log("ok - HTML renderer handles Kramdown-style blocks");
console.log("ok - HTML renderer sanitizes scripts, CSS URLs, and links");
console.log("ok - HTML renderer preserves details, images, iframes, and rows");
console.log("ok - HTML renderer emits Mermaid hosts");
