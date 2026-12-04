import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const source = fs.readFileSync(path.join(here, "..", "client.js"), "utf8");

let definition;
const styleTags = [];
const context = {
  window: {
    __ModuleLoader__: {
      load(value) {
        definition = value;
      },
    },
  },
  document: {
    baseURI: "http://127.0.0.1:3080/",
    body: { hasAttribute: () => false },
    createElement() {
      return {
        dataset: {},
        textContent: "",
        remove() {},
      };
    },
    head: {
      appendChild(tag) {
        styleTags.push(tag);
      },
    },
  },
  URL,
  encodeURIComponent,
  decodeURIComponent,
  console,
};
vm.createContext(context);
vm.runInContext(source, context, { filename: "client.js" });

assert.ok(definition, "client.js must register a module definition");
assert.equal(definition.id, "dsh-markdown-render-plus");

const registered = [];
const React = {
  createElement(type, props, ...children) {
    return {
      type,
      props: { ...(props ?? {}), children: children.flat(Infinity) },
    };
  },
  useMemo(factory) {
    return factory();
  },
  memo(component) {
    return component;
  },
};
function MarkdownText(props) {
  return { type: "MarkdownText", props };
}

const requireFn = (id) => {
  if (id === "react") return React;
  if (id === "@deepseek-ai/dsh-client-ui-primitives") return { MarkdownText };
  throw new Error(`unexpected require: ${id}`);
};
requireFn.async = async () => {
  throw new Error("lazy chunks must not load during this test");
};

const plugin = definition.factory(requireFn);

assert.equal(
  JSON.stringify(plugin.inject),
  JSON.stringify(["slots", "locale", "sidebarRight"]),
);

const localeRegistrations = [];
const effects = [];
const ctx = {
  locale: {
    bind() {
      return (key) => key;
    },
    register(namespace, locale, dictionary) {
      localeRegistrations.push({ namespace, locale, dictionary });
      return () => {};
    },
  },
  slots: {
    inject(slot, callback) {
      assert.equal(slot, "sidebar.right.tab.document");
      return callback();
    },
    register(options, component) {
      registered.push({ options, component });
      return () => {};
    },
  },
  effect(factory, label) {
    effects.push(label);
    return factory();
  },
  sidebarRight: {
    openResource() {},
  },
};

plugin.apply(ctx);

assert.deepEqual(
  localeRegistrations.map((entry) => `${entry.namespace}:${entry.locale}`),
  ["dsh-markdown-render-plus:en", "dsh-markdown-render-plus:zh"],
);
assert.equal(registered.length, 1);
assert.equal(
  registered[0].options.key,
  "@deepseek-ai/dsh-client-ui-sidebar-documentpreview/markdown",
);
assert.equal(registered[0].options.locale, "dsh-markdown-render-plus");
assert.equal(registered[0].options.priority, -1);
assert.equal(styleTags.length, 1);

const Body = registered[0].component;

function renderBody(text) {
  const element = Body({
    content: { kind: "text", eof: true, text },
    resourceAddress: "dsh-resource://file/session/s1/x.md",
    sessionId: "s1",
    useResource() {
      return { value: { absolutePath: "D:\\Projects\\x.md" } };
    },
    t(key) {
      return key;
    },
  });
  return element.type(element.props);
}

const nativeTree = renderBody(
  "# Title\n\n```mermaid\ngraph TD\n  A --> B\n```\n\nAfter",
);
assert.equal(nativeTree.type, "div");
const nativeMarkdown = nativeTree.props.children.filter(
  (child) => child && child.type === MarkdownText,
);
assert.ok(nativeMarkdown.length >= 1, "native path must render MarkdownText");
const nativeDiagrams = nativeTree.props.children.filter(
  (child) => child && typeof child.props?.code === "string",
);
assert.equal(nativeDiagrams.length, 1);
assert.equal(nativeDiagrams[0].props.code, "graph TD\n  A --> B");

const htmlTree = renderBody(
  '<details>\n<summary>More</summary>\n\n**bold**\n\n</details>',
);
const htmlBody = htmlTree.props.children.find(
  (child) => child && typeof child.type === "function" && child.props?.text,
);
assert.ok(htmlBody, "HTML path must render the HTML body component");
assert.ok(htmlBody.props.text.includes("<details>"));
assert.equal(
  htmlTree.props.children.some((child) => child && child.type === MarkdownText),
  false,
);

const inlineHtmlTree = renderBody(
  'A <span style="color: red;">red</span> word.',
);
const inlineHtmlBody = inlineHtmlTree.props.children.find(
  (child) => child && typeof child.type === "function" && child.props?.text,
);
assert.ok(inlineHtmlBody, "inline HTML must select the HTML body");

const frontmatterTree = renderBody("---\ntitle: x\n---\n\n# 标题");
const pre = frontmatterTree.props.children.find(
  (child) => child && child.type === "pre",
);
assert.ok(pre, "frontmatter must render as a pre block");
assert.equal(pre.props.children[0], "title: x");

console.log("ok - client module registers the Markdown body");
console.log("ok - plain Markdown keeps the native renderer");
console.log("ok - HTML documents select the HTML body");
console.log("ok - frontmatter stays outside the converted body");
