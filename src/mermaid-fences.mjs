/**
 * Split Markdown into ordinary Markdown segments and Mermaid fenced blocks.
 *
 * A Mermaid block is a top-level fence whose info string starts with
 * `mermaid`. Other fenced blocks (including examples of Mermaid syntax) stay
 * inside the Markdown segment so the renderer can display them literally.
 */

/**
 * Split one Markdown document at its Mermaid fences.
 *
 * @param {string} source - Markdown source.
 * @returns {Array<{ type: 'markdown', text: string } | { type: 'mermaid', code: string }>}
 * segments in document order; a document without Mermaid yields one Markdown
 * segment with the original source.
 */
export function splitMermaidFences(source) {
  if (typeof source !== "string" || source === "") {
    return [{ type: "markdown", text: "" }];
  }
  if (!source.includes("```") && !source.includes("~~~")) {
    return [{ type: "markdown", text: source }];
  }

  const lines = source.split("\n");
  const segments = [];
  let buffer = [];
  let index = 0;

  const flush = () => {
    if (buffer.length === 0) return;
    segments.push({ type: "markdown", text: buffer.join("\n") });
    buffer = [];
  };

  while (index < lines.length) {
    const opening = /^\s{0,3}(`{3,}|~{3,})\s*([^\s`]*)/.exec(lines[index]);
    if (opening === null) {
      buffer.push(lines[index]);
      index += 1;
      continue;
    }

    const marker = opening[1][0];
    const length = opening[1].length;
    const language = (opening[2] ?? "").toLowerCase();
    const closing = new RegExp(`^\\s{0,3}${escapeFenceRegExp(marker)}{${length},}\\s*$`);
    let end = index + 1;
    while (end < lines.length && !closing.test(lines[end])) end += 1;

    if (end >= lines.length) {
      buffer.push(lines[index]);
      index += 1;
      continue;
    }

    if (language === "mermaid") {
      flush();
      segments.push({
        type: "mermaid",
        code: lines.slice(index + 1, end).join("\n"),
      });
      index = end + 1;
      if (index < lines.length) buffer.push("");
      continue;
    }

    for (let cursor = index; cursor <= end; cursor += 1) {
      buffer.push(lines[cursor]);
    }
    index = end + 1;
  }

  flush();
  if (segments.length === 0) return [{ type: "markdown", text: source }];
  return segments;
}

/**
 * Escape a string for use inside a regular expression.
 *
 * @param {string} value - literal text.
 * @returns {string} escaped text.
 */
function escapeFenceRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
