/**
 * Defuddle - extract main content and metadata from HTML pages.
 * Works in browser (via <script> tag) and Node.js.
 *
 * Browser usage:
 *   const result = new Defuddle(document).parse();
 *   // or with an HTML string:
 *   const doc = new DOMParser().parseFromString(html, 'text/html');
 *   const result = new Defuddle(doc, { url: 'https://example.com' }).parse();
 *
 * Node.js usage (with linkedom or jsdom):
 *   import { parseHTML } from 'linkedom';
 *   const { document } = parseHTML(html);
 *   const result = new Defuddle(document, { url }).parse();
 */
import { extractSchemaOrg } from './schema-org.js';
import { collectMetaTags, extractMetadata } from './metadata.js';
import { findMainContent } from './content-finder.js';
import { scoreAndRemove } from './content-scorer.js';
import { removeHiddenElements } from './removals/hidden.js';
import { removeExact, removePartial } from './removals/selector-remover.js';
import { removeSmallImages } from './removals/small-images.js';
import { removeByContentPattern } from './removals/content-patterns.js';
import { resolveUrls } from './url-resolver.js';
import { standardize } from './standardizer.js';
import { countHtmlWords } from './utils.js';

export class Defuddle {
  /**
   * @param {Document} doc  A parsed DOM Document
   * @param {object} [options]
   * @param {string} [options.url]  Page URL for relative URL resolution and domain extraction
   * @param {boolean} [options.debug]
   */
  constructor(doc, options = {}) {
    this.doc = doc;
    this.url = options.url || null;
    this.options = options;
    this._schemaOrgData = undefined;
    this._metaTags = undefined;
    this._metadata = undefined;
  }

  /**
   * Parse the document and return a DefuddleResult.
   * @param {object} [opts]  Override default options for this parse call
   * @returns {DefuddleResult}
   */
  parse(opts = {}) {
    const options = { ...this.options, ...opts };

    // First pass
    let result = this._parseInternal(options);

    // Retry 1: too little content → disable partial selectors
    if (result.wordCount < 200) {
      const retry = this._parseInternal({ ...options, removePartialSelectors: false });
      if (retry.wordCount > result.wordCount * 2) result = retry;
    }

    // Retry 2: still too little → disable hidden removal
    if (result.wordCount < 50) {
      const retry = this._parseInternal({ ...options, removeHidden: false });
      if (retry.wordCount > result.wordCount * 2) result = retry;
    }

    // Retry 3: index/listing page → disable scoring and patterns
    if (result.wordCount < 50) {
      const retry = this._parseInternal({
        ...options,
        scoreContent: false,
        removePartialSelectors: false,
        removeContentPatterns: false,
      });
      if (retry.wordCount > result.wordCount) result = retry;
    }

    return result;
  }

  /**
   * Internal parse — clones the document for each attempt.
   * @private
   */
  _parseInternal(opts = {}) {
    const startTime = Date.now();

    const {
      removeExactSelectors = true,
      removePartialSelectors = true,
      removeHidden = true,
      removeSmallImages: doSmallImages = true,
      scoreContent = true,
      removeContentPatterns = true,
      standardizeContent = true,
      debug = false,
    } = opts;

    const doc = this.doc;
    if (!doc || !doc.documentElement) {
      return this._emptyResult(startTime);
    }

    // Cache schema, meta tags, metadata (shared across retries)
    if (this._schemaOrgData === undefined) {
      this._schemaOrgData = extractSchemaOrg(doc);
    }
    if (this._metaTags === undefined) {
      this._metaTags = collectMetaTags(doc);
    }
    if (this._metadata === undefined) {
      this._metadata = extractMetadata(doc, this.url, this._schemaOrgData, this._metaTags);
    }

    // Clone document for destructive processing
    const clone = doc.cloneNode(true);

    // Find main content
    let mainContent = null;
    if (opts.contentSelector) {
      try {
        mainContent = clone.querySelector(opts.contentSelector);
      } catch (e) {}
    }
    if (!mainContent) {
      mainContent = findMainContent(clone);
    }
    if (!mainContent) {
      return this._buildResult(clone.body ? clone.body.innerHTML : '', startTime);
    }

    // Removal pipeline
    if (doSmallImages) removeSmallImages(clone, debug);
    if (removeHidden) removeHiddenElements(clone, debug);
    if (removeExactSelectors) removeExact(clone, mainContent, debug);
    if (removePartialSelectors) removePartial(clone, mainContent, debug);
    if (scoreContent) scoreAndRemove(clone, mainContent, debug);
    if (removeContentPatterns) removeByContentPattern(mainContent, debug, this.url || '');

    // Standardize
    if (standardizeContent) standardize(mainContent);

    // Resolve URLs
    if (this.url) resolveUrls(mainContent, clone, this.url);

    return this._buildResult(mainContent.outerHTML, startTime);
  }

