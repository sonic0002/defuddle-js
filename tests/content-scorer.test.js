import { scoreElement, scoreAndRemove } from '../src/content-scorer.js';

function makeDoc(html) {
  return new DOMParser().parseFromString(html, 'text/html');
}

describe('scoreElement', () => {
  test('scores element with paragraphs positively', () => {
    const doc = makeDoc(`<html><body>
      <article>
        <p>First paragraph has words and content for scoring.</p>
        <p>Second paragraph, more words, more commas, more content.</p>
        <p>Third paragraph with additional words.</p>
      </article>
    </body></html>`);
    const article = doc.querySelector('article');
    const score = scoreElement(article);
    expect(score).toBeGreaterThan(0);
  });

  test('penalizes high link density', () => {
    const doc = makeDoc(`<html><body>
      <div>
        <a href="/1">Link one</a>
        <a href="/2">Link two</a>
        <a href="/3">Link three</a>
        <a href="/4">Link four</a>
        <a href="/5">Link five</a>
      </div>
    </body></html>`);
    const div = doc.querySelector('div');
    const score = scoreElement(div);
    expect(score).toBeLessThan(20);
  });

  test('article with content class scores higher', () => {
    const docA = makeDoc(`<html><body>
      <div class="article-content">
        <p>Content paragraph one with words for scoring purposes.</p>
        <p>Content paragraph two adds more words to the mix.</p>
      </div>
    </body></html>`);
    const docB = makeDoc(`<html><body>
      <div class="random-class">
        <p>Content paragraph one with words for scoring purposes.</p>
        <p>Content paragraph two adds more words to the mix.</p>
      </div>
    </body></html>`);
    const scoreA = scoreElement(docA.querySelector('div'));
    const scoreB = scoreElement(docB.querySelector('div'));
    expect(scoreA).toBeGreaterThan(scoreB);
  });
});

describe('scoreAndRemove', () => {
  test('removes nav-like blocks outside main content', () => {
    const doc = makeDoc(`<html><body>
      <div class="nav-menu">
        <a href="/home">Home</a>
        <a href="/about">About</a>
        <a href="/contact">Contact</a>
      </div>
      <article>
        <p>Main article content paragraph with many words here.</p>
        <p>More article content with additional words in it.</p>
      </article>
    </body></html>`);
    const mainContent = doc.querySelector('article');
    scoreAndRemove(doc, mainContent, false);
    expect(doc.querySelector('.nav-menu')).toBeNull();
  });

  test('preserves the main content element', () => {
    const doc = makeDoc(`<html><body>
      <article>
        <p>Article content paragraph with words and sentences.</p>
        <p>Another paragraph to add more word count here.</p>
      </article>
    </body></html>`);
    const mainContent = doc.querySelector('article');
    scoreAndRemove(doc, mainContent, false);
    expect(doc.querySelector('article')).not.toBeNull();
  });
});
