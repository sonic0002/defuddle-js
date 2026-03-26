/**
 * Metadata extraction for defuddle-js.
 * Cascading: OG → Twitter Card → Schema.org → DOM heuristics
 */
import { extractSchemaOrg, getSchemaProperty } from './schema-org.js';
import { resolveUrl } from './url-resolver.js';

const ARTICLE_TYPES = ['Article', 'NewsArticle', 'BlogPosting', 'WebPage'];
const DATE_RE = /\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\b/i;

/**
 * Collect all <meta> tags from a document.
 * @param {Document} doc
 * @returns {Array<{name:string,property:string,content:string}>}
 */
export function collectMetaTags(doc) {
  const tags = [];
  for (const meta of doc.querySelectorAll('meta')) {
    const content = meta.getAttribute('content');
    if (!content) continue;
    tags.push({
      name: meta.getAttribute('name') || null,
      property: meta.getAttribute('property') || null,
      content: decodeHtmlEntities(content),
    });
  }
  return tags;
}

/**
 * Extract all metadata from a document.
 * @param {Document} doc
 * @param {string|null} url
 * @param {Array|null} schemaOrgData
 * @param {Array} metaTags
 * @returns {object}
 */
export function extractMetadata(doc, url, schemaOrgData, metaTags) {
  const getMeta = (value, attr) => {
    for (const tag of metaTags) {
      if (tag[attr] && tag[attr].toLowerCase() === value.toLowerCase()) {
        return tag.content || null;
      }
    }
    return null;
  };

  const getSchema = (property) =>
    getSchemaProperty(schemaOrgData, ARTICLE_TYPES, property);

  const site = extractSiteName(doc, metaTags, schemaOrgData, getMeta);
  const title = extractTitle(doc, metaTags, schemaOrgData, getMeta, getSchema, site);

  return {
    title,
    description: extractDescription(metaTags, getSchema, getMeta),
    author: extractAuthor(doc, metaTags, schemaOrgData, getMeta),
    published: extractPublished(doc, metaTags, schemaOrgData, getMeta, getSchema),
    site,
    domain: extractDomain(doc, url, getMeta),
    favicon: extractFavicon(doc, url),
    image: extractImage(doc, metaTags, getSchema, getMeta),
    language: extractLanguage(doc, metaTags, getMeta),
  };
}

// ── Title ──────────────────────────────────────────────────────────────────

function extractTitle(doc, metaTags, schemaOrgData, getMeta, getSchema, siteName) {
  const raw = getMeta('og:title', 'property')
    || getMeta('twitter:title', 'name')
    || getSchema('headline')
    || getMeta('title', 'name')
    || (doc.querySelector('title') ? doc.querySelector('title').textContent.trim() : '')
    || '';
  return cleanTitle(raw, siteName);
}

function cleanTitle(title, siteName) {
  if (!title || !siteName) return title;

  const separators = ['|', ' / ', ' · ', ' – ', ' — ', ' - ', ': '];
  for (const sep of separators) {
    if (!title.includes(sep)) continue;
    const idx = title.indexOf(sep);
    const left = title.slice(0, idx).trim();
    const right = title.slice(idx + sep.length).trim();

    if (fuzzyMatch(right, siteName)) return left;
    if (fuzzyMatch(left, siteName)) return right;
  }
  return title;
}

function fuzzyMatch(a, b) {
  const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const na = norm(a), nb = norm(b);
  if (na === nb) return true;
  if (nb.length > 2 && (na.includes(nb) || nb.includes(na))) return true;
  return false;
}

// ── Description ────────────────────────────────────────────────────────────

function extractDescription(metaTags, getSchema, getMeta) {
  return getMeta('og:description', 'property')
    || getMeta('twitter:description', 'name')
    || getMeta('description', 'name')
    || getSchema('description')
    || '';
}

// ── Author ─────────────────────────────────────────────────────────────────

function extractAuthor(doc, metaTags, schemaOrgData, getMeta) {
  for (const name of ['author', 'sailthru.author', 'citation_author', 'dc.creator', 'byl']) {
    const val = getMeta(name, 'name');
    if (val) return val;
  }

  // Schema.org author
  const schemaAuthor = getSchemaAuthor(schemaOrgData);
  if (schemaAuthor) return schemaAuthor;

  // DOM selectors
  const selectors = [
    '[class*="author"]:not([class*="author-bio"])',
    '[rel="author"]',
    '[class*="byline"]',
    '[itemprop="author"]',
  ];
  for (const sel of selectors) {
    const el = doc.querySelector(sel);
    if (el) {
      const text = (el.textContent || '').trim();
      const words = text.split(/\s+/).filter(Boolean).length;
      if (text && words <= 6) return stripByPrefix(text);
    }
  }

  // "By X" near h1
  return extractBylineNearH1(doc);
}

function getSchemaAuthor(schemaOrgData) {
  if (!schemaOrgData) return '';
  for (const item of schemaOrgData) {
    if (!item || typeof item !== 'object') continue;
    const author = item.author;
    if (!author) continue;
    if (typeof author === 'string') return author;
    if (typeof author === 'object') {
      if (author.name) return String(author.name);
      if (Array.isArray(author) && author[0]?.name) return String(author[0].name);
    }
  }
  return '';
}

