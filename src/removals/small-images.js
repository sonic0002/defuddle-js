/**
 * Remove images smaller than MIN_IMAGE_DIMENSION.
 */
import { MIN_IMAGE_DIMENSION } from '../constants.js';

/**
 * @param {Document} doc
 * @param {boolean} debug
 * @returns {number} count removed
 */
export function removeSmallImages(doc, debug = false) {
  const toRemove = [];

  for (const img of doc.querySelectorAll('img, svg')) {
    const [w, h] = getDimensions(img);
    if ((w !== null && w < MIN_IMAGE_DIMENSION) || (h !== null && h < MIN_IMAGE_DIMENSION)) {
      toRemove.push(img);
    }
  }

  for (const img of toRemove) {
    if (img.parentNode) img.parentNode.removeChild(img);
  }

  return toRemove.length;
}

function getDimensions(el) {
  let w = null, h = null;

  const wAttr = el.getAttribute('width');
  const hAttr = el.getAttribute('height');
  if (wAttr && /^\d+$/.test(wAttr)) w = parseInt(wAttr);
  if (hAttr && /^\d+$/.test(hAttr)) h = parseInt(hAttr);

  const style = el.getAttribute('style') || '';
  if (style) {
    const wm = style.match(/\bwidth\s*:\s*(\d+)px/i);
    const hm = style.match(/\bheight\s*:\s*(\d+)px/i);
    if (wm) w = parseInt(wm[1]);
    if (hm) h = parseInt(hm[1]);
  }

  return [w, h];
}
