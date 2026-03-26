import { removeHiddenElements } from '../src/removals/hidden.js';

function makeDoc(html) {
  return new DOMParser().parseFromString(html, 'text/html');
}

describe('removeHiddenElements', () => {
  test('removes element with display:none style', () => {
    const doc = makeDoc(`<html><body>
      <div style="display:none">Hidden content</div>
      <p>Visible content</p>
    </body></html>`);
    removeHiddenElements(doc, false);
    expect(doc.querySelector('[style*="display:none"]')).toBeNull();
    expect(doc.querySelector('p')).not.toBeNull();
  });

  test('removes element with visibility:hidden style', () => {
    const doc = makeDoc(`<html><body>
      <div style="visibility:hidden">Hidden content</div>
      <p>Visible content</p>
    </body></html>`);
    removeHiddenElements(doc, false);
    expect(doc.querySelector('[style*="visibility:hidden"]')).toBeNull();
  });

  test('removes element with [hidden] attribute', () => {
    const doc = makeDoc(`<html><body>
      <div hidden>Hidden content</div>
      <p>Visible content</p>
    </body></html>`);
    removeHiddenElements(doc, false);
    expect(doc.querySelector('[hidden]')).toBeNull();
  });

  test('removes element with aria-hidden="true"', () => {
    const doc = makeDoc(`<html><body>
      <div aria-hidden="true">Screen reader hidden</div>
      <p>Visible content</p>
    </body></html>`);
    removeHiddenElements(doc, false);
    expect(doc.querySelector('[aria-hidden="true"]')).toBeNull();
    expect(doc.querySelector('p')).not.toBeNull();
  });

  test('removes element with class "hidden"', () => {
    const doc = makeDoc(`<html><body>
      <div class="hidden modal">Hidden modal</div>
      <p>Visible content</p>
    </body></html>`);
    removeHiddenElements(doc, false);
    expect(doc.querySelector('.hidden')).toBeNull();
  });

  test('removes element with class "invisible"', () => {
    const doc = makeDoc(`<html><body>
      <span class="invisible helper-text">Invisible helper</span>
      <p>Visible content</p>
    </body></html>`);
    removeHiddenElements(doc, false);
    expect(doc.querySelector('.invisible')).toBeNull();
  });

  test('preserves math elements', () => {
    const doc = makeDoc(`<html><body>
      <span style="display:none"><math><mi>x</mi></math></span>
      <p>Math formula above</p>
    </body></html>`);
    removeHiddenElements(doc, false);
    // Math-containing element should be preserved
    expect(doc.querySelector('math')).not.toBeNull();
  });

  test('preserves katex-mathml elements', () => {
    const doc = makeDoc(`<html><body>
      <span class="katex-mathml" aria-hidden="true">KaTeX content</span>
      <p>Rendered math</p>
    </body></html>`);
    removeHiddenElements(doc, false);
    expect(doc.querySelector('.katex-mathml')).not.toBeNull();
  });
});
