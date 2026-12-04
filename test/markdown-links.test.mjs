import assert from "node:assert/strict";
import {
  absoluteFileAddress,
  openFileLink,
  resolveRelativeAddress,
} from "../src/markdown-links.mjs";

const current =
  "dsh-resource://file/session/s1/dsh-markdown-render-plus/README_zh.md";

const cases = [
  ["README.md", "dsh-resource://file/session/s1/dsh-markdown-render-plus/README.md"],
  ["../foo/bar.md", "dsh-resource://file/session/s1/foo/bar.md"],
  ["/root.md", "dsh-resource://file/session/s1/root.md"],
  ["docs/a%20b.md", "dsh-resource://file/session/s1/dsh-markdown-render-plus/docs/a%20b.md"],
  ["README.md#section", "dsh-resource://file/session/s1/dsh-markdown-render-plus/README.md"],
  ["#section", undefined],
  ["https://example.com", undefined],
  ["mailto:user@example.com", undefined],
  ["dsh-resource://file/session/s1/a.md", undefined],
];

for (const [href, expected] of cases) {
  assert.equal(resolveRelativeAddress(current, href), expected, href);
  console.log(`ok - ${href}`);
}

const opened = [];
const sidebarRight = {
  openResource(address, options) {
    opened.push({ address, options });
  },
};
assert.equal(openFileLink("README.md", undefined, current, sidebarRight), true);
assert.equal(
  opened[0].address,
  "dsh-resource://file/session/s1/dsh-markdown-render-plus/README.md",
);
assert.equal(
  openFileLink("README.md", { line: 12 }, current, sidebarRight),
  true,
);
assert.deepEqual(opened[1].options, { params: { line: 12 } });
assert.equal(
  absoluteFileAddress("C:\\Projects\\x.md"),
  "dsh-resource://file/absolute/C:/Projects/x.md",
);
assert.equal(openFileLink("https://example.com", undefined, current, sidebarRight), false);
console.log("ok - openFileLink routes relative and line links");
console.log("ok - absoluteFileAddress builds drive-letter addresses");

console.log(`\n${cases.length + 2} cases passed`);