function extractBylineNearH1(doc) {
  const h1 = doc.querySelector('h1');
  if (!h1 || !h1.parentElement) return '';

  let checked = 0;
  for (const sibling of h1.parentElement.children) {
    if (sibling === h1) continue;
    const text = (sibling.textContent || '').trim();
    const match = text.match(/^by\s+(.+)/i);
    if (match) {
      const words = text.split(/\s+/).filter(Boolean).length;
      if (words <= 8) return match[1].trim();
    }
    if (++checked >= 5) break;
  }
  return '';
}

function stripByPrefix(text) {
  const m = text.match(/^by\s+(.+)/i);
  return m ? m[1].trim() : text;
}

// ── Published ──────────────────────────────────────────────────────────────

function extractPublished(doc, metaTags, schemaOrgData, getMeta, getSchema) {
  const raw = getMeta('article:published_time', 'property')
    || getMeta('article:published', 'property')
    || getMeta('date', 'name')
    || getMeta('citation_date', 'name')
    || getMeta('DC.date', 'name')
    || getMeta('pubdate', 'name')
    || null;

  if (raw) return normalizeDate(raw);

  const schemaDate = getSchema('datePublished');
  if (schemaDate) return normalizeDate(String(schemaDate));

  // <time datetime>
  const timeEl = doc.querySelector('time[datetime]');
  if (timeEl) {
    const dt = timeEl.getAttribute('datetime');
    if (dt) return normalizeDate(dt);
  }

  // Natural language dates in meta content
  for (const tag of metaTags) {
    if (tag.content && DATE_RE.test(tag.content)) {
      const parsed = parseNaturalDate(tag.content);
      if (parsed) return parsed;
    }
  }

  return '';
}

function normalizeDate(raw) {
  raw = raw.trim();
  if (!raw) return '';

  // Already ISO-ish
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
    try {
      return new Date(raw).toISOString();
    } catch (e) {
      return raw;
    }
  }

  return parseNaturalDate(raw) || raw;
}

function parseNaturalDate(input) {
  input = input.trim();
  const d = new Date(input);
  if (!isNaN(d.getTime()) && d.getFullYear() > 1900) {
    return d.toISOString();
  }
  return null;
}

// ── Image ──────────────────────────────────────────────────────────────────

function extractImage(doc, metaTags, getSchema, getMeta) {
  const url = getMeta('og:image', 'property')
    || getMeta('og:image:url', 'property')
    || getMeta('twitter:image', 'name')
    || getMeta('twitter:image:src', 'name')
    || null;
  if (url) return url;

  const schemaImage = getSchema('image');
  if (schemaImage) {
    if (typeof schemaImage === 'string') return schemaImage;
    if (schemaImage.url) return String(schemaImage.url);
  }

  // First large image in body
  const imgs = doc.querySelectorAll('body img[src]');
  for (const img of imgs) {
    const w = parseInt(img.getAttribute('width') || '0');
    const h = parseInt(img.getAttribute('height') || '0');
    if ((w >= 200 && h >= 100) || (!w && !h)) {
      return img.getAttribute('src') || '';
    }
  }

  return '';
}

// ── Site name ──────────────────────────────────────────────────────────────

function extractSiteName(doc, metaTags, schemaOrgData, getMeta) {
  const og = getMeta('og:site_name', 'property');
  if (og) return og;

  const publisher = getSchemaProperty(schemaOrgData, ARTICLE_TYPES, 'publisher');
  if (publisher) {
    if (typeof publisher === 'string') return publisher;
    if (publisher.name) return String(publisher.name);
  }

  // Fallback from <title> using separators
  const titleEl = doc.querySelector('title');
  if (titleEl) {
    const title = titleEl.textContent || '';
    for (const sep of ['|', ' / ', ' · ', ' – ', ' — ']) {
      if (title.includes(sep)) {
        const parts = title.split(sep);
        const last = parts[parts.length - 1].trim();
        if (last && last.split(/\s+/).length <= 4) return last;
      }
    }
  }

  return '';
}

// ── Domain ─────────────────────────────────────────────────────────────────

function extractDomain(doc, url, getMeta) {
  let pageUrl = url;

  if (!pageUrl) {
    pageUrl = getMeta('og:url', 'property');
  }
  if (!pageUrl) {
    const canonical = doc.querySelector('link[rel="canonical"][href]');
    if (canonical) pageUrl = canonical.getAttribute('href');
  }

  if (!pageUrl) return '';

  try {
    let host = new URL(pageUrl).hostname;
    if (host.startsWith('www.')) host = host.slice(4);
    return host;
  } catch (e) {
    return '';
  }
}

// ── Favicon ────────────────────────────────────────────────────────────────

function extractFavicon(doc, url) {
  for (const rel of ['shortcut icon', 'icon']) {
    const el = doc.querySelector(`link[rel="${rel}"][href]`);
    if (el) {
      const href = el.getAttribute('href');
      if (href) return url ? resolveUrl(href, url) : href;
    }
  }

  if (url) {
    try {
      const u = new URL(url);
      return u.origin + '/favicon.ico';
    } catch (e) {}
  }

  return '';
}

// ── Language ───────────────────────────────────────────────────────────────

function extractLanguage(doc, metaTags, getMeta) {
  const htmlEl = doc.documentElement;
  if (htmlEl && htmlEl.getAttribute('lang')) {
    return htmlEl.getAttribute('lang');
  }

  const locale = getMeta('og:locale', 'property');
  if (locale) return locale.replace('_', '-');

  const contentLang = doc.querySelector('meta[http-equiv="Content-Language"]');
  if (contentLang) return contentLang.getAttribute('content') || '';

  return '';
}

// ── Helpers ────────────────────────────────────────────────────────────────

function decodeHtmlEntities(text) {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'");
}
