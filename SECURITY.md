# Security policy

## Supported versions

| Version | Supported |
| --- | --- |
| 1.3.x | Yes |
| 1.2.x and earlier | No |

## Reporting a vulnerability

Please do not open a public issue for a sanitizer bypass or an HTML injection.
Use the repository's private security advisory feature when the project is
published, or contact the maintainers privately through the repository's
preferred contact channel.

Include:

- the affected version and DSH version;
- the Markdown/HTML input that triggers the issue;
- the observed output and why it is unsafe;
- whether untrusted Markdown or only a trusted local document is required.

Reports are acknowledged as soon as possible and handled before public
disclosure.

## Security model

`dsh-markdown-render-plus` previews Markdown that may come from arbitrary
documents. The HTML path is treated as untrusted input:

- markdown-it parses Markdown with `html: true`;
- the result passes through DOMPurify;
- `script`, `style`, `form`, `input`, `object`, `embed`, and similar active
  elements are forbidden;
- event-handler attributes are stripped;
- links and media reject `javascript:`, `vbscript:`, `data:`, and `file:`;
- inline CSS rejects `url()`, `@import`, `expression()`, and layout-overlay
  properties;
- iframes are HTTP(S)-only, sandboxed with
  `allow-scripts allow-presentation`, and never receive `allow-same-origin`.

Deliberate behaviours that are not vulnerabilities:

- Remote images and iframes can make network requests. This is part of the
  Markdown/HTML rendering model; preview untrusted documents only when that is
  acceptable.
- Iframes can run scripts inside their opaque sandbox origin; they cannot access
  the DSH page origin.
- Mermaid runs with `securityLevel: "strict"`; diagram labels are sanitized by
  Mermaid.

## Dependency security

The renderer chunk bundles markdown-it, markdown-it-footnote, and DOMPurify.
The Mermaid bundle is vendored. Dependency updates should be reviewed and the
generated bundles rebuilt with `npm run build`.
