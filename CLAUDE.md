# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm test          # run all tests (74 tests across 9 suites)
npm run build     # bundle to dist/defuddle.umd.js (browser) and dist/defuddle.cjs.js (Node.js)
NODE_OPTIONS=--experimental-vm-modules jest tests/defuddle.test.js  # run a single test file
```

## Architecture

The package is a JavaScript content extraction library with dual browser/Node.js support.

**Entry points:**
- `src/index.js` → exports `Defuddle` and `DefuddleResult`
- `dist/defuddle.umd.js` → browser `<script>` tag (IIFE, `window.DefuddleLib`)
- `dist/defuddle.cjs.js` → Node.js `require()`

**Pipeline** (in `src/defuddle.js`):
1. Extract schema.org JSON-LD and meta tags (cached across retries)
2. Clone document; find main content via `ContentFinder`
3. Removal pipeline: small images → hidden elements → exact selectors → partial selectors → content scoring → content patterns
4. Standardize (strip attributes, remove empty elements, h1→h2, normalize nbsp)
5. Resolve relative URLs
6. Retry up to 3x with relaxed options if wordCount < 200/50/50

**Key modules:**
- `src/content-finder.js` — tries `ENTRY_POINT_SELECTORS` in priority order, scores each via `ContentScorer`, prefers specific child over parent when child has >50 words and siblings
- `src/content-scorer.js` — scores by word count + paragraph density - link density; `scoreAndRemove()` removes blocks scoring < 0
- `src/metadata.js` — cascading extraction: OG → Twitter Card → Schema.org → DOM
- `src/schema-org.js` — parses `<script type="application/ld+json">`, handles `@graph` flattening
- `src/removals/` — four removers: exact selectors, partial class/id patterns, hidden elements, content patterns (breadcrumbs, bylines, hero headers)
- `src/standardizer.js` — post-extraction cleanup
- `src/url-resolver.js` — resolves relative `href`/`src`/`srcset`/`poster`; respects `<base href>`
- `src/constants.js` — all selector lists, regex patterns, and configuration constants

## Testing

Tests use Jest 29 with `jest-environment-jsdom` (DOM available in tests via `new DOMParser()`).
ESM modules require `NODE_OPTIONS=--experimental-vm-modules` (already set in `npm test`).
`"type": "module"` is set in package.json; `build.cjs` uses `.cjs` extension to stay CommonJS.
`jest.config.js` uses `moduleNameMapper` to strip `.js` extensions for ESM resolution.

## PHP port

A PHP 7.1+ port of this library exists at `../defuddle-php/` with identical extraction logic.
