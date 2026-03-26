/**
 * Utility functions for defuddle-js
 */

/**
 * Count words in a string, CJK-aware.
 * CJK characters are counted individually as words.
 * @param {string} text
 * @returns {number}
 */
export function countWords(text) {
  if (!text || !text.trim()) return 0;

  // Count CJK characters individually
  const cjkMatches = text.match(
    /[\u3040-\u309F\u30A0-\u30FF\uAC00-\uD7FF\u4E00-\u9FFF]/g
  );
  const cjkCount = cjkMatches ? cjkMatches.length : 0;

  // Remove CJK and count remaining words
  const nonCjk = text.replace(/[\u3040-\u309F\u30A0-\u30FF\uAC00-\uD7FF\u4E00-\u9FFF]/g, ' ');
  const nonCjkWords = nonCjk.trim().split(/\s+/).filter(w => w.length > 0).length;

  return cjkCount + nonCjkWords;
}

/**
 * Count words in an HTML string (strips tags first).
 * @param {string} html
 * @returns {number}
 */
export function countHtmlWords(html) {
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#\d+;/g, ' ')
    .replace(/&\w+;/g, ' ');
  return countWords(text);
}

/**
 * Get element's combined class + id string for pattern matching.
 * @param {Element} el
 * @returns {string}
 */
export function getClassId(el) {
  return (el.getAttribute('class') || '') + ' ' + (el.getAttribute('id') || '');
}

/**
 * Check if el is an ancestor of (or equal to) target.
 * @param {Element} el
 * @param {Element} target
 * @returns {boolean}
 */
export function isAncestorOrSelf(el, target) {
  let node = target;
  while (node) {
    if (node === el) return true;
    node = node.parentElement;
  }
  return false;
}

/**
 * Get the inner HTML of a DOM element.
 * Works the same in browser and linkedom/jsdom.
 * @param {Element} el
 * @returns {string}
 */
export function getInnerHtml(el) {
  return el.innerHTML;
}

/**
 * Safely remove a node from the DOM.
 * @param {Element} el
 */
export function removeNode(el) {
  if (el && el.parentNode) {
    el.parentNode.removeChild(el);
  }
}

/**
 * Iterator-safe removal: collect nodes first, then remove.
 * @param {NodeList|Element[]} nodes
 */
export function removeAll(nodes) {
  Array.from(nodes).forEach(n => removeNode(n));
}
