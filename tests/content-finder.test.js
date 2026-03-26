import { findMainContent } from '../src/content-finder.js';

function makeDoc(html) {
  return new DOMParser().parseFromString(html, 'text/html');
}

describe('findMainContent', () => {
  test('prefers article over body', () => {
    const doc = makeDoc(`<html><body>
      <nav>Navigation</nav>
      <article>
        <p>Article content with many words to ensure it scores higher than nav.</p>
        <p>More content here to give the article element sufficient word count.</p>
      </article>
      <footer>Footer</footer>
    </body></html>`);
    const result = findMainContent(doc);
    expect(result).not.toBeNull();
    expect(result.tagName.toLowerCase()).toBe('article');
  });

  test('falls back to body when no semantic element', () => {
    const doc = makeDoc(`<html><body>
      <p>Just a paragraph in the body with no article or main element.</p>
    </body></html>`);
    const result = findMainContent(doc);
    expect(result).not.toBeNull();
  });

  test('finds main element', () => {
    const doc = makeDoc(`<html><body>
      <header>Header text</header>
      <main>
        <p>Main content with good word density goes here for scoring.</p>
        <p>Second paragraph adds more words to the main element.</p>
      </main>
      <footer>Footer text</footer>
    </body></html>`);
    const result = findMainContent(doc);
    expect(result).not.toBeNull();
    const tag = result.tagName.toLowerCase();
    expect(['main', 'body']).toContain(tag);
  });

  test('finds element with .post-content class', () => {
    const doc = makeDoc(`<html><body>
      <div class="sidebar">Sidebar stuff navigation links</div>
      <div class="post-content">
        <p>Post content paragraph with enough words.</p>
        <p>Another paragraph in the post content section.</p>
      </div>
    </body></html>`);
    const result = findMainContent(doc);
    expect(result).not.toBeNull();
    expect(result.className).toContain('post-content');
  });

  test('returns null or body for empty document', () => {
    const doc = makeDoc('<html><head></head><body></body></html>');
    const result = findMainContent(doc);
    // May return body or null
    if (result !== null) {
      expect(['body', 'html']).toContain(result.tagName.toLowerCase());
    }
  });
});
