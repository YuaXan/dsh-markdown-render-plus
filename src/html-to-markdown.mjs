/**
 * Convert the common, safe subset of raw HTML found in Markdown documents into
 * Markdown that DSH's existing renderer understands.
 *
 * This module never builds or injects DOM: it is a text transformer. Scripts,
 * styles, event handlers, and unsafe URLs are discarded, and the result is fed
 * to the normal Markdown renderer, so DSH's sanitizer and link handling still
 * apply.
 */

const CODE_TOKEN = "\u0000DSHMD_CODE_";
const BLOCK_TOKEN = "\u0000DSHMD_BLOCK_";
const LITERAL_TOKEN = "\u0000DSHMD_LITERAL_";

/** HTML elements whose whole subtree is unsafe or meaningless in a preview. */
const DROP_WITH_CONTENT =
  "script|style|iframe|object|embed|svg|math|template|noscript|textarea|select|form";
const DROP_TAGS = "script|style|iframe|object|embed|link|meta|base";

/** Tags that carry no Markdown meaning but whose text should remain. */
const NEUTRAL_TAGS =
  "span|u|sup|sub|mark|small|big|abbr|cite|q|time|font|center|section|article|header|footer|main|aside|nav|figure|figcaption|dl|dt|dd|output|ruby|rt|rp|bdi|bdo|wbr";

/**
 * Convert raw HTML embedded in a Markdown document to equivalent Markdown.
 *
 * Fenced code blocks and inline code spans are left byte-for-byte intact.
 * Unknown tags are removed while their text survives; unsafe elements are
 * removed with their content.
 *
 * @param {string} source - Markdown source that may contain raw HTML.
 * @returns {string} Markdown with supported HTML converted.
 */
