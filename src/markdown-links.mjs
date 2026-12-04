/**
 * Resolve relative Markdown links to DSH file addresses and route clicks to
 * the right Sidebar.
 */

/**
 * Resolve a relative Markdown link against the current document address.
 *
 * @param {string} resourceAddress - current document address.
 * @param {string} href - authored relative link.
 * @returns {string | undefined} sibling file address, or undefined for links
 * that should follow their normal browser behaviour
 */
export function resolveRelativeAddress(resourceAddress, href) {
  if (typeof href !== "string" || href === "" || href.startsWith("#")) {
    return undefined;
  }
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) return undefined;

  const prefix = "dsh-resource://file/session/";
  if (!resourceAddress.startsWith(prefix)) return undefined;
  const parts = resourceAddress.slice(prefix.length).split("/");
  if (parts.length < 2) return undefined;
  const sessionId = parts[0];
  const currentPath = parts.slice(1).join("/");

  let decoded;
  try {
    decoded = decodeURIComponent(href.split(/[?#]/u)[0]);
  } catch {
    return undefined;
  }
  if (decoded === "") return undefined;

  const segments = decoded.startsWith("/")
    ? []
    : currentPath.split("/").slice(0, -1);
  for (const segment of decoded.split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") {
      if (segments.length === 0) return undefined;
      segments.pop();
      continue;
    }
    segments.push(segment);
  }
  if (segments.length === 0) return undefined;

  const encoded = segments
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `${prefix}${sessionId}/${encoded}`;
}

/**
 * Build a file address for an absolute filesystem path.
 *
 * @param {string} path - absolute path with either separator.
 * @returns {string | undefined} absolute file address
 */
export function absoluteFileAddress(path) {
  if (typeof path !== "string" || path === "") return undefined;
  const normalized = path.replace(/\\/g, "/");
  if (!/^(?:[a-z]:\/|\/\/)/i.test(normalized)) return undefined;
  const segments = normalized.split("/");
  let body;
  if (/^[a-z]:$/i.test(segments[0] ?? "")) {
    body = segments
      .map((segment) => encodeURIComponent(segment).replace(/%3A/gi, ":"))
      .join("/");
  } else {
    const unc = segments.slice(2).filter((segment) => segment !== "");
    body = "/" + unc.map((segment) => encodeURIComponent(segment)).join("/");
  }
  return `dsh-resource://file/absolute/${body}`;
}

/**
 * Open a Markdown file link inside the right Sidebar.
 *
 * @param {string} path - authored path.
 * @param {{ line?: number } | undefined} options - optional source line.
 * @param {string} resourceAddress - current document address.
 * @param {{ openResource: Function } | undefined} sidebarRight - sidebar service.
 * @returns {boolean} whether the click was handled
 */
export function openFileLink(path, options, resourceAddress, sidebarRight) {
  if (sidebarRight === undefined) return false;
  const address =
    resolveRelativeAddress(resourceAddress, path) ?? absoluteFileAddress(path);
  if (address === undefined) return false;
  sidebarRight.openResource(
    address,
    options?.line === undefined ? undefined : { params: { line: options.line } },
  );
  return true;
}

/**
 * Open a relative file link inside the right Sidebar.
 *
 * @param {MouseEvent} event - click event from the preview body.
 * @param {string} resourceAddress - current document address.
 * @param {{ openResource: Function } | undefined} sidebarRight - sidebar service.
 */
export function handleContentClick(
  event,
  resourceAddress,
  sidebarRight,
) {
  if (sidebarRight === undefined || event.defaultPrevented) return;
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }
  const target = event.target;
  const anchor = target instanceof Element ? target.closest("a[href]") : null;
  if (anchor === null) return;
  const href = anchor.getAttribute("href");
  if (href === null) return;
  if (href.startsWith("dsh-resource://file/")) {
    event.preventDefault();
    sidebarRight.openResource(href);
    return;
  }
  if (openFileLink(href, undefined, resourceAddress, sidebarRight)) {
    event.preventDefault();
  }
}
