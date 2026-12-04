/**
 * Kramdown-style Markdown-in-HTML blocks.
 *
 * CommonMark stops Markdown parsing inside a block-level HTML element. Kramdown
 * (and GitHub in practice) resumes it when the element carries `markdown="1"`
 * or contains a blank line. This preprocessor applies that rule before the
 * Markdown renderer runs.
 */

const BLOCK_TAGS =
  "div|details|section|article|aside|figure|figcaption|blockquote|table|thead|tbody|tfoot|tr|td|th|li|dl|dt|dd|main|header|footer|nav";

/**
 * Render Markdown inside supported block HTML elements.
 *
 * One pass replaces every eligible block; later passes handle nested blocks and
 * blocks produced by the inner Markdown.
 *
 * @param {string} source - Markdown source.
 * @param {(markdown: string) => string} renderBlock - block Markdown renderer.
 * @param {(markdown: string) => string} renderInline - inline Markdown renderer.
 * @returns {string} source with eligible block interiors rendered
 */
export function renderMarkdownInHtml(source, renderBlock, renderInline) {
  if (typeof source !== "string" || source === "") return source;
  if (typeof renderBlock !== "function" || typeof renderInline !== "function") {
    return source;
  }

  let current = source;
  for (let pass = 0; pass < 4; pass += 1) {
    const next = renderOnePass(current, renderBlock, renderInline);
    if (next === current) break;
    current = next;
  }
  return current.replace(/\s+data-dsh-markdown-rendered="1"/g, "");
}

/**
 * Replace eligible blocks once.
 *
 * @param {string} source - Markdown source.
 * @param {(markdown: string) => string} renderBlock - block renderer.
 * @param {(markdown: string) => string} renderInline - inline renderer.
 * @returns {string} source after one pass
 */
function renderOnePass(source, renderBlock, renderInline) {
  const opening = new RegExp(`^\\s{0,3}<(${BLOCK_TAGS})\\b([^>]*)>`, "gim");
  const fencedLines = fencedLineSet(source);
  let cursor = 0;
  let result = "";
  let match;

  while ((match = opening.exec(source)) !== null) {
    const start = match.index;
    if (start < cursor) continue;

    const tag = match[1].toLowerCase();
    const attributes = match[2] ?? "";
    const openEnd = start + match[0].length;

    if (fencedLines.has(lineNumberAt(source, start))) {
      result += source.slice(cursor, openEnd);
      cursor = openEnd;
      opening.lastIndex = openEnd;
      continue;
    }

    if (/\bdata-dsh-markdown-rendered="1"/i.test(attributes)) {
      result += source.slice(cursor, openEnd);
      cursor = openEnd;
      opening.lastIndex = openEnd;
      continue;
    }

    const closing = findClosingTag(source, tag, openEnd);
    if (closing === undefined) {
      result += source.slice(cursor, openEnd);
      cursor = openEnd;
      continue;
    }

    const inner = source.slice(openEnd, closing.start);
    const mode = markdownMode(attributes, inner);

    if (mode === "off") {
      const kept = stripMarkdownAttribute(match[0]).replace(
        />$/,
        ' data-dsh-markdown-rendered="1">',
      );
      result += source.slice(cursor, start) + kept;
      cursor = openEnd;
      opening.lastIndex = openEnd;
      continue;
    }

    if (mode === undefined) {
      result += source.slice(cursor, openEnd);
      cursor = openEnd;
      opening.lastIndex = openEnd;
      continue;
    }

    const openTag = stripMarkdownAttribute(match[0]).replace(
      />$/,
      ' data-dsh-markdown-rendered="1">',
    );
    const rendered =
      mode === "span" ? renderInline(inner) : renderBlock(inner);
    result += source.slice(cursor, start) + openTag + rendered + closing.tag;
    cursor = closing.end;
    opening.lastIndex = closing.end;
  }

  result += source.slice(cursor);
  return result;
}

/**
 * Find the matching closing tag for one block element.
 *
 * @param {string} source - source containing the element.
 * @param {string} tag - lower-case tag name.
 * @param {number} from - index just after the opening tag.
 * @returns {{ start: number, end: number, tag: string } | undefined} close match
 */
function findClosingTag(source, tag, from) {
  const pattern = new RegExp(`<(/?)${tag}\\b[^>]*>`, "gi");
  pattern.lastIndex = from;
  let depth = 1;
  let match;
  while ((match = pattern.exec(source)) !== null) {
    const closing = match[1] === "/";
    const selfClosing = /\/>\s*$/.test(match[0]);
    if (closing) {
      depth -= 1;
      if (depth === 0) {
        return {
          start: match.index,
          end: match.index + match[0].length,
          tag: match[0],
        };
      }
    } else if (!selfClosing) {
      depth += 1;
    }
  }
  return undefined;
}

/**
 * Decide whether a block interior is Markdown.
 *
 * @param {string} attributes - opening-tag attributes.
 * @param {string} inner - source between the tags.
 * @returns {'block' | 'span' | 'off' | undefined} rendering mode
 */
function markdownMode(attributes, inner) {
  const match = /\bmarkdown\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(
    attributes,
  );
  if (match !== null) {
    const value = (match[1] ?? match[2] ?? match[3] ?? "").toLowerCase();
    if (value === "0" || value === "false") return "off";
    if (value === "span") return "span";
    if (value === "1") return "block";
    if (value === "block") return "block";
    return "block";
  }
  return /\n[ \t]*\n/.test(inner) ? "block" : undefined;
}

/**
 * Remove the `markdown` attribute from an opening tag.
 *
 * @param {string} tag - raw opening tag.
 * @returns {string} tag without `markdown`
 */
function stripMarkdownAttribute(tag) {
  return tag.replace(
    /\s+markdown\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i,
    "",
  );
}

/**
 * Collect zero-based line numbers covered by fenced code blocks.
 *
 * @param {string} source - Markdown source.
 * @returns {Set<number>} fenced line numbers
 */
function fencedLineSet(source) {
  const lines = source.split("\n");
  const fenced = new Set();
  for (let index = 0; index < lines.length; index += 1) {
    const opening = /^\s{0,3}(`{3,}|~{3,})/.exec(lines[index]);
    if (opening === null) continue;
    const marker = opening[1][0];
    const length = opening[1].length;
    const closing = new RegExp(
      `^\\s{0,3}${escapeRegExp(marker)}{${length},}\\s*$`,
    );
    let end = index + 1;
    while (end < lines.length && !closing.test(lines[end])) end += 1;
    for (let cursor = index; cursor <= end && cursor < lines.length; cursor += 1) {
      fenced.add(cursor);
    }
    index = end;
  }
  return fenced;
}

/**
 * Resolve a string offset to a zero-based line number.
 *
 * @param {string} source - source text.
 * @param {number} offset - string offset.
 * @returns {number} zero-based line number
 */
function lineNumberAt(source, offset) {
  let line = 0;
  for (let index = 0; index < offset; index += 1) {
    if (source[index] === "\n") line += 1;
  }
  return line;
}

/**
 * Escape a string for use inside a regular expression.
 *
 * @param {string} value - literal text.
 * @returns {string} escaped text
 */
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
