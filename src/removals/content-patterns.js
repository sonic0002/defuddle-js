/**
 * Remove content patterns: breadcrumbs, bylines, hero headers, boilerplate.
 * Ported from defuddle-php/src/Removals/ContentPatternRemover.php
 */
import { countWords } from '../utils.js';

const DATE_PATTERN = /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}/i;
const READ_TIME_PATTERN = /\d+\s*min(?:ute)?s?\s+read\b/i;
const STARTS_WITH_BY = /^by\s+\S/i;
const BOILERPLATE_PATTERNS = [
  /^This (?:article|story|piece) (?:appeared|was published|originally appeared) in\b/i,
  /^A version of this (?:article|story) (?:appeared|was published) in\b/i,
  /^Originally (?:published|appeared) (?:in|on|at)\b/i,
  /^Any re-?use permitted\b/i,
];

/**
 * Remove content patterns from the isolated content element.
 * @param {Element} root
 * @param {boolean} debug
 * @param {string} url
 * @returns {Array}
 */
export function removeByContentPattern(root, debug = false, url = '') {
  const removed = [];
  removeHeroHeader(root, debug, removed);
  removeBreadcrumbs(root, debug, removed);
  removeAuthorBylines(root, debug, removed);
  removeReadTimeBlocks(root, debug, removed);
  removeBoilerplateSentences(root, debug, removed);
  removeTrailingThinSections(root, debug, removed);
  return removed;
}

function removeHeroHeader(root, debug, removed) {
  const timeNodes = Array.from(root.querySelectorAll('time'));
  for (const time of timeNodes) {
    const textBefore = getTextBefore(root, time);
    if (textBefore.length > 400) continue;

    let container = time.parentElement;
    let depth = 0;
    while (container && container !== root && depth < 4) {
      const headings = container.querySelectorAll('h1,h2,h3').length;
      if (headings > 0) {
        const proseWords = countProseWords(container);
        if (proseWords < 30) {
          safeRemove(container, root, debug, removed, 'removeHeroHeader');
          break;
        }
      }
      container = container.parentElement;
      depth++;
    }
  }
}

function removeBreadcrumbs(root, debug, removed) {
  for (const tag of ['ul', 'ol', 'nav']) {
    for (const list of Array.from(root.querySelectorAll(tag))) {
      const textBefore = getTextBefore(root, list);
      if (textBefore.length > 600) continue;
      if (isBreadcrumbList(list)) {
        safeRemove(list, root, debug, removed, 'removeBreadcrumbs');
      }
    }
  }

  for (const el of Array.from(root.querySelectorAll('[aria-label*="breadcrumb"],[class*="breadcrumb"]'))) {
    safeRemove(el, root, debug, removed, 'removeBreadcrumbs');
  }
}

function isBreadcrumbList(list) {
  const children = Array.from(list.children).filter(
    el => ['li', 'a'].includes(el.tagName.toLowerCase())
  );
  if (children.length < 2 || children.length > 8) return false;

  const linkOnly = children.filter(item => {
    const text = (item.textContent || '').trim();
    const words = countWords(text);
    if (words > 4) return false;
    return item.querySelector('a') !== null || item.tagName.toLowerCase() === 'a';
  });

  return linkOnly.length >= children.length * 0.5;
}

function removeAuthorBylines(root, debug, removed) {
  const candidates = Array.from(root.querySelectorAll('*:not(p *)'));
  for (const el of candidates) {
    const textBefore = getTextBefore(root, el);
    if (textBefore.length > 600) continue;

    const text = (el.textContent || '').trim();
    const words = countWords(text);
    if (words < 2 || words > 15) continue;

    if (STARTS_WITH_BY.test(text)) {
      safeRemove(el, root, debug, removed, 'removeAuthorBylines');
    }
  }
}

function removeReadTimeBlocks(root, debug, removed) {
  // Leaf elements near top
  for (const el of Array.from(root.querySelectorAll('*'))) {
    if (el.children.length > 0) continue; // leaf elements only
    const textBefore = getTextBefore(root, el);
    if (textBefore.length > 400) continue;

    const text = (el.textContent || '').trim();
    if (countWords(text) > 10) continue;

    if (READ_TIME_PATTERN.test(text)) {
      safeRemove(el, root, debug, removed, 'removeReadTimeBlocks');
    }
  }
}

function removeBoilerplateSentences(root, debug, removed) {
  for (const p of Array.from(root.querySelectorAll('p'))) {
    const text = (p.textContent || '').trim();
    for (const pattern of BOILERPLATE_PATTERNS) {
      if (pattern.test(text)) {
        safeRemove(p, root, debug, removed, 'removeBoilerplateSentences');
        break;
      }
    }
  }
}

function removeTrailingThinSections(root, debug, removed) {
  const totalWords = countWords(root.textContent || '');
  if (totalWords < 100) return;

  const threshold = totalWords * 0.15;
  const children = Array.from(root.children);
  const lastChildren = children.slice(-3);

  for (const child of lastChildren.reverse()) {
    const tag = child.tagName.toLowerCase();
    if (!['div', 'section', 'aside'].includes(tag)) continue;

    const words = countWords(child.textContent || '');
    if (words < threshold && child.querySelectorAll('h2,h3,h4').length > 0) {
      safeRemove(child, root, debug, removed, 'removeTrailingThinSections');
    }
  }
}

function safeRemove(el, root, debug, removed, step) {
  if (el === root || !el.parentNode) return;
  if (debug) removed.push({ step, tag: el.tagName, text: (el.textContent || '').slice(0, 80) });
  el.parentNode.removeChild(el);
}

function getTextBefore(root, target) {
  const rootText = root.textContent || '';
  const targetText = (target.textContent || '').trim().slice(0, 30);
  const pos = rootText.indexOf(targetText);
  return pos === -1 ? '' : rootText.slice(0, pos);
}

function countProseWords(el) {
  let text = '';
  for (const tag of ['p', 'li', 'dd']) {
    for (const node of el.getElementsByTagName(tag)) {
      text += ' ' + (node.textContent || '');
    }
  }
  return countWords(text);
}
