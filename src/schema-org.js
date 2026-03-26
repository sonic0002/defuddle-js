/**
 * Schema.org JSON-LD extractor for defuddle-js.
 */

/**
 * Extract Schema.org JSON-LD data from a document.
 * @param {Document} doc
 * @returns {Array|null}
 */
export function extractSchemaOrg(doc) {
  const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
  if (!scripts.length) return null;

  const items = [];

  for (const script of scripts) {
    const content = script.textContent || '';
    if (!content.trim()) continue;

    const parsed = parseJsonLd(content);
    if (!parsed) continue;

    if (parsed['@graph'] && Array.isArray(parsed['@graph'])) {
      parsed['@graph'].forEach(item => items.push(decodeStrings(item)));
    } else if (Array.isArray(parsed)) {
      parsed.forEach(item => items.push(decodeStrings(item)));
    } else {
      items.push(decodeStrings(parsed));
    }
  }

  return items.length > 0 ? items : null;
}

/**
 * Parse a JSON-LD string, stripping comments and CDATA wrappers.
 * @param {string} content
 * @returns {object|null}
 */
function parseJsonLd(content) {
  // Strip block comments /* ... */
  content = content.replace(/\/\*[\s\S]*?\*\//g, '');
  // Strip line comments // ...
  content = content.replace(/^\s*\/\/.*$/gm, '');
  // Strip CDATA wrappers
  content = content.replace(/^\s*\/\/<!\[CDATA\[|\]\]>\/\/\s*$/gm, '');
  content = content.replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1');
  content = content.trim();

  if (!content) return null;

  try {
    return JSON.parse(content);
  } catch (e) {
    return null;
  }
}

/**
 * Recursively decode HTML entities in all string values.
 * @param {any} item
 * @returns {any}
 */
function decodeStrings(item) {
  if (typeof item === 'string') {
    return item
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'");
  }
  if (Array.isArray(item)) return item.map(decodeStrings);
  if (item && typeof item === 'object') {
    const result = {};
    for (const [key, val] of Object.entries(item)) {
      result[key] = decodeStrings(val);
    }
    return result;
  }
  return item;
}

/**
 * Get a property value from schema.org data using dot-notation path.
 * @param {Array|null} items
 * @param {string[]} types  @type values to match
 * @param {string} property
 * @returns {any}
 */
export function getSchemaProperty(items, types, property) {
  if (!items) return null;
  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const itemType = item['@type'] || '';
    if (types.length > 0 && !types.includes(itemType) && itemType !== '') continue;
    const val = item[property];
    if (val !== undefined && val !== null && val !== '') return val;
  }
  return null;
}
