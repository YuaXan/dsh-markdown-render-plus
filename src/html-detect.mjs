/**
 * Detect whether Markdown source contains raw HTML outside code.
 *
 * The HTML renderer is only selected for documents that actually need it;
 * ordinary Markdown keeps DSH's native renderer.
 */

/**
 * Whether one document contains at least one raw HTML tag outside fenced code,
 * inline code, or a CommonMark autolink.
 *
 * @param {string} source - Markdown source.
 * @returns {boolean} true when the HTML renderer is needed
 */
export function containsRawHtml(source) {
  if (typeof source !== "string" || source.indexOf("<") === -1) return false;

  let text = source.replace(/\r\n?/g, "\n");
  text = maskFencedCode(text);
  text = maskInlineCode(text);
  text = text.replace(/<!--[\s\S]*?-->/g, "");
  text = text.replace(/<((?:https?|mailto):[^>\s]+)>/gi, "");
  text = text.replace(
    /<[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}>/g,
    "",
  );

  return /<[A-Za-z][A-Za-z0-9-]*(?:\s[^<>]*)?\/?>/.test(text);
}

/**
 * Remove fenced code blocks from detection without changing the Markdown.
 *
 * @param {string} source - Markdown source.
 * @returns {string} source with fenced blocks blanked
 */
function maskFencedCode(source) {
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
    const closing = new RegExp(
      `^\\s*${escapeRegExp(marker)}{${length},}\\s*$`,
    );
    let end = index + 1;
    while (end < lines.length && !closing.test(lines[end])) end += 1;
    output.push("");
    for (let cursor = index + 1; cursor <= end && cursor < lines.length; cursor += 1) {
      output.push("");
    }
    index = end;
  }
  return output.join("\n");
}

/**
 * Remove inline code spans from detection.
 *
 * @param {string} text - Markdown text.
 * @returns {string} text with inline code blanked
 */
function maskInlineCode(text) {
  return text.split("\n").map(maskInlineCodeLine).join("\n");
}

/**
 * Remove inline code spans from one line.
 *
 * @param {string} text - one line of Markdown.
 * @returns {string} line with inline code blanked
 */
function maskInlineCodeLine(text) {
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
    result += " ".repeat(end + run - index);
    index = end + run;
  }
  return result;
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
