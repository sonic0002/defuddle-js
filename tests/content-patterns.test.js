import { removeByContentPattern } from '../src/removals/content-patterns.js';

function makeDoc(html) {
  return new DOMParser().parseFromString(html, 'text/html');
}

describe('removeByContentPattern', () => {
  test('removes hero header with time element and heading', () => {
    const doc = makeDoc(`<html><body>
      <article>
        <div class="hero">
          <h1>Article Title</h1>
          <time datetime="2024-01-15">January 15, 2024</time>
        </div>
        <p>This is the main body text of the article with substantial content to ensure there are enough words in the body so that the article word count is sufficiently high for the test to work properly.</p>
        <p>Another paragraph of actual article content to fill out the word count.</p>
        <p>Yet another paragraph to ensure sufficient words exist in the main body.</p>
      </article>
    </body></html>`);
    const root = doc.querySelector('article');
    removeByContentPattern(root, false, '');
    // Hero header with time + heading and few prose words should be removed
    expect(root.querySelector('time')).toBeNull();
  });

  test('removes breadcrumb nav list', () => {
    const doc = makeDoc(`<html><body>
      <article>
        <nav>
          <ul>
            <li><a href="/">Home</a></li>
            <li><a href="/blog">Blog</a></li>
            <li><a href="/blog/post">Post</a></li>
          </ul>
        </nav>
        <p>Article content that is long enough. More words here to ensure we pass the threshold for breadcrumb detection near the top of the content.</p>
        <p>Additional content to have enough words overall.</p>
      </article>
    </body></html>`);
    const root = doc.querySelector('article');
    removeByContentPattern(root, false, '');
    // Breadcrumb nav list should be removed
    const nav = root.querySelector('nav');
    if (nav) {
      expect(nav.querySelector('ul')).toBeNull();
    }
  });

  test('removes author byline starting with "By"', () => {
    const doc = makeDoc(`<html><body>
      <article>
        <p class="byline">By John Smith</p>
        <p>Article content paragraph with many words to ensure there is enough text in the article for the byline to be detected near the top of the content.</p>
        <p>Another paragraph of article content to fill out the word count further.</p>
      </article>
    </body></html>`);
    const root = doc.querySelector('article');
    removeByContentPattern(root, false, '');
    // Byline "By John Smith" (3 words) should be removed
    const texts = Array.from(root.querySelectorAll('*')).map(el => el.textContent.trim());
    expect(texts.some(t => t === 'By John Smith')).toBe(false);
  });

  test('removes "X min read" block', () => {
    const doc = makeDoc(`<html><body>
      <article>
        <span class="read-time">5 min read</span>
        <p>Article content with many words in the main body section of the article so there is enough text for pattern removal to work correctly.</p>
        <p>More content to ensure sufficient word count in the article body.</p>
      </article>
    </body></html>`);
    const root = doc.querySelector('article');
    removeByContentPattern(root, false, '');
    const readTimeEl = Array.from(root.querySelectorAll('*')).find(
      el => el.children.length === 0 && /\d+\s*min.*read/i.test(el.textContent)
    );
    expect(readTimeEl).toBeUndefined();
  });

  test('removes boilerplate "Originally published in" sentence', () => {
    const doc = makeDoc(`<html><body>
      <article>
        <p>Article body content with many words and sentences to ensure sufficient text.</p>
        <p>More article content here to ensure sufficient word count in the body.</p>
        <p>Even more words to fill up the article content for testing purposes.</p>
        <p>Additional paragraph to ensure the article has enough words overall.</p>
        <p>Originally published in The Daily Times newspaper.</p>
      </article>
    </body></html>`);
    const root = doc.querySelector('article');
    removeByContentPattern(root, false, '');
    const texts = Array.from(root.querySelectorAll('p')).map(p => p.textContent.trim());
    expect(texts.some(t => t.startsWith('Originally published'))).toBe(false);
  });
});
