import { collectMetaTags, extractMetadata } from '../src/metadata.js';
import { extractSchemaOrg } from '../src/schema-org.js';

function makeDoc(html) {
  return new DOMParser().parseFromString(html, 'text/html');
}

describe('collectMetaTags', () => {
  test('collects og:title meta tag', () => {
    const doc = makeDoc(`<html><head>
      <meta property="og:title" content="OG Title" />
    </head><body></body></html>`);
    const tags = collectMetaTags(doc);
    expect(tags.some(t => t.property === 'og:title' && t.content === 'OG Title')).toBe(true);
  });

  test('collects name-based meta tags', () => {
    const doc = makeDoc(`<html><head>
      <meta name="author" content="Jane Doe" />
    </head><body></body></html>`);
    const tags = collectMetaTags(doc);
    expect(tags.some(t => t.name === 'author' && t.content === 'Jane Doe')).toBe(true);
  });
});

describe('extractMetadata', () => {
  test('extracts title from og:title over <title>', () => {
    const doc = makeDoc(`<html>
      <head>
        <title>Page Title | Site Name</title>
        <meta property="og:title" content="Article Title" />
      </head>
      <body></body></html>`);
    const tags = collectMetaTags(doc);
    const schema = extractSchemaOrg(doc);
    const meta = extractMetadata(doc, null, schema, tags);
    expect(meta.title).toBe('Article Title');
  });

  test('cleans site name from title after pipe', () => {
    const doc = makeDoc(`<html><head><title>My Article | Example Site</title></head><body></body></html>`);
    const tags = collectMetaTags(doc);
    const schema = extractSchemaOrg(doc);
    const meta = extractMetadata(doc, null, schema, tags);
    expect(meta.title).toBe('My Article');
  });

  test('cleans site name from title after em dash', () => {
    const doc = makeDoc(`<html><head><title>My Article \u2013 Example Site</title></head><body></body></html>`);
    const tags = collectMetaTags(doc);
    const schema = extractSchemaOrg(doc);
    const meta = extractMetadata(doc, null, schema, tags);
    expect(meta.title).toBe('My Article');
  });

  test('extracts author from meta name=author', () => {
    const doc = makeDoc(`<html><head>
      <meta name="author" content="John Smith" />
    </head><body></body></html>`);
    const tags = collectMetaTags(doc);
    const schema = extractSchemaOrg(doc);
    const meta = extractMetadata(doc, null, schema, tags);
    expect(meta.author).toBe('John Smith');
  });

  test('extracts og:description', () => {
    const doc = makeDoc(`<html><head>
      <meta property="og:description" content="Article description here" />
    </head><body></body></html>`);
    const tags = collectMetaTags(doc);
    const schema = extractSchemaOrg(doc);
    const meta = extractMetadata(doc, null, schema, tags);
    expect(meta.description).toBe('Article description here');
  });

  test('extracts og:image', () => {
    const doc = makeDoc(`<html><head>
      <meta property="og:image" content="https://example.com/image.jpg" />
    </head><body></body></html>`);
    const tags = collectMetaTags(doc);
    const schema = extractSchemaOrg(doc);
    const meta = extractMetadata(doc, null, schema, tags);
    expect(meta.image).toBe('https://example.com/image.jpg');
  });

  test('extracts favicon from link[rel=icon]', () => {
    const doc = makeDoc(`<html><head>
      <link rel="icon" href="/favicon.ico" />
    </head><body></body></html>`);
    const tags = collectMetaTags(doc);
    const schema = extractSchemaOrg(doc);
    const meta = extractMetadata(doc, null, schema, tags);
    expect(meta.favicon).toContain('favicon');
  });

  test('extracts language from html[lang]', () => {
    const doc = makeDoc(`<html lang="en-US"><head></head><body></body></html>`);
    const tags = collectMetaTags(doc);
    const schema = extractSchemaOrg(doc);
    const meta = extractMetadata(doc, null, schema, tags);
    expect(meta.language).toBe('en-US');
  });

  test('converts og:locale underscore to hyphen', () => {
    const doc = makeDoc(`<html><head>
      <meta property="og:locale" content="fr_FR" />
    </head><body></body></html>`);
    const tags = collectMetaTags(doc);
    const schema = extractSchemaOrg(doc);
    const meta = extractMetadata(doc, null, schema, tags);
    expect(meta.language).toBe('fr-FR');
  });

  test('extracts domain from url, stripping www', () => {
    const doc = makeDoc(`<html><head></head><body></body></html>`);
    const tags = collectMetaTags(doc);
    const schema = extractSchemaOrg(doc);
    const meta = extractMetadata(doc, 'https://www.example.com/article', schema, tags);
    expect(meta.domain).toBe('example.com');
  });

  test('extracts published from article:published_time', () => {
    const doc = makeDoc(`<html><head>
      <meta property="article:published_time" content="2024-03-15T10:00:00Z" />
    </head><body></body></html>`);
    const tags = collectMetaTags(doc);
    const schema = extractSchemaOrg(doc);
    const meta = extractMetadata(doc, null, schema, tags);
    expect(meta.published).toContain('2024-03-15');
  });
});
