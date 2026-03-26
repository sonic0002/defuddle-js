/**
 * Remove hidden elements from a document.
 */
import { removeAll } from '../utils.js';

/**
 * Remove elements hidden via display:none, aria-hidden, [hidden], or CSS classes.
 * Preserves math/katex content even if marked hidden.
 * @param {Document} doc
 * @param {boolean} debug
 * @returns {Array}
 */
export function removeHiddenElements(doc, debug = false) {
  const removed = [];
  const all = Array.from(doc.querySelectorAll('*'));
  const toRemove = [];

  for (const el of all) {
    if (isHidden(el) && !containsMath(el)) {
      toRemove.push(el);
      if (debug) removed.push({ step: 'removeHidden', tag: el.tagName, class: el.className });
    }
  }

  removeAll(toRemove);
  return removed;
}

function isHidden(el) {
  if (el.hasAttribute('hidden')) return true;
  if (el.getAttribute('aria-hidden') === 'true') return true;

  const style = el.getAttribute('style') || '';
  if (style && /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0)\s*(?:;|$)/i.test(style)) {
    return true;
  }

  const cls = el.getAttribute('class') || '';
  if (cls) {
    const tokens = cls.trim().split(/\s+/);
    if (tokens.includes('hidden') || tokens.includes('invisible')) return true;
  }

  return false;
}

function containsMath(el) {
  const cls = (el.getAttribute('class') || '').toLowerCase();
  if (cls.includes('katex-mathml') || cls.includes('math')) return true;
  return el.querySelector('math') !== null;
}