export function htmlToMarkdown(source) {
  if (typeof source !== "string" || source === "") return "";
  if (source.indexOf("<") === -1) return source;

  const code = [];
  const blocks = [];
  const literals = [];

  let text = source.replace(/\r\n?/g, "\n");
  text = protectCode(text, code);

  text = text.replace(/<!--[\s\S]*?-->/g, "");
  text = text.replace(
    new RegExp(`<(${DROP_WITH_CONTENT})\\b[^>]*>[\\s\\S]*?<\\/\\1\\s*>`, "gi"),
    "",
  );
  text = text.replace(new RegExp(`<(${DROP_TAGS})\\b[^>]*\\/?>`, "gi"), "");

  // Preserve CommonMark autolinks, which look like tags to a naive scanner.
  text = text.replace(/<((?:https?|mailto):[^>\s]+)>/gi, (_match, url) =>
    stashLiteral(literals, `<${url}>`),
  );
  text = text.replace(
    /<([A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})>/g,
    (_match, address) => stashLiteral(literals, `<${address}>`),
  );

  text = text.replace(/<pre\b[^>]*>([\s\S]*?)<\/pre\s*>/gi, (_match, inner) =>
    stashBlock(blocks, preToMarkdown(inner)),
  );

  text = text.replace(/<table\b[^>]*>[\s\S]*?<\/table\s*>/gi, (table) => {
    const markdown = tableToMarkdown(table);
    return markdown === undefined ? table : stashBlock(blocks, markdown);
  });

  text = text.replace(
    /<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi,
    (_match, level, inner) => stashBlock(blocks, headingToMarkdown(Number(level), inner)),
  );

  text = text.replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote\s*>/gi, (_match, inner) =>
    stashBlock(blocks, blockquoteToMarkdown(inner)),
  );

  text = text.replace(/<(ul|ol)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi, (_match, tag, inner) =>
    stashBlock(blocks, listToMarkdown(tag, inner)),
  );

  text = text.replace(/<(p|div)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi, (_match, _tag, inner) => {
    const content = inlineToMarkdown(inner).trim();
    return content === "" ? "\n\n" : `\n\n${content}\n\n`;
  });

  text = text.replace(/<br\s*\/?>/gi, "  \n");
  text = text.replace(/<hr\s*\/?>/gi, "\n\n---\n\n");

  text = inlineToMarkdown(text);
  text = text.replace(/\n{3,}/g, "\n\n");

  text = restore(text, blocks, BLOCK_TOKEN);
  text = restore(text, literals, LITERAL_TOKEN);
  text = restore(text, code, CODE_TOKEN);

  return text
    .replace(/[ \t]+\n{2,}/g, "\n\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Convert an inline HTML fragment to Markdown. Paired emphasis tags recurse so
 * nesting such as `<b>bold <i>italic</i></b>` keeps its meaning.
 *
 * @param {string} source - HTML or text fragment.
 * @returns {string} Markdown fragment.
 */
function inlineToMarkdown(source) {
  let text = String(source);
  text = text.replace(/<!--[\s\S]*?-->/g, "");
  text = text.replace(
    new RegExp(`<(${DROP_WITH_CONTENT})\\b[^>]*>[\\s\\S]*?<\\/\\1\\s*>`, "gi"),
    "",
  );
  text = text.replace(new RegExp(`<(${DROP_TAGS})\\b[^>]*\\/?>`, "gi"), "");

  text = text.replace(/<br\s*\/?>/gi, "  \n");
  text = text.replace(/<hr\s*\/?>/gi, "\n\n---\n\n");

  for (let pass = 0; pass < 5; pass += 1) {
    const before = text;
    text = text.replace(
      /<(strong|b)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi,
      (_match, _tag, inner) => `**${inlineToMarkdown(inner).trim()}**`,
    );
    text = text.replace(
      /<(em|i)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi,
      (_match, _tag, inner) => `*${inlineToMarkdown(inner).trim()}*`,
    );
    text = text.replace(
      /<(del|s|strike)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi,
      (_match, _tag, inner) => `~~${inlineToMarkdown(inner).trim()}~~`,
    );
    text = text.replace(/<code\b[^>]*>([\s\S]*?)<\/code\s*>/gi, (_match, inner) =>
      codeSpan(decodeEntities(stripTags(inner))),
    );
    text = text.replace(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi, (_match, attributes, inner) =>
      linkMarkdown(attributes, inner),
    );
    text = text.replace(/<img\b([^>]*?)\/?>/gi, (_match, attributes) =>
      imageMarkdown(attributes),
    );
    if (text === before) break;
  }

  text = text.replace(/<(p|div)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi, (_match, _tag, inner) => {
    const content = inlineToMarkdown(inner).trim();
    return content === "" ? "\n\n" : `\n\n${content}\n\n`;
  });
  text = text.replace(/<li\b[^>]*>([\s\S]*?)<\/li\s*>/gi, (_match, inner) => {
    const content = inlineToMarkdown(inner).trim().replace(/\s+/g, " ");
    return content === "" ? "" : `\n- ${content}`;
  });
  text = text.replace(/<\/?(?:ul|ol)\b[^>]*>/gi, "\n");
  text = text.replace(new RegExp(`<\\/?(?:${NEUTRAL_TAGS})\\b[^>]*>`, "gi"), "");
  text = stripTags(text);
  return decodeEntities(text);
}

/**
 * Build a GFM pipe table from one HTML table.
 *
 * @param {string} table - the complete `<table>` element.
 * @returns {string | undefined} Markdown table, or undefined when the shape is
 * unsupported (nested tables, no rows, no cells).
 */
function tableToMarkdown(table) {
  if (/<table\b/i.test(table.slice(1))) return undefined;

  const captionMatch = /<caption\b[^>]*>([\s\S]*?)<\/caption\s*>/i.exec(table);
  const caption =
    captionMatch === null
      ? ""
      : inlineToMarkdown(captionMatch[1]).trim().replace(/\s+/g, " ");

  const rows = [];
  const rowPattern = /<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi;
  let rowMatch;
  while ((rowMatch = rowPattern.exec(table)) !== null) {
    const cells = [];
    const cellPattern = /<(td|th)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi;
    let cellMatch;
    while ((cellMatch = cellPattern.exec(rowMatch[1])) !== null) {
      let value = inlineToMarkdown(cellMatch[3])
        .replace(/\s+/g, " ")
        .trim()
        .replace(/\|/g, "\\|");
      const colspanMatch = /colspan\s*=\s*(?:"(\d+)"|'(\d+)'|(\d+))/i.exec(
        cellMatch[2],
      );
      const colspan = colspanMatch
        ? Math.max(1, Math.min(20, Number.parseInt(colspanMatch[1] ?? colspanMatch[2] ?? colspanMatch[3], 10) || 1))
        : 1;
      for (let index = 0; index < colspan; index += 1) {
        cells.push(index === 0 ? value : "");
      }
    }
    if (cells.length > 0) rows.push(cells);
  }

  if (rows.length === 0) return undefined;
  let width = 0;
  for (const row of rows) width = Math.max(width, row.length);
  if (width === 0) return undefined;

  const lines = rows.map((row) => {
    while (row.length < width) row.push("");
    return `| ${row.join(" | ")} |`;
  });
  lines.splice(1, 0, `| ${new Array(width).fill("---").join(" | ")} |`);

  return `\n\n${caption === "" ? "" : `**${caption}**\n\n`}${lines.join("\n")}\n\n`;
}

/**
 * Convert one `<pre>` block to a fenced code block.
 *
 * @param {string} inner - markup inside `<pre>`.
 * @returns {string} fenced code block
 */
function preToMarkdown(inner) {
  const codeMatch = /<code\b([^>]*)>([\s\S]*?)<\/code\s*>/i.exec(inner);
  const attributes = codeMatch === null ? "" : codeMatch[1];
  let value = codeMatch === null ? inner : codeMatch[2];
  value = decodeEntities(stripTags(value)).replace(/\n$/, "");
  const languageMatch = /class\s*=\s*(?:"[^"]*?(?:language|lang)-([\w+#.-]+)[^"]*"|'[^']*?(?:language|lang)-([\w+#.-]+)[^']*')/i.exec(
    attributes,
  );
  const language = languageMatch === null ? "" : languageMatch[1] ?? languageMatch[2] ?? "";
  const fence = fenceFor(value);
  return `\n\n${fence}${language}\n${value}\n${fence}\n\n`;
}

/**
 * Convert a list element to a flat Markdown list.
 *
 * @param {string} tag - `ul` or `ol`.
 * @param {string} inner - list item markup.
 * @returns {string} Markdown list
 */
function listToMarkdown(tag, inner) {
  const ordered = tag.toLowerCase() === "ol";
  const items = [];
  const itemPattern = /<li\b[^>]*>([\s\S]*?)<\/li\s*>/gi;
  let itemMatch;
  while ((itemMatch = itemPattern.exec(inner)) !== null) {
    const content = inlineToMarkdown(itemMatch[1]).trim().replace(/\s+/g, " ");
    if (content !== "") items.push(content);
  }
  if (items.length === 0) return `\n\n${inlineToMarkdown(inner).trim()}\n\n`;
  const lines = items.map((item, index) => `${ordered ? `${index + 1}.` : "-"} ${item}`);
  return `\n\n${lines.join("\n")}\n\n`;
}

/**
 * Convert a blockquote element to a Markdown blockquote.
 *
 * @param {string} inner - blockquote markup.
 * @returns {string} Markdown blockquote
 */
function blockquoteToMarkdown(inner) {
  const content = inlineToMarkdown(inner).trim();
  if (content === "") return "";
  const paragraphs = content
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph !== "");
  const lines = [];
  paragraphs.forEach((paragraph, index) => {
    if (index > 0) lines.push(">");
    for (const line of paragraph.split("\n")) {
      lines.push(line.trim() === "" ? ">" : `> ${line.trim()}`);
    }
  });
  return `\n\n${lines.join("\n")}\n\n`;
}

/**
 * Convert a heading element to an ATX heading.
 *
 * @param {number} level - 1 through 6.
 * @param {string} inner - heading markup.
 * @returns {string} Markdown heading
 */
function headingToMarkdown(level, inner) {
  const content = inlineToMarkdown(inner).trim().replace(/\s+/g, " ");
  if (content === "") return "";
  return `\n\n${"#".repeat(level)} ${content}\n\n`;
}

/**
 * Render an `<a>` element as a Markdown link when its destination is safe.
 *
 * @param {string} attributes - raw attribute text.
 * @param {string} inner - link label markup.
 * @returns {string} Markdown link or plain label
 */
function linkMarkdown(attributes, inner) {
  const label = inlineToMarkdown(inner).trim().replace(/\s+/g, " ") || "link";
  const href = readAttribute(attributes, "href");
  if (href === undefined || !isSafeUrl(href)) return label;
  return `[${label.replace(/\]/g, "\\]")}](${href.replace(/\)/g, "%29")})`;
}

/**
 * Render an `<img>` element as a Markdown image when its source is safe.
 *
 * @param {string} attributes - raw attribute text.
 * @returns {string} Markdown image or alt text
 */
function imageMarkdown(attributes) {
  const src = readAttribute(attributes, "src");
  const alt = readAttribute(attributes, "alt") ?? "";
  const title = readAttribute(attributes, "title");
  if (src === undefined || src === "" || !isSafeUrl(src)) return alt;
  const suffix = title === undefined ? "" : ` "${title.replace(/"/g, '\\"')}"`;
  return `![${alt.replace(/\]/g, "\\]")}](${src.replace(/\)/g, "%29")}${suffix})`;
}

/**
 * Read one HTML attribute without building a DOM.
 *
 * @param {string} attributes - raw attribute text.
 * @param {string} name - attribute name.
 * @returns {string | undefined} decoded value
 */
function readAttribute(attributes, name) {
  const pattern = new RegExp(
    `(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`,
    "i",
  );
  const match = pattern.exec(attributes);
  if (match === null) return undefined;
  return decodeEntities(match[1] ?? match[2] ?? match[3] ?? "");
}

/**
 * Whether a URL is safe to put into a Markdown link or image.
 *
 * @param {string} value - authored URL.
 * @returns {boolean} true for relative URLs and the allowed schemes
 */
function isSafeUrl(value) {
  const trimmed = value.trim();
  if (trimmed === "") return false;
  if (/^(?:javascript|vbscript|data|file):/i.test(trimmed)) return false;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^(?:https?|mailto):/i.test(trimmed)) {
    return false;
  }
  return true;
}

