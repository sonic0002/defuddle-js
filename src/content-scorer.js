/**
 * Content scoring algorithm for defuddle-js.
 * Ported from defuddle/src/removals/scoring.ts and defuddle-php.
 */
import { CONTENT_INDICATORS, NAV_INDICATORS, SOCIAL_MEDIA_PATTERNS } from './constants.js';
import { countWords, getClassId, isAncestorOrSelf } from './utils.js';

/**
 * Score an element as a potential content container.
 * Higher = more likely to be main content.
 * @param {Element} el
 * @returns {number}
 */
export function scoreElement(el) {
  const text = el.textContent || '';
  const words = countWords(text);
  let score = words;

  // Paragraphs are a strong positive signal
  score += el.getElementsByTagName('p').length * 10;

  // Commas suggest prose
  score += (text.match(/,/g) || []).length;

  // Content-indicating class/id names
  const classId = getClassId(el).toLowerCase();
  for (const indicator of CONTENT_INDICATORS) {
    if (classId.includes(indicator)) {
      score += 15;
      break;
    }
  }

  // Link density penalty
  const linkDensity = getLinkDensity(el);
  score *= Math.max(0.5, 1 - linkDensity);

  return score;
}

/**
 * Score an element as a potential non-content block.
 * Returns a score where < 0 means the element should be removed.
 * @param {Element} el
 * @returns {number}
 */
export function scoreNonContentBlock(el) {
  let score = 0;
  const classId = getClassId(el).toLowerCase();

  // Navigation indicator penalty
  for (const indicator of NAV_INDICATORS) {
    if (classId.includes(indicator)) score -= 10;
  }

  // High link density
  if (getLinkDensity(el) > 0.5) score -= 15;

  // Social media profile links
  if (hasSocialMediaLinks(el)) score -= 15;

  // Short author+date byline
  if (isAuthorDateByline(el)) score -= 10;

  // Card grid (listing page pattern)
  if (isCardGrid(el)) score -= 15;

  return score;
}

/**
 * Score all block elements and remove those with score < 0.
 * Protects mainContent and its ancestors.
 * @param {Document} doc
 * @param {Element} mainContent
 * @param {boolean} debug
 * @returns {Array}
 */
export function scoreAndRemove(doc, mainContent, debug = false) {
  const removed = [];
  const body = doc.body || doc.documentElement;
  if (!body) return removed;

  const tags = ['div', 'section', 'article', 'main', 'aside', 'header', 'footer', 'nav'];
  const candidates = [];
  for (const tag of tags) {
    candidates.push(...Array.from(body.getElementsByTagName(tag)));
  }

  const toRemove = [];
  for (const el of candidates) {
    if (isAncestorOrSelf(el, mainContent)) continue;
    const score = scoreNonContentBlock(el);
    if (score < 0) {
      toRemove.push(el);
      if (debug) {
        removed.push({ step: 'scoreAndRemove', score, tag: el.tagName, class: el.className });
      }
    }
  }

  for (const el of toRemove) {
    if (el.parentNode) el.parentNode.removeChild(el);
  }

  return removed;
}

/**
 * Find the highest-scoring element from a list.
 * @param {Element[]} elements
 * @returns {Element|null}
 */
export function findBestElement(elements) {
  let best = null;
  let bestScore = -Infinity;
  for (const el of elements) {
    const score = scoreElement(el);
    if (score > bestScore) {
      bestScore = score;
      best = el;
    }
  }
  return best;
}

/**
 * Calculate link density of an element (link text / total text).
 * @param {Element} el
 * @returns {number} 0.0 to 1.0
 */
export function getLinkDensity(el) {
  const totalText = (el.textContent || '').trim().length;
  if (totalText === 0) return 0;

  let linkText = 0;
  for (const a of el.getElementsByTagName('a')) {
    linkText += (a.textContent || '').trim().length;
  }

  return Math.min(1, linkText / totalText);
}

/**
 * Detect if an element looks like a card grid (listing page).
 * 3+ headings, 2+ images, low prose per heading.
 * @param {Element} el
 * @returns {boolean}
 */
export function isCardGrid(el) {
  const headings = el.querySelectorAll('h2,h3,h4').length;
  if (headings < 3) return false;

  const images = el.getElementsByTagName('img').length;
  if (images < 2) return false;

  const words = countWords(el.textContent || '');
  if (words >= 500) return false;

  return headings > 0 && (words / headings) < 20;
}

/**
 * Detect if element is a short author+date byline (<15 words).
 * @param {Element} el
 * @returns {boolean}
 */
export function isAuthorDateByline(el) {
  const text = (el.textContent || '').trim();
  const words = countWords(text);
  if (words >= 15) return false;

  const hasDate = /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}|\d{4}|\b\d{1,2}\/\d{1,2}/i.test(text);
  const hasByline = /^by\s+/i.test(text);

  return hasDate || hasByline;
}

/**
 * Check if element contains social media profile links.
 * @param {Element} el
 * @returns {boolean}
 */
export function hasSocialMediaLinks(el) {
  const links = Array.from(el.getElementsByTagName('a'));
  if (links.length === 0) return false;

  const socialLinks = links.filter(a => {
    const href = (a.getAttribute('href') || '').toLowerCase();
    return SOCIAL_MEDIA_PATTERNS.some(p => href.includes(p));
  });

  return socialLinks.length > 0 && socialLinks.length / links.length > 0.5;
}
