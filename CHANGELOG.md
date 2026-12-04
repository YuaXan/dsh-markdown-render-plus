# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/).

## [1.3.0] - 2026-12-04

### Added

- Kramdown-style HTML rendering for documents that contain raw HTML:
  inline tags, block tags, `<details>` / `<summary>`, `<img>` dimensions,
  inline `style`, sandboxed `<iframe>`, and raw HTML tables with
  `rowspan` / `colspan`.
- Markdown inside block HTML through blank-line separation and
  `markdown="1"`, `markdown="block"`, `markdown="span"`, and `markdown="0"`.
- A lazily loaded `client.html-renderer.js` bundle based on markdown-it,
  markdown-it-footnote, and DOMPurify.
- Relative Markdown file links (for example `[English](README.md)`) resolve
  against the current document and open in the right Sidebar, in both the
  native and HTML rendering paths.
- Automated renderer tests backed by jsdom, plus relative-link resolution
  tests.
- Security documentation, contribution guide, CI workflow, and MIT license.
- GitHub Actions `Publish npm` workflow with trusted publishing (OIDC) and an
  `NPM_TOKEN` first-publish fallback, plus `PUBLISHING.md`. It runs on version
  tag pushes or published GitHub Releases, uses per-tag concurrency, and skips
  a version already present on npm.

### Changed

- Plain Markdown documents continue to use DSH's native renderer; HTML
  documents select the Kramdown-style renderer only when raw HTML is detected.
- Mermaid fences in HTML documents render through the new renderer's
  placeholder hosts; the native path keeps the existing split renderer.
- README and README_zh were rewritten for an open-source audience, with no
  screenshots or machine-specific paths. Installation stays user-facing;
  first-publish status and release automation live in `PUBLISHING.md`.
- Package version and metadata prepared for npm publication as
  `dsh-markdown-render-plus`.

### Fixed

- Internal placeholder leakage when fenced code and inline code were mixed.
  Inline code is now protected within each non-fence segment instead of
  scanning across fence placeholders.

### Security

- Script, style, form, object, embed, and similar active elements are removed
  by DOMPurify.
- Inline CSS rejects `url()`, `@import`, `expression()`, and layout-overlay
  properties.
- Iframes are HTTP(S)-only, sandboxed, and never receive
  `allow-same-origin`.

## [1.2.0] - 2026-12-03

### Added

- Chinese README (`README_zh.md`).
- npm-ready package metadata (`dsh-markdown-render-plus`, public publish
  configuration).

### Changed

- Removed all screenshots and image references from the package for privacy.

### Fixed

- Internal placeholder token could surface in rendered documents when fenced
  and inline code were mixed.

## [1.1.0] - 2026-12-03

### Added

- Lazy Mermaid 10.9.1 rendering through a separate browser chunk.
- Native Markdown path uses DSH's renderer; Mermaid fences are split out of
  the Markdown source.

### Changed

- Renamed from `@local/dsh-html-markdown-preview` to
  `@local/dsh-markdown-render-plus`; 1.2.0 moved to the npm package name
  `dsh-markdown-render-plus`.

## [1.0.0] - 2026-12-03

### Added

- Initial DSH document-preview integration.
- Safe HTML-to-Markdown conversion for simple tags and tables.
- Raw HTML table support (`colspan`, captions, inline formatting).
- Slot registration at priority `-1` to shadow the built-in Markdown body.
