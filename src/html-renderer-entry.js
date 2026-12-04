import MarkdownIt from "markdown-it";
import footnote from "markdown-it-footnote";
import DOMPurify from "dompurify";
import { renderMarkdownInHtml } from "./html-blocks.mjs";

const SAFE_TAGS = [
  "a",
  "abbr",
  "article",
  "aside",
  "audio",
  "b",
  "bdi",
  "bdo",
  "big",
  "blockquote",
  "br",
  "caption",
  "cite",
  "code",
  "col",
  "colgroup",
  "dd",
  "del",
  "details",
  "dfn",
  "div",
  "dl",
  "dt",
  "em",
  "figcaption",
  "figure",
  "footer",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "hr",
  "i",
  "iframe",
  "img",
  "ins",
  "kbd",
  "li",
  "main",
  "mark",
  "nav",
  "ol",
  "p",
  "picture",
  "pre",
  "q",
  "rp",
  "rt",
  "ruby",
  "s",
  "samp",
  "section",
  "small",
  "source",
  "span",
  "strong",
  "sub",
  "summary",
  "sup",
  "table",
  "tbody",
  "td",
  "tfoot",
  "th",
  "thead",
  "time",
  "tr",
  "u",
  "ul",
  "var",
  "video",
  "wbr",
];

const SAFE_ATTR = [
  "align",
  "allow",
  "allowfullscreen",
  "alt",
  "class",
  "colspan",
  "controls",
  "data-mermaid-code",
  "frameborder",
  "height",
  "id",
  "loading",
  "open",
  "poster",
  "referrerpolicy",
  "rel",
  "reversed",
  "rowspan",
  "sandbox",
  "src",
  "srcset",
  "start",
  "style",
  "target",
  "title",
  "type",
  "value",
  "width",
];

const PURIFY_CONFIG = {
  ADD_TAGS: SAFE_TAGS,
  ADD_ATTR: SAFE_ATTR,
  ALLOW_DATA_ATTR: true,
  FORBID_TAGS: [
    "base",
    "button",
    "embed",
    "form",
    "input",
    "link",
    "meta",
    "object",
    "option",
    "script",
    "select",
    "style",
    "template",
    "textarea",
  ],
  FORBID_ATTR: [
    "action",
    "formaction",
    "onclick",
    "onerror",
    "onload",
    "onmouseover",
    "srcdoc",
  ],
};

let hooksInstalled = false;
let activeOptions = {};

/**
 * Create one HTML-aware Markdown renderer.
 *
 * @param {{ resolveImage?: (src: string) => string | undefined }} [options] - host hooks.
 * @returns {{ render: (source: string) => string }} renderer
 */
export function createHtmlRenderer(options = {}) {
  installPurifyHooks();
  const md = createMarkdownIt();
  const resolveImage =
    typeof options.resolveImage === "function"
      ? options.resolveImage
      : (value) => value;

  /**
   * Render Markdown with raw HTML to sanitized HTML.
   *
   * @param {string} source - Markdown source.
   * @returns {string} sanitized HTML
   */
  function render(source) {
    const withMarkdownInHtml = renderMarkdownInHtml(
      source,
      (markdown) => md.render(markdown),
      (markdown) => md.renderInline(markdown),
    );
    const raw = md.render(withMarkdownInHtml);
    activeOptions = { resolveImage };
    try {
      return DOMPurify.sanitize(raw, PURIFY_CONFIG);
    } finally {
      activeOptions = {};
    }
  }

  return { render };
}

/**
 * Build the Markdown-It instance with DSH-friendly renderer rules.
 *
 * @returns {MarkdownIt} configured parser
 */
