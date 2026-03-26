import { resolveUrls } from '../src/url-resolver.js';

function makeDoc(html) {
  return new DOMParser().parseFromString(html, 'text/html');
}

describe('resolveUrls', () => {
  test('resolves relative href to absolute', () => {
    const doc = makeDoc(`<html><body>
      <div id="content"><a href="/about">About</a></div>
    </body></html>`);
    const root = doc.querySelector('#content');
    resolveUrls(root, doc, 'https://example.com/blog/post');
    expect(doc.querySelector('a').getAttribute('href')).toBe('https://example.com/about');
  });

  test('leaves absolute href unchanged', () => {
    const doc = makeDoc(`<html><body>
      <div id="content"><a href="https://other.com/page">External</a></div>
    </body></html>`);
    const root = doc.querySelector('#content');
    resolveUrls(root, doc, 'https://example.com/');
    expect(doc.querySelector('a').getAttribute('href')).toBe('https://other.com/page');
  });

  test('resolves relative img src', () => {
    const doc = makeDoc(`<html><body>
      <div id="content"><img src="images/photo.jpg" alt="Photo" /></div>
    </body></html>`);
    const root = doc.querySelector('#content');
    resolveUrls(root, doc, 'https://example.com/blog/post/');
    expect(doc.querySelector('img').getAttribute('src')).toBe('https://example.com/blog/post/images/photo.jpg');
  });

  test('resolves srcset with multiple entries', () => {
    const doc = makeDoc(`<html><body>
      <div id="content"><img src="photo.jpg" srcset="photo-400.jpg 400w, photo-800.jpg 800w" alt="Photo" /></div>
    </body></html>`);
    const root = doc.querySelector('#content');
    resolveUrls(root, doc, 'https://example.com/page/');
    const srcset = doc.querySelector('img').getAttribute('srcset');
    expect(srcset).toContain('https://example.com/page/photo-400.jpg');
    expect(srcset).toContain('https://example.com/page/photo-800.jpg');
  });

  test('skips javascript: hrefs', () => {
    const doc = makeDoc(`<html><body>
      <div id="content"><a href="javascript:void(0)">Click</a></div>
    </body></html>`);
    const root = doc.querySelector('#content');
    resolveUrls(root, doc, 'https://example.com/');
    expect(doc.querySelector('a').getAttribute('href')).toBe('javascript:void(0)');
  });

  test('skips data: URIs', () => {
    const doc = makeDoc(`<html><body>
      <div id="content"><img src="data:image/png;base64,abc123" alt="Inline" /></div>
    </body></html>`);
    const root = doc.querySelector('#content');
    resolveUrls(root, doc, 'https://example.com/');
    expect(doc.querySelector('img').getAttribute('src')).toBe('data:image/png;base64,abc123');
  });

  test('skips fragment-only hrefs', () => {
    const doc = makeDoc(`<html><body>
      <div id="content"><a href="#section-1">Skip to section</a></div>
    </body></html>`);
    const root = doc.querySelector('#content');
    resolveUrls(root, doc, 'https://example.com/page');
    expect(doc.querySelector('a').getAttribute('href')).toBe('#section-1');
  });

  test('respects <base href> in document', () => {
    const doc = makeDoc(`<html><head>
      <base href="https://cdn.example.com/assets/" />
    </head><body>
      <div id="content"><img src="logo.png" alt="Logo" /></div>
    </body></html>`);
    const root = doc.querySelector('#content');
    resolveUrls(root, doc, 'https://example.com/');
    expect(doc.querySelector('img').getAttribute('src')).toBe('https://cdn.example.com/assets/logo.png');
  });

  test('resolves protocol-relative URLs', () => {
    const doc = makeDoc(`<html><body>
      <div id="content"><img src="//cdn.example.com/image.jpg" alt="CDN Image" /></div>
    </body></html>`);
    const root = doc.querySelector('#content');
    resolveUrls(root, doc, 'https://example.com/');
    expect(doc.querySelector('img').getAttribute('src')).toBe('https://cdn.example.com/image.jpg');
  });
});