  _buildResult(content, startTime) {
    const meta = this._metadata || {};
    return new DefuddleResult({
      content,
      ...meta,
      schemaOrgData: this._schemaOrgData || null,
      metaTags: this._metaTags || [],
      wordCount: countHtmlWords(content),
      parseTime: Date.now() - startTime,
    });
  }

  _emptyResult(startTime) {
    let domain = '';
    if (this.url) {
      try {
        let host = new URL(this.url).hostname;
        if (host.startsWith('www.')) host = host.slice(4);
        domain = host;
      } catch (e) {}
    }
    return new DefuddleResult({
      content: '', title: '', description: '', author: '', published: '',
      site: '', domain, favicon: '', image: '', language: '',
      schemaOrgData: null, metaTags: [],
      wordCount: 0, parseTime: Date.now() - startTime,
    });
  }

  /**
   * Convenience static method: parse an HTML string.
   * In browser: uses DOMParser automatically.
   * In Node.js: requires passing a `parseHtml` function that returns a Document.
   *
   * @param {string|Document} input  HTML string or existing Document
   * @param {object} [options]
   * @param {string} [options.url]
   * @param {Function} [options.parseHtml]  Custom HTML parser: (html) => Document
   * @returns {DefuddleResult}
   */
  static parse(input, options = {}) {
    let doc;

    if (typeof input === 'string') {
      if (options.parseHtml) {
        doc = options.parseHtml(input);
      } else if (typeof DOMParser !== 'undefined') {
        // Browser environment
        doc = new DOMParser().parseFromString(input, 'text/html');
      } else {
        throw new Error(
          'Defuddle.parse() requires a DOM environment. ' +
          'In Node.js, pass a parseHtml function: ' +
          'Defuddle.parse(html, { parseHtml: html => require("linkedom").parseHTML(html).document })'
        );
      }
    } else {
      doc = input;
    }

    return new Defuddle(doc, options).parse();
  }
}

/**
 * Result object returned by Defuddle.parse().
 */
export class DefuddleResult {
  constructor(data) {
    this.content = data.content || '';
    this.title = data.title || '';
    this.description = data.description || '';
    this.author = data.author || '';
    this.published = data.published || '';
    this.site = data.site || '';
    this.domain = data.domain || '';
    this.favicon = data.favicon || '';
    this.image = data.image || '';
    this.language = data.language || '';
    this.wordCount = data.wordCount || 0;
    this.parseTime = data.parseTime || 0;
    this.schemaOrgData = data.schemaOrgData || null;
    this.metaTags = data.metaTags || [];
  }

  toJSON() {
    return {
      content: this.content,
      title: this.title,
      description: this.description,
      author: this.author,
      published: this.published,
      site: this.site,
      domain: this.domain,
      favicon: this.favicon,
      image: this.image,
      language: this.language,
      wordCount: this.wordCount,
      parseTime: this.parseTime,
      schemaOrgData: this.schemaOrgData,
      metaTags: this.metaTags,
    };
  }
}
