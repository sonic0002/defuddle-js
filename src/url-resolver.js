/**
 * URL resolution utilities for defuddle-js.
 * Resolves relative URLs to absolute within DOM elements.
 */

/**
 * Resolve all relative URLs in a DOM element.
 * @param {Element} root
 * @param {Document} doc
 * @param {string|null} url  Page URL
 */
export function resolveUrls(root, doc, url) {
  if (!url) return;

  // Respect <base href> if present
  let baseUrl = url;
  const baseEl = doc.querySelector('base[href]');
  if (baseEl) {
    const baseHref = baseEl.getAttribute('href');
    if (baseHref) {
      const resolved = resolveUrl(baseHref, url);
      if (resolved) baseUrl = resolved;
    }
  }

  // Resolve href, src, srcset, poster
  for (const el of root.querySelectorAll('[href]')) {
    const href = el.getAttribute('href');
    if (href && !href.startsWith('#')) {
      el.setAttribute('href', resolveUrl(href, baseUrl));
    }
  }

  for (const el of root.querySelectorAll('[src]')) {
    const src = el.getAttribute('src');
    if (src) el.setAttribute('src', resolveUrl(src, baseUrl));
  }

  for (const el of root.querySelectorAll('[srcset]')) {
    const srcset = el.getAttribute('srcset');
    if (srcset) el.setAttribute('srcset', resolveSrcset(srcset, baseUrl));
  }

  for (const el of root.querySelectorAll('[poster]')) {
    const poster = el.getAttribute('poster');
    if (poster) el.setAttribute('poster', resolveUrl(poster, baseUrl));
  }
}

/**
 * Resolve a potentially relative URL against a base URL.
 * @param {string} url
 * @param {string} base
 * @returns {string}
 */
export function resolveUrl(url, base) {
  url = url.trim();

  // Skip dangerous schemes
  if (/^(javascript|data|vbscript):/i.test(url)) return url;

  // Already absolute
  if (/^[a-z][a-z0-9+\-.]*:\/\//i.test(url)) return url;

  // Fragment only
  if (url.startsWith('#')) return url;

  try {
    return new URL(url, base).href;
  } catch (e) {
    return url;
  }
}

/**
 * Resolve a srcset attribute value.
 * @param {string} srcset
 * @param {string} base
 * @returns {string}
 */
export function resolveSrcset(srcset, base) {
  // Parse using width/density descriptors as delimiters (not commas)
  const entryPattern = /(.+?)\s+(\d+(?:\.\d+)?[wx])(?:,|$)/g;
  const entries = [];
  let match;

  while ((match = entryPattern.exec(srcset)) !== null) {
    const rawUrl = match[1].trim().replace(/^,\s*/, '');
    const descriptor = match[2];
    entries.push(`${resolveUrl(rawUrl, base)} ${descriptor}`);
  }

  if (entries.length > 0) return entries.join(', ');

  // Fallback: simple comma split
  return srcset.split(',').map(entry => {
    const parts = entry.trim().split(/\s+/);
    if (parts[0]) parts[0] = resolveUrl(parts[0], base);
    return parts.join(' ');
  }).join(', ');
}