/**
 * Build a code span that survives backticks in its content.
 *
 * @param {string} value - code text.
 * @returns {string} Markdown code span
 */
function codeSpan(value) {
  const content = value.replace(/\s+/g, " ");
  if (content.includes("`")) return `\`\` ${content} \`\``;
  return `\`${content}\``;
}

/**
 * Choose a fence long enough for a code body.
 *
 * @param {string} value - code body.
 * @returns {string} backtick fence
 */
function fenceFor(value) {
  let longest = 0;
  const matches = value.match(/`+/g) ?? [];
  for (const match of matches) longest = Math.max(longest, match.length);
  return "`".repeat(Math.max(3, longest + 1));
}

/**
 * Stash a converted block so later inline passes cannot alter it.
 *
 * @param {string[]} store - block store.
 * @param {string} value - converted block.
 * @returns {string} placeholder
 */
function stashBlock(store, value) {
  const token = `${BLOCK_TOKEN}${store.length}\u0000`;
  store.push(value);
  return `\n\n${token}\n\n`;
}

/**
 * Stash a Markdown autolink so tag stripping cannot remove it.
 *
 * @param {string[]} store - literal store.
 * @param {string} value - literal text.
 * @returns {string} placeholder
 */
function stashLiteral(store, value) {
  const token = `${LITERAL_TOKEN}${store.length}\u0000`;
  store.push(value);
  return token;
}

/**
 * Restore stashed content.
 *
 * @param {string} text - text containing placeholders.
 * @param {string[]} store - stashed values.
 * @param {string} prefix - placeholder prefix.
 * @returns {string} restored text
 */
function restore(text, store, prefix) {
  if (store.length === 0) return text;
  const pattern = new RegExp(`${escapeRegExp(prefix)}(\\d+)\u0000`, "g");
  return text.replace(pattern, (_match, index) => store[Number(index)] ?? "");
}

/**
 * Protect fenced code blocks and inline code spans.
 *
 * @param {string} source - Markdown source.
 * @param {string[]} store - protected content store.
 * @returns {string} text with placeholders
 */
function protectCode(source, store) {
  const lines = source.split("\n");
  const output = [];
  for (let index = 0; index < lines.length; index += 1) {
    const opening = /^\s*(`{3,}|~{3,})[^\n]*$/.exec(lines[index]);
    if (opening === null) {
      output.push(lines[index]);
      continue;
    }
    const marker = opening[1][0];
    const length = opening[1].length;
    const closing = new RegExp(`^\\s*${escapeRegExp(marker)}{${length},}\\s*$`);
    let end = index + 1;
    while (end < lines.length && !closing.test(lines[end])) end += 1;
    if (end >= lines.length) {
      output.push(lines[index]);
      continue;
    }
    const block = lines.slice(index, end + 1).join("\n");
    const token = `${CODE_TOKEN}${store.length}\u0000`;
    store.push(block);
    output.push(token);
    index = end;
  }

  let text = output.join("\n");
  const tokenPattern = new RegExp(`(${escapeRegExp(CODE_TOKEN)}\\d+\u0000)`, "g");
  let result = "";
  for (const part of text.split(tokenPattern)) {
    if (part.startsWith(CODE_TOKEN)) {
      result += part;
      continue;
    }
    result += protectInlineCode(part, store);
  }
  return result;
}

/**
 * Protect inline code spans in one text segment that contains no fenced-block
 * placeholder. Splitting at placeholders first prevents an inline span from
 * swallowing a fenced block and nesting one placeholder inside another.
 *
 * @param {string} text - text segment without fenced-block tokens.
 * @param {string[]} store - protected content store.
 * @returns {string} text with inline-code placeholders
 */
function protectInlineCode(text, store) {
  let result = "";
  for (let index = 0; index < text.length; ) {
    if (text[index] !== "`") {
      result += text[index];
      index += 1;
      continue;
    }
    let run = 1;
    while (text[index + run] === "`") run += 1;
    const ticks = "`".repeat(run);
    const end = text.indexOf(ticks, index + run);
    if (end === -1) {
      result += ticks;
      index += run;
      continue;
    }
    const token = `${CODE_TOKEN}${store.length}\u0000`;
    store.push(text.slice(index, end + run));
    result += token;
    index = end + run;
  }
  return result;
}

/**
 * Remove remaining tag-like tokens while leaving comparisons such as `1 < 2`.
 *
 * @param {string} value - text with possible tags.
 * @returns {string} text without tags
 */
function stripTags(value) {
  return value.replace(/<[a-zA-Z/!][^>]*>/g, "");
}

/**
 * Decode the HTML entities that appear in Markdown documents.
 *
 * @param {string} value - text with entities.
 * @returns {string} decoded text
 */
function decodeEntities(value) {
  const named = {
    nbsp: " ",
    quot: '"',
    apos: "'",
    lt: "<",
    gt: ">",
    amp: "&",
    hellip: "…",
    mdash: "—",
    ndash: "–",
    copy: "©",
    reg: "®",
    trade: "™",
  };
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex) =>
      safeFromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_match, decimal) => safeFromCodePoint(Number.parseInt(decimal, 10)))
    .replace(/&([a-z]+);/gi, (match, name) => named[name.toLowerCase()] ?? match);
}

/**
 * Convert a code point without throwing on malformed numeric entities.
 *
 * @param {number} value - code point.
 * @returns {string} character or an empty string
 */
function safeFromCodePoint(value) {
  try {
    return String.fromCodePoint(value);
  } catch {
    return "";
  }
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
