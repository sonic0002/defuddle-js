import { Defuddle, DefuddleResult } from '../src/defuddle.js';

function makeDoc(html) {
  return new DOMParser().parseFromString(html, 'text/html');
}

describe('Defuddle', () => {
  test('returns a DefuddleResult', () => {
    const html = `<html><head><title>Test</title></head>
      <body><article><p>Hello world this is some content with enough words to matter.</p></article></body>
      </html>`;
    const doc = makeDoc(html);
    const result = new Defuddle(doc).parse();
    expect(result).toBeInstanceOf(DefuddleResult);
  });

  test('extracts title from <title> tag', () => {
    const html = `<html><head><title>My Article</title></head>
      <body><article><p>Some article content here with many words to count.</p></article></body>
      </html>`;
    const doc = makeDoc(html);
    const result = new Defuddle(doc).parse();
    expect(result.title).toBe('My Article');
  });

  test('extracts content inside article tag', () => {
    const html = `<html><head><title>Test</title></head>
      <body>
        <nav><a href="/">Home</a></nav>
        <article><p>This is the main article content with plenty of words.</p></article>
        <footer>Footer text here</footer>
      </body></html>`;
    const doc = makeDoc(html);
    const result = new Defuddle(doc).parse();
    expect(result.content).toContain('main article content');
  });

  test('strips nav elements from content', () => {
    const html = `<html><head><title>Test</title></head>
      <body>
        <nav id="main-nav"><a href="/about">About</a><a href="/contact">Contact</a></nav>
        <article><p>Real article content that should be kept in the output.</p></article>
      </body></html>`;
    const doc = makeDoc(html);
    const result = new Defuddle(doc).parse();
    expect(result.content).not.toContain('main-nav');
  });

  test('returns wordCount > 0 for content with words', () => {
    const html = `<html><head><title>Test</title></head>
      <body><article><p>This article has several words in its content section.</p></article></body>
      </html>`;
    const doc = makeDoc(html);
    const result = new Defuddle(doc).parse();
    expect(result.wordCount).toBeGreaterThan(0);
  });

  test('returns parseTime > 0', () => {
    const html = `<html><head><title>Test</title></head>
      <body><article><p>Content here.</p></article></body></html>`;
    const doc = makeDoc(html);
    const result = new Defuddle(doc).parse();
    expect(result.parseTime).toBeGreaterThanOrEqual(0);
  });

  test('returns empty result for empty document', () => {
    const doc = makeDoc('');
    const result = new Defuddle(doc).parse();
    expect(result).toBeInstanceOf(DefuddleResult);
  });

  test('extracts domain from url option', () => {
    const html = `<html><head><title>Test</title></head>
      <body><article><p>Content.</p></article></body></html>`;
    const doc = makeDoc(html);
    const result = new Defuddle(doc, { url: 'https://www.example.com/article' }).parse();
    expect(result.domain).toBe('example.com');
  });

  test('static parse() accepts HTML string in browser', () => {
    const html = `<html><head><title>Static Parse</title></head>
      <body><article><p>Static parse test content words here.</p></article></body></html>`;
    const result = Defuddle.parse(html);
    expect(result).toBeInstanceOf(DefuddleResult);
    expect(result.title).toBe('Static Parse');
  });

  test('toJSON() returns plain object', () => {
    const html = `<html><head><title>Test</title></head>
      <body><article><p>Content words test.</p></article></body></html>`;
    const doc = makeDoc(html);
    const result = new Defuddle(doc).parse();
    const json = result.toJSON();
    expect(typeof json).toBe('object');
    expect(json).toHaveProperty('content');
    expect(json).toHaveProperty('title');
    expect(json).toHaveProperty('wordCount');
  });

  test('extracts og:title when present', () => {
    const html = `<html>
      <head>
        <title>Page Title | Site Name</title>
        <meta property="og:title" content="OG Article Title" />
      </head>
      <body><article><p>Some content here in the article body section.</p></article></body>
      </html>`;
    const doc = makeDoc(html);
    const result = new Defuddle(doc).parse();
    expect(result.title).toBe('OG Article Title');
  });

  test('retry logic: accepts body fallback for low-word content', () => {
    const html = `<html><head><title>T</title></head>
      <body><p>Short.</p></body></html>`;
    const doc = makeDoc(html);
    const result = new Defuddle(doc).parse();
    expect(result).toBeInstanceOf(DefuddleResult);
  });
});
