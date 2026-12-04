# dsh-markdown-render-plus

[中文](README_zh.md) | English

A DSH Web plugin that brings Kramdown-style HTML and Mermaid support to
Markdown file previews.

Plain Markdown keeps DSH's native renderer. Documents that contain raw HTML
switch to a dedicated, lazily loaded HTML renderer with:

- inline and block-level HTML tags;
- Markdown inside block HTML separated by a blank line;
- `markdown="1"`, `markdown="block"`, `markdown="span"`, and `markdown="0"`;
- `<details>` / `<summary>`;
- `<img width height>`, `<span style>`, `<kbd>`, and other safe inline tags;
- sandboxed `<iframe>` embeds;
- `<script>` and other active content removed;
- ` ```mermaid ` diagrams rendered as SVG.

## Feature support

| Feature | This plugin | Notes |
| --- | --- | --- |
| Inline HTML tags | Yes | Attributes and inline `style` are preserved after sanitization |
| Block-level HTML tags | Yes | `div`, `section`, `details`, `table`, `figure`, and similar containers |
| Markdown inside block HTML with blank lines | Yes | Kramdown/GitHub behaviour |
| `markdown="1"` attribute | Yes | Also `block`, `span`, and `0` |
| `<details>` / `<summary>` | Yes | Markdown inside the details body is parsed when separated by a blank line or marked |
| `<img>` width / height | Yes | Preserved by the sanitizer |
| `<span style="color: …">` | Yes | Inline CSS is allowed except URL loading and layout-overlay properties |
| `<iframe>` | Yes, sandboxed | HTTP(S) only; no `allow-same-origin` |
| `<script>` | No | Removed by DOMPurify, together with event handlers |
| Relative Markdown file links | Yes | Resolved against the current document and opened in the right Sidebar |
| Mermaid diagrams | Yes | Lazy-loaded Mermaid 10.9.1 |

This is intentionally close to the Jekyll/Kramdown column in common
Markdown/HTML compatibility tables. It is not a byte-for-byte Kramdown clone;
see [Limitations](#limitations).

## Install

Requirements: DSH Web profile, tested with `0.2.2-rc.1`.

### From the DSH plugin UI

Open **Settings → Plugins → Add plugin** and enter either:

```text
dsh-markdown-render-plus
```

for the npm package, or the absolute directory of this checkout for a local
install.

### From the CLI

```powershell
# npm package (after publishing)
dsh plugin --profile web add dsh-markdown-render-plus

# local checkout
dsh plugin --profile web add <absolute package directory>
```

`dsh plugin` forwards to pnpm; Git URLs and local paths work the same way as in
the plugin UI.

### npm publication status

The package is prepared for npm as `dsh-markdown-render-plus` and
`npm publish --dry-run` passes, but it has not been published to the public
registry yet. The npm name returns 404 until a maintainer runs:

```powershell
npm login
npm publish
```

Use the local-directory form until then.

### Verify

```powershell
dsh plugin --profile web list
```

Then open **Settings → Plugins** and confirm **Markdown rendering plus** is
enabled. Open `demo.md` to exercise HTML, `details`, `markdown="1"`, images,
and Mermaid.

## Usage

### Inline HTML

```markdown
A <span style="color: red;">red word</span> and <kbd>Ctrl</kbd> + <kbd>C</kbd>.
```

### Details with Markdown inside

```markdown
<details>
<summary>Show more</summary>

**Markdown works here** when a blank line separates the content.

</details>
```

### Markdown inside block HTML

CommonMark's blank-line rule and Kramdown's explicit attribute are both
supported:

```markdown
<div>

**Markdown inside a block**

</div>

<div markdown="1">
**Markdown without a blank line**
</div>
```

`markdown="span"` parses inline Markdown only, `markdown="0"` keeps the block
raw, and a block without a blank line or attribute keeps its Markdown literal.

### Images and iframes

```markdown
<img src="diagram.png" alt="Diagram" width="480" height="320">

<iframe src="https://example.com/embed" width="640" height="360"></iframe>
```

Local images resolve through the authenticated DSH file route. Iframes are
limited to HTTP(S) sources and are sandboxed with
`sandbox="allow-scripts allow-presentation"` and
`referrerpolicy="no-referrer"`.

### Relative file links

Links such as `[English](README.md)` or `[report](reports/v1.md)` resolve
against the current document and open the target in the right Sidebar. Anchor
links stay in the page, and HTTP(S), mailto, and other absolute URLs keep their
normal browser behaviour.

### Mermaid

````markdown
```mermaid
graph TD
  A --> B
