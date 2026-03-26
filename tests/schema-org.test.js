import { extractSchemaOrg } from '../src/schema-org.js';

function makeDoc(html) {
  return new DOMParser().parseFromString(html, 'text/html');
}

describe('extractSchemaOrg', () => {
  test('returns null when no ld+json present', () => {
    const doc = makeDoc('<html><head></head><body></body></html>');
    expect(extractSchemaOrg(doc)).toBeNull();
  });

  test('parses Article JSON-LD', () => {
    const doc = makeDoc(`<html><head>
      <script type="application/ld+json">
        {"@context":"https://schema.org","@type":"Article","headline":"Test Headline","author":{"@type":"Person","name":"Jane Doe"}}
      </script>
    </head><body></body></html>`);
    const result = extractSchemaOrg(doc);
    expect(result).not.toBeNull();
    expect(Array.isArray(result)).toBe(true);
    const article = result.find(item => item['@type'] === 'Article');
    expect(article).toBeDefined();
    expect(article.headline).toBe('Test Headline');
  });

  test('flattens @graph array', () => {
    const doc = makeDoc(`<html><head>
      <script type="application/ld+json">
        {
          "@context": "https://schema.org",
          "@graph": [
            {"@type": "WebPage", "name": "Home"},
            {"@type": "Article", "headline": "Article in Graph"}
          ]
        }
      </script>
    </head><body></body></html>`);
    const result = extractSchemaOrg(doc);
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBe(2);
    expect(result.some(item => item['@type'] === 'Article')).toBe(true);
  });

  test('strips JS block comments before parsing', () => {
    const doc = makeDoc(`<html><head>
      <script type="application/ld+json">
        /* some comment */
        {"@type":"Article","headline":"Commented"}
        /* end */
      </script>
    </head><body></body></html>`);
    const result = extractSchemaOrg(doc);
    expect(result).not.toBeNull();
    const article = result.find(item => item['@type'] === 'Article');
    expect(article.headline).toBe('Commented');
  });

  test('handles CDATA wrapper', () => {
    const doc = makeDoc(`<html><head>
      <script type="application/ld+json">
        //<![CDATA[
        {"@type":"Article","headline":"CDATA Article"}
        //]]>
      </script>
    </head><body></body></html>`);
    const result = extractSchemaOrg(doc);
    expect(result).not.toBeNull();
    expect(result.some(item => item.headline === 'CDATA Article')).toBe(true);
  });

  test('handles multiple ld+json blocks', () => {
    const doc = makeDoc(`<html><head>
      <script type="application/ld+json">{"@type":"WebSite","name":"My Site"}</script>
      <script type="application/ld+json">{"@type":"Article","headline":"Second Block"}</script>
    </head><body></body></html>`);
    const result = extractSchemaOrg(doc);
    expect(Array.isArray(result)).toBe(true);
    expect(result.some(item => item['@type'] === 'WebSite')).toBe(true);
    expect(result.some(item => item['@type'] === 'Article')).toBe(true);
  });

  test('returns null when JSON is invalid', () => {
    const doc = makeDoc(`<html><head>
      <script type="application/ld+json">{ invalid json }</script>
    </head><body></body></html>`);
    const result = extractSchemaOrg(doc);
    // Either null or empty array - both are acceptable
    expect(result === null || (Array.isArray(result) && result.length === 0)).toBe(true);
  });
});
