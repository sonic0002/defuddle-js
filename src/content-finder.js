/**
 * Find the main content element in a document.
 * Ported from defuddle-php/src/Content/ContentFinder.php
 */
import { ENTRY_POINT_SELECTORS, BLOCK_ELEMENTS_SELECTOR } from './constants.js';
import { scoreElement, findBestElement } from './content-scorer.js';
import { countWords, isAncestorOrSelf } from './utils.js';

/**
 * Find the main content element in a document.
 * @param {Document} doc
 * @returns {Element|null}
 */
export function findMainContent(doc) {
  const selectorCount = ENTRY_POINT_SELECTORS.length;
  const candidates = [];

  for (let index = 0; index < selectorCount; index++) {
    const selector = ENTRY_POINT_SELECTORS[index];
    let elements;
    try {
      elements = doc.querySelectorAll(selector);
    } catch (e) {
      continue;
    }

    for (const el of elements) {
      const baseScore = (selectorCount - index) * 40;
      const contentScore = scoreElement(el);
      candidates.push({
        element: el,
        score: baseScore + contentScore,
        selectorIndex: index,
      });
    }
  }

  if (candidates.length === 0) {
    return findByScoring(doc);
  }

  // Sort by score descending
  candidates.sort((a, b) => b.score - a.score);

  const top = candidates[0];

  // If body is the only match, try table-based detection
  if (
    candidates.length === 1 &&
    top.element.tagName.toLowerCase() === 'body'
  ) {
    const tableContent = findTableBasedContent(doc);
    if (tableContent) return tableContent;
  }

  // Prefer more-specific child over generic parent
  let best = top;
  for (const child of candidates) {
    if (child === top) continue;
    if (child.selectorIndex >= best.selectorIndex) continue;
    if (!top.element.contains(child.element)) continue;

    const childWords = countWords(child.element.textContent || '');
    if (childWords <= 50) continue;

    // Don't prefer child if multiple siblings at same selector (listing page)
    const siblingsAtIndex = candidates.filter(
      c => c.selectorIndex === child.selectorIndex && top.element.contains(c.element)
    ).length;
    if (siblingsAtIndex > 1) continue;

    best = child;
  }

  return best.element;
}

/**
 * Fallback: score all block elements and return the highest-scoring one.
 * @param {Document} doc
 * @returns {Element|null}
 */
function findByScoring(doc) {
  const elements = Array.from(doc.querySelectorAll(BLOCK_ELEMENTS_SELECTOR))
    .filter(el => scoreElement(el) > 0);

  if (elements.length === 0) {
    return doc.body || null;
  }

  return elements.reduce((best, el) =>
    scoreElement(el) > scoreElement(best) ? el : best
  );
}

/**
 * For old-style table-based layouts, find the highest-scoring <td>.
 * @param {Document} doc
 * @returns {Element|null}
 */
function findTableBasedContent(doc) {
  const tables = Array.from(doc.getElementsByTagName('table'));
  const hasTableLayout = tables.some(table => {
    const width = parseInt(table.getAttribute('width') || '0');
    const cls = (table.className || '').toLowerCase();
    return width > 400 ||
      cls.includes('content') ||
      cls.includes('article') ||
      table.getAttribute('align') === 'center';
  });

  if (!hasTableLayout) return null;

  const cells = Array.from(doc.getElementsByTagName('td'));
  return findBestElement(cells);
}
