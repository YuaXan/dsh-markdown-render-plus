# Contributing

Thanks for improving `dsh-markdown-render-plus`. This plugin extends DSH's
Markdown document preview with Kramdown-style HTML and Mermaid rendering, and it
touches both browser bundles and a security-sensitive sanitizer, so changes
should stay small, tested, and reviewable.

## Development setup

Requirements:

- Node.js 20 or newer;
- npm;
- a DSH Web profile for manual integration testing.

```powershell
npm install
npm run build
npm test
```

`npm run build` regenerates the committed browser artifacts:

- `client.js` — native Markdown path and slot registration;
- `client.html-renderer.js` — lazy markdown-it + DOMPurify renderer;
- `client.mermaid.js` — lazy Mermaid bundle.

Do not edit generated files by hand. Edit `src/` or `tools/` and rebuild.

## Architecture

The plugin has two rendering paths:

1. **Native path.** Plain Markdown is rendered by DSH's own `MarkdownText`
   component. The plugin still provides the Mermaid split renderer and the
   simple HTML-to-Markdown converter for tags that occur without becoming a
   full HTML document.
2. **HTML path.** When `containsRawHtml()` detects a tag outside code, the body
   lazily loads `client.html-renderer.js`. That renderer uses markdown-it with
   `html: true`, applies the Kramdown preprocessor in `src/html-blocks.mjs`,
   and sanitizes the result with DOMPurify.

Important boundaries:

- `src/html-detect.mjs` decides the path and must ignore fenced code, inline
  code, and autolinks.
- `src/html-blocks.mjs` only handles recognized block tags and must not render
  Markdown inside a block that has no blank line and no `markdown` attribute.
- `src/html-renderer-entry.js` owns all sanitizer configuration and custom
  markdown-it rules.
- `src/client-tail.js` owns the slot registration, lazy chunk loading, Mermaid
  host rendering, styles, and locale resources.
- `src/markdown-links.mjs` resolves relative file links against the current
  document address and opens them through `ctx.sidebarRight`.

## Tests

`npm test` runs:

- converter regression tests;
- raw-HTML detection tests;
- Markdown-in-HTML block tests;
- Mermaid fence splitting tests;
- client body/registration tests with a fake React runtime;
- renderer and sanitizer tests with jsdom.

Add a focused regression test for every bug fix. A renderer or sanitizer change
needs a test that asserts both the allowed output and the removed/blocked
output.

## Security rules

- Never enable `script`, `style`, `form`, `object`, `embed`, or event-handler
  attributes.
- Keep `iframe` sandboxed and never add `allow-same-origin`.
- Validate `href`, `src`, CSS `url()`, and `@import` before allowing them.
- Do not bypass DOMPurify for "simple" HTML; all HTML output must pass through
  the sanitizer.
- Treat remote images and iframes as network requests: they are allowed by
  design, but must be documented.

Report vulnerabilities according to `SECURITY.md`, not in a public issue.

## Publishing

Releases are published by `.github/workflows/publish.yml`; see
`PUBLISHING.md` for trusted publishing setup, versioning, and troubleshooting.

## Pull request checklist

- [ ] `npm test` passes.
- [ ] `npm run build` was run and generated files are committed.
- [ ] New HTML tags/attributes are added to the sanitizer allowlist only with a
      security rationale.
- [ ] README/README_zh and CHANGELOG are updated for user-visible changes.
- [ ] No screenshots, personal paths, credentials, or workspace data are added
      to the repository.
- [ ] The change keeps plain Markdown on the native renderer unless there is a
      strong reason to switch.

## Commit style

Use short imperative subjects, for example:

```text
Add sandboxed iframe support
Fix inline-code placeholder leakage
Document Kramdown blank-line behaviour
```

Group unrelated changes into separate pull requests. Keep generated bundle
changes in the same commit as their source change.

## License

By contributing, you agree that your contributions are licensed under the MIT
license in `LICENSE`.
