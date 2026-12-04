# Third-party notices

This package bundles or builds on the following projects. Full license texts
are in `LICENSES/`.

## Runtime bundles

| Project | Version | License | Use |
| --- | --- | --- | --- |
| [markdown-it](https://github.com/markdown-it/markdown-it) | 14.x | MIT | Markdown parser in `client.html-renderer.js` |
| [markdown-it-footnote](https://github.com/markdown-it/markdown-it-footnote) | 4.x | MIT | Footnote support in `client.html-renderer.js` |
| [DOMPurify](https://github.com/cure53/DOMPurify) | 3.x | MPL-2.0 OR Apache-2.0 | HTML sanitizer in `client.html-renderer.js` |
| [Mermaid](https://github.com/mermaid-js/mermaid) | 10.9.1 | MIT | Diagram renderer in `client.mermaid.js` |

## Development tools

| Project | Version | License | Use |
| --- | --- | --- | --- |
| [esbuild](https://github.com/evanw/esbuild) | 0.25.x | MIT | Builds the browser chunks |
| [jsdom](https://github.com/jsdom/jsdom) | 25.x | MIT | Renderer tests |

## Notes

- DOMPurify's license header is retained in the generated renderer bundle.
- Mermaid's license text is vendored at `vendor/mermaid.LICENSE` and copied to
  `LICENSES/mermaid.txt`.
- The Mermaid bundle itself is committed as `client.mermaid.js`; the original
  `vendor/mermaid.min.js` is kept for reproducible builds.
