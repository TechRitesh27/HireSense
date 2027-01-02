import {
  sanitizeRichTextHtml,
  stripHtmlToText,
  hasRichTextContent,
  toEditorHtml,
} from './richText';

test('sanitizes dangerous tags and event handlers while preserving formatting', () => {
  const dirty = '<p><strong>Bold</strong> and <em>italic</em> <mark style="background-color: #fef08a">key</mark></p><script>alert(1)</script><span onclick="evil()" style="color: #1d4ed8; background-image: url(javascript:alert(1))">note</span>';
  const clean = sanitizeRichTextHtml(dirty);

  expect(clean).toContain('<strong>Bold</strong>');
  expect(clean).toContain('<em>italic</em>');
  expect(clean).toContain('background-color: #fef08a');
  expect(clean).toContain('color: #1d4ed8');
  expect(clean).not.toContain('<script');
  expect(clean).not.toContain('alert(1)');
  expect(clean).not.toContain('onclick');
  expect(clean).not.toContain('url(');
});

test('strips HTML tags to readable plain text for previews and validation', () => {
  const html = '<h2>Senior Developer</h2><ul><li>Java</li><li>Spring Boot</li></ul>';
  const text = stripHtmlToText(html);

  expect(text).toContain('Senior Developer');
  expect(text).toContain('Java');
  expect(text).toContain('Spring Boot');
  expect(text).not.toContain('<h2>');
  expect(hasRichTextContent(html)).toBe(true);
  expect(hasRichTextContent('<p><br></p>')).toBe(false);
  expect(hasRichTextContent('   ')).toBe(false);
});

test('converts plain text JDs safely into editor HTML', () => {
  const html = toEditorHtml('Line 1\nRequires x < y & z');
  expect(html).toContain('<p>Line 1</p>');
  expect(html).toContain('<p>Requires x &lt; y &amp; z</p>');
});

test('strips script tags when editor input contains HTML', () => {
  const html = toEditorHtml('<p>Line 1</p><script>bad()</script>');
  expect(html).toContain('<p>Line 1</p>');
  expect(html).not.toContain('<script');
  expect(html).not.toContain('bad()');
});