```
````

## How it works

- `containsRawHtml()` checks the document outside fenced code, inline code, and
  autolinks. Plain Markdown keeps DSH's native renderer, including its code
  highlighting, math, and footnote handling.
- HTML documents load `client.html-renderer.js` on first use. It bundles
  markdown-it, markdown-it-footnote, and DOMPurify, and renders sanitized HTML.
- Block HTML is preprocessed for Kramdown's blank-line and `markdown="…"`
  rules before markdown-it parses the document.
- Mermaid is a separate `client.mermaid.js` chunk. It is requested only when a
  document contains a Mermaid fence.
- The built-in Markdown body is shadowed by registering the document slot at
  priority `-1`; the Sidebar keeps its renderer selection and toolbar.

The HTML renderer is intentionally isolated: a plain Markdown document never
downloads markdown-it, DOMPurify, or Mermaid.

## Security

The HTML path never trusts authored markup directly:

- `script`, `style`, `form`, `input`, `object`, `embed`, `link`, `meta`, and
  similar active elements are removed.
- Event-handler attributes are stripped by DOMPurify.
- `javascript:`, `vbscript:`, `data:`, and `file:` URLs are rejected for links
  and media.
- Inline CSS is allowed, but `url()`, `@import`, `expression()`, and
  layout-overlay rules such as `position: fixed` are rejected.
- Iframes are HTTP(S)-only, sandboxed, and never granted `allow-same-origin`.

Previewing untrusted Markdown can still load remote images and iframes over the
network. Use the plugin on documents from sources you trust, and report
sanitizer bypasses as described in [SECURITY.md](SECURITY.md).

## Limitations

- HTML documents use markdown-it rather than DSH's native renderer, so DSH code
  block highlighting, copy controls, math, and some native integrations are not
  available in that mode. Plain Markdown documents are unaffected.
- Kramdown parity is behavioural, not byte-for-byte. Nested same-name tags
  inside fenced code can confuse the block preprocessor.
- `markdown="1"` is handled for common block containers (`div`, `details`,
  `section`, `td`, `li`, and similar); unusual custom elements are not.
- Iframes require absolute HTTP(S) URLs; relative iframe sources are rejected.
- Leading YAML frontmatter is shown verbatim in a framed block, not as the
  built-in field list.
- Mermaid diagrams are static SVG; Mermaid's interactive features and external
  icon packs are not enabled.
- DSH upgrades may change the built-in Markdown body id; update
  `MARKDOWN_BODY_ID` in `src/client-tail.js` if the plugin stops taking effect.

## Development

```powershell
npm install
npm run build
npm test
```

`npm run build` writes the committed browser artifacts:

- `client.js` — the plugin bundle (native Markdown path);
- `client.html-renderer.js` — the lazy markdown-it + DOMPurify renderer;
- `client.mermaid.js` — the lazy Mermaid bundle.

Tests use Node's test runner and jsdom:

```powershell
npm test
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the architecture, test layout, and
review checklist.

## Project files

| File | Purpose |
| --- | --- |
| `src/html-detect.mjs` | Chooses the native or HTML renderer |
| `src/html-to-markdown.mjs` | Safe HTML → Markdown converter for simple tags |
| `src/html-blocks.mjs` | Kramdown blank-line and `markdown="…"` preprocessor |
| `src/html-renderer-entry.js` | markdown-it + DOMPurify renderer |
| `src/mermaid-fences.mjs` | Splits native Markdown at Mermaid fences |
| `src/markdown-links.mjs` | Resolves relative file links and routes clicks |
| `src/client-tail.js` | Document body, Mermaid host rendering, slots, locales |
| `tools/build-client.mjs` | Builds all three browser artifacts |
| `vendor/mermaid.min.js` | Vendored Mermaid 10.9.1 bundle |
| `test/` | Converter, detection, block, renderer, Mermaid, and client tests |

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development, testing, and
review guidelines, and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for community
expectations.

## License

MIT. Third-party notices and full license texts are in
[THIRD_PARTY.md](THIRD_PARTY.md) and `LICENSES/`.
