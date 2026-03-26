/**
 * Remove elements by exact CSS selectors and partial class/id patterns.
 */
import {
  EXACT_SELECTORS,
  PARTIAL_SELECTORS_REGEX,
  PARTIAL_MATCH_ATTRIBUTES,
  FOOTNOTE_SELECTORS,
  VIDEO_EMBED_PATTERNS,
} from '../constants.js';
import { isAncestorOrSelf, removeAll } from '../utils.js';

/**
 * Remove elements matching exact CSS selectors.
 * @param {Document} doc
 * @param {Element|null} mainContent
 * @param {boolean} debug
 * @returns {Array}
 */
export function removeExact(doc, mainContent = null, debug = false) {
  const removed = [];
  const toRemove = new Set();

  for (const selector of EXACT_SELECTORS) {
    try {
      for (const el of doc.querySelectorAll(selector)) {
        if (mainContent && isAncestorOrSelf(el, mainContent)) continue;
        if (isInsideCodeBlock(el)) continue;
        if (isFootnoteContainer(doc, el)) continue;
        toRemove.add(el);
      }
    } catch (e) {
      // Skip unsupported selectors
    }
  }

  // Special: scripts (not math)
  for (const el of doc.querySelectorAll('script')) {
    const type = (el.getAttribute('type') || '').toLowerCase();
    if (type.startsWith('math/')) continue;
    if (mainContent && isAncestorOrSelf(el, mainContent)) continue;
    toRemove.add(el);
  }

  // Special: iframes — keep video embeds
  for (const el of doc.querySelectorAll('iframe')) {
    const src = (el.getAttribute('src') || '').toLowerCase();
    if (VIDEO_EMBED_PATTERNS.some(p => src.includes(p))) continue;
    if (mainContent && isAncestorOrSelf(el, mainContent)) continue;
    toRemove.add(el);
  }

  // Special: aside (keep callouts)
  for (const el of doc.querySelectorAll('aside')) {
    const cls = (el.getAttribute('class') || '').toLowerCase();
    if (cls.includes('callout')) continue;
    if (mainContent && isAncestorOrSelf(el, mainContent)) continue;
    toRemove.add(el);
  }

  for (const el of toRemove) {
    if (el.parentNode) {
      if (debug) removed.push({ step: 'removeExact', tag: el.tagName, class: el.className });
      el.parentNode.removeChild(el);
    }
  }

  return removed;
}

/**
 * Remove elements whose class/id matches partial selector patterns.
 * @param {Document} doc
 * @param {Element|null} mainContent
 * @param {boolean} debug
 * @returns {Array}
 */
export function removePartial(doc, mainContent = null, debug = false) {
  const removed = [];
  const attrSelector = PARTIAL_MATCH_ATTRIBUTES.map(a => `[${a}]`).join(',');

  let elements;
  try {
    elements = Array.from(doc.querySelectorAll(attrSelector));
  } catch (e) {
    return removed;
  }

  const toRemove = [];

  for (const el of elements) {
    const tag = el.tagName.toLowerCase();
    if (tag === 'code' || tag === 'pre') continue;
    if (isInsideCodeBlock(el)) continue;

    const combined = PARTIAL_MATCH_ATTRIBUTES
      .map(a => el.getAttribute(a) || '')
      .join(' ');

    if (!PARTIAL_SELECTORS_REGEX.test(combined)) continue;
    if (mainContent && isAncestorOrSelf(el, mainContent)) continue;
    if (isFootnoteContainer(doc, el)) continue;

    toRemove.push(el);
  }

  for (const el of toRemove) {
    if (el.parentNode) {
      if (debug) removed.push({ step: 'removePartial', tag: el.tagName, class: el.className });
      el.parentNode.removeChild(el);
    }
  }

  return removed;
}

function isInsideCodeBlock(el) {
  let parent = el.parentElement;
  while (parent) {
    const tag = parent.tagName.toLowerCase();
    if (tag === 'code' || tag === 'pre') return true;
    parent = parent.parentElement;
  }
  return false;
}

function isFootnoteContainer(doc, el) {
  for (const sel of FOOTNOTE_SELECTORS) {
    try {
      const matches = doc.querySelectorAll(sel);
      for (const m of matches) {
        if (m === el) return true;
      }
    } catch (e) {}
  }
  return false;
}
