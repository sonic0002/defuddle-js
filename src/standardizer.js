/**
 * HTML standardization for defuddle-js.
 */
import { ALLOWED_ATTRIBUTES, ALLOWED_EMPTY_TAGS } from './constants.js';

/**
 * Standardize HTML in a content element.
 * @param {Element} root
 */
export function standardize(root) {
  removeComments(root);
  normalizeNbsp(root);
  convertH1ToH2(root);
  stripAttributes(root);
  removeEmptyElements(root);
}

function removeComments(root) {
  const walker = document.createTreeWalker
    ? createTreeWalker(root)
    : null;

  // Use XPath-style traversal since createTreeWalker may not exist in all environments
  const comments = [];
  const iter = (node) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === 8 /* COMMENT_NODE */) {
        comments.push(child);
      } else if (child.childNodes && child.childNodes.length) {
        iter(child);
      }
    }
  };
  iter(root);
  for (const c of comments) {
    if (c.parentNode) c.parentNode.removeChild(c);
  }
}

function normalizeNbsp(root) {
  const iter = (node) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === 3 /* TEXT_NODE */) {
        if (child.nodeValue && child.nodeValue.includes('\u00A0')) {
          child.nodeValue = child.nodeValue.replace(/\u00A0/g, ' ');
        }
      } else if (child.childNodes && child.childNodes.length) {
        iter(child);
      }
    }
  };
  iter(root);
}

function convertH1ToH2(root) {
  const h1s = Array.from(root.querySelectorAll('h1'));
  for (const h1 of h1s) {
    const h2 = root.ownerDocument
      ? root.ownerDocument.createElement('h2')
      : h1.cloneNode(false);
    h2.innerHTML = h1.innerHTML;
    // Copy attributes
    for (const attr of Array.from(h1.attributes)) {
      h2.setAttribute(attr.name, attr.value);
    }
    if (h1.parentNode) h1.parentNode.replaceChild(h2, h1);
  }
}

function stripAttributes(root) {
  for (const el of root.querySelectorAll('*')) {
    const toRemove = [];
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('aria-')) continue;
      if (ALLOWED_ATTRIBUTES.has(name)) continue;
      // Keep footnote-related id attributes
      if (name === 'id') {
        const id = (attr.value || '').toLowerCase();
        if (id.startsWith('fn') || id.startsWith('ref') || id.startsWith('footnote')) continue;
      }
      toRemove.push(attr.name);
    }
    for (const name of toRemove) el.removeAttribute(name);
  }
}

function removeEmptyElements(root) {
  const emptyTags = ['p', 'div', 'span', 'section', 'aside', 'li'];
  let changed = true;
  while (changed) {
    changed = false;
    for (const tag of emptyTags) {
      for (const el of Array.from(root.getElementsByTagName(tag))) {
        if (el === root) continue;
        if (ALLOWED_EMPTY_TAGS.has(tag)) continue;
        if (isEffectivelyEmpty(el)) {
          if (el.parentNode) {
            el.parentNode.removeChild(el);
            changed = true;
          }
        }
      }
    }
  }
}

function isEffectivelyEmpty(el) {
  if ((el.textContent || '').trim()) return false;
  const MEDIA = ['img', 'video', 'audio', 'iframe', 'svg', 'picture', 'canvas'];
  return !MEDIA.some(tag => el.getElementsByTagName(tag).length > 0);
}

function createTreeWalker(root) {
  return null; // placeholder — we use our own traversal above
}