function createMarkdownIt() {
  const md = new MarkdownIt({
    html: true,
    linkify: true,
    breaks: false,
    typographer: false,
  });
  md.use(footnote);

  const defaultFence = md.renderer.rules.fence;
  md.renderer.rules.fence = (tokens, index, options, env, self) => {
    const token = tokens[index];
    if (/^mermaid\b/i.test(token.info.trim())) {
      return `<div class="dsh-mermaid-host" data-mermaid-code="${escapeAttribute(
        encodeURIComponent(token.content),
      )}"></div>`;
    }
    return defaultFence(tokens, index, options, env, self);
  };

  const defaultImage = md.renderer.rules.image;
  md.renderer.rules.image = (tokens, index, options, env, self) => {
    const token = tokens[index];
    const source = token.attrGet("src");
    if (source !== null && source !== undefined) {
      const resolved = activeResolveImage(source) ?? source;
      token.attrSet("src", resolved);
    }
    token.attrSet("loading", "lazy");
    return defaultImage(tokens, index, options, env, self);
  };

  const defaultLinkOpen =
    md.renderer.rules.link_open ??
    ((tokens, index, options, env, self) =>
      self.renderToken(tokens, index, options));
  md.renderer.rules.link_open = (tokens, index, options, env, self) => {
    const token = tokens[index];
    const href = token.attrGet("href");
    if (href !== null && /^https?:/i.test(href)) {
      token.attrSet("target", "_blank");
      token.attrSet("rel", "noopener noreferrer");
    }
    return defaultLinkOpen(tokens, index, options, env, self);
  };

  return md;
}

/**
 * Resolve an image through the active renderer options.
 *
 * @param {string} source - authored image URL.
 * @returns {string | undefined} resolved URL
 */
function activeResolveImage(source) {
  const resolve = activeOptions.resolveImage;
  return typeof resolve === "function" ? resolve(source) : undefined;
}

/**
 * Install sanitizer hooks once for this bundled DOMPurify instance.
 */
function installPurifyHooks() {
  if (hooksInstalled) return;
  hooksInstalled = true;

  DOMPurify.addHook("uponSanitizeAttribute", (_node, data) => {
    if (data.attrName.toLowerCase() !== "style") return;
    if (
      /(?:expression\s*\(|url\s*\(|@import|behavior\s*:|-moz-binding|position\s*:\s*(?:fixed|sticky|absolute)|z-index\s*:)/i.test(
        String(data.attrValue ?? ""),
      )
    ) {
      data.keepAttr = false;
    }
  });

  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    if (!(node instanceof Element)) return;
    const tag = node.tagName.toLowerCase();

    if (tag === "a") {
      const href = node.getAttribute("href");
      if (href !== null) {
        if (!isSafeHref(href)) node.removeAttribute("href");
        else if (/^https?:/i.test(href)) {
          node.setAttribute("target", "_blank");
          node.setAttribute("rel", "noopener noreferrer");
        }
      }
      return;
    }

    if (tag === "img") {
      const src = node.getAttribute("src");
      if (src === null || src === "") {
        node.removeAttribute("src");
        return;
      }
      const resolved = activeResolveImage(src) ?? src;
      if (!isSafeMedia(resolved)) node.removeAttribute("src");
      else node.setAttribute("src", resolved);
      return;
    }

    if (tag === "iframe") {
      const src = node.getAttribute("src");
      if (src === null || !/^https?:/i.test(src)) {
        node.remove();
        return;
      }
      node.setAttribute("sandbox", "allow-scripts allow-presentation");
      node.setAttribute("referrerpolicy", "no-referrer");
      node.setAttribute("loading", "lazy");
    }
  });
}

/**
 * Whether a link target is safe for the preview.
 *
 * @param {string} value - authored href.
 * @returns {boolean} true when safe
 */
function isSafeHref(value) {
  const trimmed = value.trim();
  if (trimmed === "") return false;
  return !/^(?:javascript|vbscript|data|file):/i.test(trimmed);
}

/**
 * Whether an image/iframe target is safe for the preview.
 *
 * @param {string} value - authored URL.
 * @returns {boolean} true when safe
 */
function isSafeMedia(value) {
  const trimmed = value.trim();
  if (trimmed === "") return false;
  if (/^(?:javascript|vbscript|file):/i.test(trimmed)) return false;
  if (/^data:/i.test(trimmed)) return false;
  return true;
}

/**
 * Escape one HTML attribute value.
 *
 * @param {string} value - raw value.
 * @returns {string} escaped value
 */
function escapeAttribute(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
