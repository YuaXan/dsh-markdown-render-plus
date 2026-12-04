// ---------------------------------------------------------------------------
// DSH client half: replace the built-in Markdown body with one that adds
// Kramdown-style HTML rendering and Mermaid diagrams.
// ---------------------------------------------------------------------------

const NS = "dsh-markdown-render-plus";
const PLUGIN_ID = "dsh-markdown-render-plus";
const MARKDOWN_BODY_ID =
  "@deepseek-ai/dsh-client-ui-sidebar-documentpreview/markdown";
const FRONTMATTER =
  /^\uFEFF?---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)??(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/u;

const MERMAID_CSS = `
.dsh-mermaid-render-plus { margin: 14px 0; overflow-x: auto; text-align: center; }
.dsh-mermaid-render-plus svg { max-width: 100%; height: auto; }
.dsh-mermaid-host { margin: 14px 0; overflow-x: auto; text-align: center; }
.dsh-mermaid-host svg { max-width: 100%; height: auto; }
.dsh-mermaid-render-plus.is-loading,
.dsh-mermaid-render-plus.is-error {
  border: .5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-markdown-code-block);
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  padding: 10px 12px;
  text-align: left;
}
.dsh-mermaid-render-plus-note { margin-bottom: 8px; color: var(--dsw-alias-state-error-primary); }
.dsh-mermaid-render-plus-source {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font: var(--dsw-font-markdown-code-block-small);
  color: var(--dsw-alias-label-primary);
}
`;

const HTML_CSS = `
.dsh-html-markdown {
  min-width: 0;
  color: var(--dsw-alias-label-primary);
  font-family: var(--dsw-font, inherit);
  font-size: 14px;
  line-height: 1.65;
  overflow-wrap: break-word;
}
.dsh-html-markdown > :first-child { margin-top: 0; }
.dsh-html-markdown > :last-child { margin-bottom: 0; }
.dsh-html-markdown h1,
.dsh-html-markdown h2,
.dsh-html-markdown h3,
.dsh-html-markdown h4,
.dsh-html-markdown h5,
.dsh-html-markdown h6 {
  color: var(--dsw-alias-label-primary);
  font-weight: 600;
  line-height: 1.3;
  margin: 1.4em 0 .6em;
}
.dsh-html-markdown h1 { font-size: 1.65em; }
.dsh-html-markdown h2 { font-size: 1.35em; }
.dsh-html-markdown h3 { font-size: 1.15em; }
.dsh-html-markdown h4 { font-size: 1em; }
.dsh-html-markdown h5,
.dsh-html-markdown h6 { font-size: .95em; }
.dsh-html-markdown p { margin: .65em 0; }
.dsh-html-markdown a {
  color: var(--dsw-alias-link);
  text-decoration: none;
}
.dsh-html-markdown a:hover { text-decoration: underline; }
.dsh-html-markdown ul,
.dsh-html-markdown ol { margin: .65em 0; padding-left: 1.6em; }
.dsh-html-markdown li { margin: .25em 0; }
.dsh-html-markdown li > ul,
.dsh-html-markdown li > ol { margin: .25em 0; }
.dsh-html-markdown blockquote {
  border-left: 3px solid var(--dsw-alias-border-l2);
  color: var(--dsw-alias-label-secondary);
  margin: .8em 0;
  padding: .1em 0 .1em 1em;
}
.dsh-html-markdown code {
  background: var(--dsw-alias-markdown-inline-code);
  border-radius: var(--dsw-radius-xs);
  color: var(--dsw-alias-label-primary);
  font-family: var(--ds-font-family-code);
  font-size: .9em;
  padding: .12em .35em;
}
.dsh-html-markdown pre {
  background: var(--dsw-alias-markdown-code-block);
  border-radius: var(--dsw-radius-md);
  color: var(--dsw-alias-label-primary);
  font-family: var(--ds-font-family-code);
  font-size: 12.5px;
  line-height: 1.55;
  margin: .8em 0;
  overflow-x: auto;
  padding: 12px 14px;
}
.dsh-html-markdown pre code {
  background: transparent;
  border-radius: 0;
  font-size: inherit;
  padding: 0;
  white-space: pre;
}
.dsh-html-markdown table {
  border-collapse: collapse;
  font-size: 13px;
  margin: .8em 0;
  max-width: 100%;
}
.dsh-html-markdown th,
.dsh-html-markdown td {
  border: 1px solid var(--dsw-alias-border-l2);
  padding: 6px 10px;
  text-align: left;
  vertical-align: top;
}
.dsh-html-markdown th {
  background: var(--dsw-alias-bg-layer-1);
  font-weight: 600;
}
.dsh-html-markdown img {
  height: auto;
  max-width: 100%;
  vertical-align: middle;
}
.dsh-html-markdown iframe {
  border: 0;
  max-width: 100%;
}
.dsh-html-markdown hr {
  border: 0;
  border-top: 1px solid var(--dsw-alias-border-l2);
  margin: 1.2em 0;
}
.dsh-html-markdown details {
  border: .5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  margin: .8em 0;
  padding: 8px 12px;
}
.dsh-html-markdown summary {
  cursor: pointer;
  font-weight: 600;
  margin: -8px -12px;
  padding: 8px 12px;
}
.dsh-html-markdown details[open] summary { margin-bottom: 8px; }
.dsh-html-markdown kbd {
  background: var(--dsw-alias-bg-layer-1);
  border: 1px solid var(--dsw-alias-border-l2);
  border-bottom-width: 2px;
  border-radius: var(--dsw-radius-xs);
  font-family: var(--ds-font-family-code);
  font-size: .85em;
  padding: .1em .4em;
}
.dsh-html-markdown mark {
  background: var(--dsw-static-yellow-100, #fff3bf);
  color: inherit;
  padding: 0 .1em;
}
.dsh-html-markdown figure { margin: .8em 0; }
.dsh-html-markdown figcaption {
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  margin-top: .35em;
  text-align: center;
}
.dsh-html-markdown video,
.dsh-html-markdown audio { max-width: 100%; }
.dsh-html-markdown .dsh-mermaid-host { margin: 14px 0; }
.dsh-html-renderer-status {
  border: .5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-markdown-code-block);
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  padding: 10px 12px;
}
`;

const EN = {
  "meta.title": "Markdown rendering plus",
  "meta.description":
    "Kramdown-style HTML and Mermaid rendering inside Markdown file previews.",
  "code.copy": "Copy",
  "code.copied": "Copied",
  "codeBlock.title": "Code",
  "codeBlock.wrap": "Wrap",
  "codeBlock.unwrap": "Unwrap",
  footnotes: "Footnotes",
  "mermaid.loading": "Rendering Mermaid…",
  "mermaid.error": "Mermaid render failed: {message}",
  "html.loading": "Loading HTML renderer…",
  "html.error": "HTML rendering failed: {message}",
};

const ZH = {
  "meta.title": "Markdown 渲染增强",
  "meta.description":
    "在 Markdown 文件预览中提供 Kramdown 风格的 HTML 与 Mermaid 渲染。",
  "code.copy": "复制",
  "code.copied": "已复制",
  "codeBlock.title": "代码",
  "codeBlock.wrap": "自动换行",
  "codeBlock.unwrap": "取消换行",
  footnotes: "脚注",
  "mermaid.loading": "正在渲染 Mermaid…",
  "mermaid.error": "Mermaid 渲染失败：{message}",
  "html.loading": "正在加载 HTML 渲染器…",
  "html.error": "HTML 渲染失败：{message}",
};

let mermaidPromise;
let mermaidQueue = Promise.resolve();
let mermaidTheme;
let mermaidSerial = 0;
let htmlRendererPromise;

/**
 * Split a leading YAML frontmatter block without parsing it.
 *
 * @param {string} text - document source.
 * @returns {{ source: string, body: string } | undefined} the split, or undefined
 */
function splitFrontmatter(text) {
  const match = FRONTMATTER.exec(text);
  if (match === null) return undefined;
  return { source: match[1] ?? "", body: text.slice(match[0].length) };
}

/**
 * Resolve a Markdown image destination beside the previewed file.
 *
 * @param {string} base - document base URI.
 * @param {string | undefined} documentPath - absolute Host path when known.
 * @param {string} destination - authored image URL.
 * @returns {string | undefined} authenticated file URL
 */
function resolveImageUrl(base, documentPath, destination) {
  if (typeof destination !== "string" || destination === "") return undefined;
  const suffix = destination.search(/[?#]/u);
  let path;
  try {
    path = decodeURIComponent(
      suffix === -1 ? destination : destination.slice(0, suffix),
    );
  } catch {
    return undefined;
  }
  if (path === "") return undefined;
  if (!/^[a-z]:[/\\]/iu.test(path) && /^[a-z][a-z\d+.-]*:/iu.test(path)) {
    return undefined;
  }
  if (!isAbsolutePath(path)) {
    if (documentPath === undefined) return undefined;
    path = documentPath.replace(/[/\\][^/\\]*$/, "") + "/" + path;
  }
  return fileMediaUrl(base, path);
}

/**
 * Whether a path is absolute enough for the authenticated file route.
 *
 * @param {string} value - candidate path.
 * @returns {boolean} true for drive-letter, UNC, or root-relative paths
 */
function isAbsolutePath(value) {
  return /^(?:[a-z]:[/\\]|[/\\]{1,2}[^/\\])/iu.test(value);
}

/**
 * Build the authenticated file URL used by the document preview.
 *
 * @param {string} base - document base URI.
 * @param {string} path - native absolute path.
 * @returns {string | undefined} file URL
 */
function fileMediaUrl(base, path) {
  if (!/^https?:/u.test(base) && !base.startsWith("dsh-app://app/")) {
    return undefined;
  }
  if (
    !isAbsolutePath(path) ||
    /^[/\\]{2}/u.test(path) ||
    /[\u0000-\u001f\u007f]/u.test(path)
  ) {
    return undefined;
  }
  return new URL(`api/file?path=${encodeURIComponent(path)}`, base).href;
}

/**
 * Load the lazily served HTML renderer chunk.
 *
 * @returns {Promise<Function>} createHtmlRenderer
 */
function loadHtmlRenderer() {
  if (htmlRendererPromise === undefined) {
    htmlRendererPromise = require
      .async("./client.html-renderer.js")
      .then((module) => {
        if (module === null || typeof module.createHtmlRenderer !== "function") {
          throw new Error("HTML renderer chunk did not export createHtmlRenderer");
        }
        return module.createHtmlRenderer;
      })
      .catch((error) => {
        htmlRendererPromise = undefined;
        throw error;
      });
  }
  return htmlRendererPromise;
}

/**
 * Load the lazily served Mermaid chunk.
 *
 * @returns {Promise<object>} Mermaid API
 */
function loadMermaid() {
  if (mermaidPromise === undefined) {
    const request = require.async("./client.mermaid.js");
    mermaidPromise = request
      .then((module) => {
        if (module === null || module === undefined || module.mermaid === undefined) {
          throw new Error("Mermaid chunk did not export the API");
        }
        return module.mermaid;
      })
      .catch((error) => {
        mermaidPromise = undefined;
        throw error;
      });
  }
  return mermaidPromise;
}

/**
 * Whether the page is using the dark theme.
 *
 * @returns {boolean} true under `body[data-ds-dark-theme]`
 */
function isDarkTheme() {
  return (
    typeof document !== "undefined" &&
    document.body !== null &&
    document.body.hasAttribute("data-ds-dark-theme")
  );
}

/**
 * Initialize Mermaid for the current theme.
 *
 * @param {object} mermaid - Mermaid API.
 */
function prepareMermaid(mermaid) {
  const theme = isDarkTheme() ? "dark" : "default";
  if (theme === mermaidTheme) return;
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    theme,
    fontFamily: "var(--dsw-font, sans-serif)",
  });
  mermaidTheme = theme;
}

/**
 * Render one Mermaid diagram, serialized because Mermaid shares DOM state.
 *
 * @param {object} mermaid - Mermaid API.
 * @param {string} id - unique render id.
 * @param {string} code - Mermaid source.
 * @returns {Promise<{ svg: string }>} render result
 */
function renderMermaid(mermaid, id, code) {
  const task = mermaidQueue.then(() => mermaid.render(id, code));
  mermaidQueue = task.catch(() => {});
  return task;
}

/**
 * Render every Mermaid host in a sanitized HTML block.
 *
 * @param {HTMLElement} container - HTML content container.
 * @param {(key: string, params?: object) => string} t - locale translator.
 */
function renderMermaidHosts(container, t) {
  const hosts = [...container.querySelectorAll("[data-mermaid-code]")];
  for (const host of hosts) {
    if (host.dataset.mermaidState !== undefined) continue;
    host.dataset.mermaidState = "loading";
    host.textContent = t("mermaid.loading");
    const encoded = host.getAttribute("data-mermaid-code") ?? "";
    let code = "";
    try {
      code = decodeURIComponent(encoded);
    } catch {
      host.textContent = t("mermaid.error", { message: "invalid source" });
      host.dataset.mermaidState = "error";
      continue;
    }
    const id = `dsh-mermaid-${Date.now().toString(36)}-${mermaidSerial++}`;
    (async () => {
      try {
        const mermaid = await loadMermaid();
        prepareMermaid(mermaid);
        const rendered = await renderMermaid(mermaid, id, code);
        host.innerHTML = rendered.svg;
        host.dataset.mermaidState = "ready";
      } catch (error) {
        host.textContent = `${t("mermaid.error", {
          message: error instanceof Error ? error.message : String(error),
        })}\n\n${code}`;
        host.dataset.mermaidState = "error";
      }
    })();
  }
}

/**
 * Render a Mermaid fenced block for the native Markdown path.
 *
 * @param {{ code: string, t: (key: string, params?: object) => string }} props - source and locale.
 * @returns {import("react").ReactNode} diagram, loading, or error surface
 */
function MermaidDiagram({ code, t }) {
  const [state, setState] = React.useState({ status: "loading" });
  const idRef = React.useRef();

  if (idRef.current === undefined) {
    idRef.current = `dsh-mermaid-${Date.now().toString(36)}-${mermaidSerial++}`;
  }

  React.useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    (async () => {
      try {
        const mermaid = await loadMermaid();
        prepareMermaid(mermaid);
        const rendered = await renderMermaid(mermaid, idRef.current, code);
        if (!cancelled) setState({ status: "ready", svg: rendered.svg });
      } catch (error) {
        if (!cancelled) {
          setState({
            status: "error",
            message: error instanceof Error ? error.message : String(error),
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [code]);

  if (state.status === "ready") {
    return h("div", {
      className: "dsh-mermaid-render-plus",
      "data-mermaid-diagram": true,
      dangerouslySetInnerHTML: { __html: state.svg },
    });
  }

  if (state.status === "error") {
    return h(
      "div",
      { className: "dsh-mermaid-render-plus is-error", "data-mermaid-error": true },
      h(
        "div",
        { className: "dsh-mermaid-render-plus-note" },
        t("mermaid.error", { message: state.message }),
      ),
      h(
        "pre",
        { className: "dsh-mermaid-render-plus-source" },
        h("code", null, code),
      ),
    );
  }

  return h(
    "div",
    { className: "dsh-mermaid-render-plus is-loading", "data-mermaid-loading": true },
    t("mermaid.loading"),
  );
}

/**
 * Render one HTML-containing Markdown document through the Kramdown-style
 * renderer chunk.
 *
 * @param {{ text: string, absolutePath: string | undefined, t: Function }} props - body inputs.
 * @returns {import("react").ReactNode} sanitized HTML body
 */
function HtmlBody({ text, absolutePath, t }) {
  const [renderer, setRenderer] = React.useState(null);
  const [html, setHtml] = React.useState("");
  const [error, setError] = React.useState("");
  const containerRef = React.useRef(null);

  React.useEffect(() => {
    let cancelled = false;
    setRenderer(null);
    setHtml("");
    setError("");
    loadHtmlRenderer()
      .then((createHtmlRenderer) => {
        if (cancelled) return;
        setRenderer(() =>
          createHtmlRenderer({
            resolveImage: (source) =>
              resolveImageUrl(document.baseURI, absolutePath, source),
          }),
        );
      })
      .catch((cause) => {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : String(cause));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [absolutePath]);

  React.useEffect(() => {
    if (renderer === null) return;
    try {
      setHtml(renderer.render(text));
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }, [renderer, text]);

  React.useEffect(() => {
    if (containerRef.current === null || html === "") return;
    renderMermaidHosts(containerRef.current, t);
  }, [html, t]);

  if (error !== "") {
    return h(
      "div",
      { className: "dsh-html-renderer-status", "data-html-renderer-error": true },
      t("html.error", { message: error }),
    );
  }

  if (html === "") {
    return h(
      "div",
      { className: "dsh-html-renderer-status", "data-html-renderer-loading": true },
      t("html.loading"),
    );
  }

  return h("div", {
    ref: containerRef,
    className: "dsh-html-markdown",
    "data-html-markdown": true,
    dangerouslySetInnerHTML: { __html: html },
  });
}

/**
 * Render the accumulated Markdown text of one file preview.
 *
 * @param {object} props - document owner props plus the bound locale.
 * @returns {import("react").ReactNode} preview body
 */
function MarkdownBody({ content, resourceAddress, useResource, t, sidebarRight }) {
  const absolutePath = useResource(resourceAddress).value?.absolutePath;
  const pathImages = React.useMemo(
    () => ({
      resolve: (value) => resolveImageUrl(document.baseURI, absolutePath, value),
    }),
    [absolutePath],
  );

  const translate = typeof t === "function" ? t : (key) => key;
  const labels = React.useMemo(
    () => ({
      code: {
        copyLabel: translate("code.copy"),
        copiedLabel: translate("code.copied"),
        toolbarLabels: {
          codeLabel: translate("codeBlock.title"),
          wrapLabel: translate("codeBlock.wrap"),
          unwrapLabel: translate("codeBlock.unwrap"),
        },
      },
      footnotes: translate("footnotes"),
    }),
    [translate],
  );

  const text = content.kind === "text" ? content.text : "";
  const split = React.useMemo(() => splitFrontmatter(text), [text]);
  const body = split === undefined ? text : split.body;
  const useHtmlRenderer = React.useMemo(() => containsRawHtml(body), [body]);

  const nativeSegments = React.useMemo(() => {
    if (useHtmlRenderer) return [];
    return splitMermaidFences(htmlToMarkdown(body));
  }, [body, useHtmlRenderer]);

  if (content.kind !== "text") return null;

  const children = [];
  if (split !== undefined) {
    children.push(
      h(
        "pre",
        {
          key: "frontmatter",
          style: {
            border: "0.5px solid var(--dsw-alias-border-l2)",
            borderRadius: "var(--dsw-radius-md)",
            background: "var(--dsw-alias-bg-layer-1)",
            fontSize: "12px",
            color: "var(--dsw-alias-label-primary)",
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
            margin: "0 0 16px",
            padding: "10px 12px",
          },
          "data-document-frontmatter": true,
        },
        split.source,
      ),
    );
  }

  if (useHtmlRenderer) {
    children.push(
      h(HtmlBody, {
        key: "html",
        text: body,
        absolutePath,
        t: translate,
      }),
    );
  } else {
    nativeSegments.forEach((segment, index) => {
      if (segment.type === "mermaid") {
        children.push(
          h(MermaidDiagram, {
            key: `mermaid-${index}`,
            code: segment.code,
            t: translate,
          }),
        );
        return;
      }
      children.push(
        h(MarkdownText, {
          key: `markdown-${index}`,
          text: segment.text,
          streaming: !content.eof,
          labels,
          pathImages,
        }),
      );
    });
  }

  const wrapped =
    MarkdownDelegateProvider === undefined
      ? children
      : h(
          MarkdownDelegateProvider,
          {
            openFile: (path, options) =>
              openFileLink(path, options, resourceAddress, sidebarRight),
          },
          ...children,
        );

  return h(
    "div",
    {
      style: {
        minWidth: 0,
        padding: "10px 12px",
        fontFamily: "var(--dsw-font, inherit)",
        whiteSpace: "normal",
      },
      onClick: (event) =>
        handleContentClick(event, resourceAddress, sidebarRight),
      "data-document-markdown": true,
      "data-html-markdown": true,
      "data-markdown-render-plus": true,
    },
    wrapped,
  );
}

return {
  inject: ["slots", "locale", "sidebarRight"],
  apply(ctx) {
    ctx.effect(() => {
      const disposeEn = ctx.locale.register(NS, "en", EN);
      const disposeZh = ctx.locale.register(NS, "zh", ZH);
      return () => {
        disposeEn();
        disposeZh();
      };
    }, "markdown-render-plus: locale");

    ctx.effect(() => {
      if (typeof document === "undefined") return undefined;
      const tag = document.createElement("style");
      tag.dataset.plugin = PLUGIN_ID;
      tag.dataset.pluginCss = "markdown-render-plus";
      tag.textContent = MERMAID_CSS + HTML_CSS;
      document.head.appendChild(tag);
      return () => tag.remove();
    }, "markdown-render-plus: styles");

    const Body = (props) =>
      h(MarkdownBody, { ...props, sidebarRight: ctx.sidebarRight });

    ctx.effect(
      () =>
        ctx.slots.inject("sidebar.right.tab.document", () =>
          ctx.slots.register(
            {
              name: "sidebar.right.tab.document",
              key: MARKDOWN_BODY_ID,
              priority: -1,
              locale: NS,
            },
            Body,
          ),
        ),
      "markdown-render-plus: body",
    );
  },
};
