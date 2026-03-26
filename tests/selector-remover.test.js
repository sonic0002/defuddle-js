import { removeExact, removePartial } from '../src/removals/selector-remover.js';

function makeDoc(html) {
  return new DOMParser().parseFromString(html, 'text/html');
}

describe('removeExact', () => {
  test('removes nav element', () => {
    const doc = makeDoc(`<html><body>
      <nav><a href="/">Home</a></nav>
      <article><p>Article content here.</p></article>
    </body></html>`);
    const main = doc.querySelector('article');
    removeExact(doc, main, false);
    expect(doc.querySelector('nav')).toBeNull();
  });

  test('removes header element', () => {
    const doc = makeDoc(`<html><body>
      <header><h1>Site Header</h1></header>
      <article><p>Article content.</p></article>
    </body></html>`);
    const main = doc.querySelector('article');
    removeExact(doc, main, false);
    expect(doc.querySelector('header')).toBeNull();
  });

  test('removes script elements', () => {
    const doc = makeDoc(`<html><body>
      <script>var x = 1;</script>
      <article><p>Content.</p></article>
    </body></html>`);
    const main = doc.querySelector('article');
    removeExact(doc, main, false);
    expect(doc.querySelector('script')).toBeNull();
  });

  test('preserves math script elements', () => {
    const doc = makeDoc(`<html><body>
      <article>
        <script type="math/tex">x^2 + y^2</script>
        <p>Math content with formula.</p>
      </article>
    </body></html>`);
    const main = doc.querySelector('article');
    removeExact(doc, main, false);
    expect(doc.querySelector('script[type="math/tex"]')).not.toBeNull();
  });

  test('removes non-video iframe', () => {
    const doc = makeDoc(`<html><body>
      <iframe src="https://ads.example.com/banner"></iframe>
      <article><p>Content.</p></article>
    </body></html>`);
    const main = doc.querySelector('article');
    removeExact(doc, main, false);
    expect(doc.querySelector('iframe')).toBeNull();
  });

  test('preserves YouTube iframe', () => {
    const doc = makeDoc(`<html><body>
      <article>
        <iframe src="https://www.youtube.com/embed/abc123"></iframe>
        <p>Video content description here.</p>
      </article>
    </body></html>`);
    const main = doc.querySelector('article');
    removeExact(doc, main, false);
    expect(doc.querySelector('iframe')).not.toBeNull();
  });

  test('does not remove ancestors of main content', () => {
    const doc = makeDoc(`<html><body>
      <header>
        <nav><a href="/">Home</a></nav>
        <article><p>Article inside header (unusual but testing protection).</p></article>
      </header>
    </body></html>`);
    const main = doc.querySelector('article');
    removeExact(doc, main, false);
    // article should still be present since it's the mainContent
    expect(doc.querySelector('article')).not.toBeNull();
  });
});

describe('removePartial', () => {
  test('removes element with sidebar-content class', () => {
    const doc = makeDoc(`<html><body>
      <div class="sidebar-content"><p>Sidebar content.</p></div>
      <article><p>Main content.</p></article>
    </body></html>`);
    const main = doc.querySelector('article');
    removePartial(doc, main, false);
    expect(doc.querySelector('.sidebar-content')).toBeNull();
  });

  test('removes element with advertisement id', () => {
    const doc = makeDoc(`<html><body>
      <div id="advertisement-block">Ad content here.</div>
      <article><p>Main content.</p></article>
    </body></html>`);
    const main = doc.querySelector('article');
    removePartial(doc, main, false);
    expect(doc.querySelector('#advertisement-block')).toBeNull();
  });

  test('does not remove code elements', () => {
    const doc = makeDoc(`<html><body>
      <article>
        <pre class="nav-code-example"><code>nav.sidebar { color: red; }</code></pre>
        <p>Code showing sidebar styling.</p>
      </article>
    </body></html>`);
    const main = doc.querySelector('article');
    removePartial(doc, main, false);
    expect(doc.querySelector('pre')).not.toBeNull();
  });
});
