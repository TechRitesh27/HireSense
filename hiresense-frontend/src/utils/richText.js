const ALLOWED_TAGS = new Set([
  'P', 'BR', 'DIV', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE',
  'MARK', 'SPAN', 'H1', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'BLOCKQUOTE',
  'SUB', 'SUP', 'FONT',
]);

const DROP_ENTIRE_TAGS = new Set([
  'SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'APPLET', 'SVG', 'MATH',
  'NOSCRIPT', 'TEMPLATE', 'LINK', 'META', 'HEAD', 'TITLE', 'FORM', 'INPUT',
  'BUTTON', 'SELECT', 'TEXTAREA',
]);

const ALLOWED_STYLES = new Set([
  'background-color',
  'color',
  'font-size',
  'font-weight',
  'font-style',
  'text-decoration',
  'text-align',
]);

const FONT_SIZE_MAP = {
  '1': '0.75rem',
  '2': '0.875rem',
  '3': '1rem',
  '4': '1.125rem',
  '5': '1.35rem',
  '6': '1.6rem',
  '7': '1.85rem',
};

const SAFE_COLOR_RE = /^(#[0-9a-f]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)|[a-z]{3,20})$/i;
const SAFE_FONT_SIZE_RE = /^(?:\d{1,3}(?:\.\d+)?(?:px|rem|em|%)|small|medium|large|x-large|xx-large|smaller|larger)$/i;

function sanitizeStyleAttribute(rawStyle) {
  if (!rawStyle) {
    return '';
  }
  const kept = [];
  for (const decl of rawStyle.split(';')) {
    const idx = decl.indexOf(':');
    if (idx <= 0) continue;
    const prop = decl.slice(0, idx).trim().toLowerCase();
    const val = decl.slice(idx + 1).trim();
    if (!ALLOWED_STYLES.has(prop) || !val) continue;
    if (/url\s*\(|expression\s*\(|javascript:/i.test(val)) continue;

    if (prop === 'color' || prop === 'background-color') {
      if (SAFE_COLOR_RE.test(val)) kept.push(`${prop}: ${val}`);
    } else if (prop === 'font-size') {
      if (SAFE_FONT_SIZE_RE.test(val)) kept.push(`${prop}: ${val}`);
    } else if (prop === 'font-weight') {
      if (/^(normal|bold|bolder|lighter|[1-9]00)$/i.test(val)) kept.push(`${prop}: ${val}`);
    } else if (prop === 'font-style') {
      if (/^(normal|italic|oblique)$/i.test(val)) kept.push(`${prop}: ${val}`);
    } else if (prop === 'text-decoration') {
      if (/^(none|underline|line-through)(?:\s+(underline|line-through))*$/i.test(val)) {
        kept.push(`${prop}: ${val}`);
      }
    } else if (prop === 'text-align') {
      if (/^(left|right|center|justify)$/i.test(val)) kept.push(`${prop}: ${val}`);
    }
  }
  return kept.join('; ');
}

function sanitizeNode(node, doc) {
  if (node.nodeType === 3) {
    return doc.createTextNode(node.nodeValue || '');
  }
  if (node.nodeType !== 1) {
    return null;
  }

  const tag = node.tagName.toUpperCase();
  if (DROP_ENTIRE_TAGS.has(tag)) {
    return null;
  }

  if (!ALLOWED_TAGS.has(tag)) {
    const fragment = doc.createDocumentFragment();
    for (const child of Array.from(node.childNodes)) {
      const cleanChild = sanitizeNode(child, doc);
      if (cleanChild) fragment.appendChild(cleanChild);
    }
    return fragment;
  }

  const outTag = tag === 'FONT' ? 'span' : tag.toLowerCase();
  const el = doc.createElement(outTag);

  const styleParts = [];
  if (tag === 'FONT') {
    const color = node.getAttribute('color');
    if (color && SAFE_COLOR_RE.test(color.trim())) {
      styleParts.push(`color: ${color.trim()}`);
    }
    const size = node.getAttribute('size');
    if (size && FONT_SIZE_MAP[size.trim()]) {
      styleParts.push(`font-size: ${FONT_SIZE_MAP[size.trim()]}`);
    }
  }

  const cleanStyle = sanitizeStyleAttribute(node.getAttribute('style') || '');
  if (cleanStyle) styleParts.push(cleanStyle);
  if (styleParts.length > 0) {
    el.setAttribute('style', styleParts.join('; '));
  }

  for (const child of Array.from(node.childNodes)) {
    const cleanChild = sanitizeNode(child, doc);
    if (cleanChild) el.appendChild(cleanChild);
  }
  return el;
}

export function looksLikeHtml(value) {
  return typeof value === 'string' && /<[a-z][\s\S]*>/i.test(value);
}

export function sanitizeRichTextHtml(raw) {
  if (!raw || typeof raw !== 'string') return '';
  if (typeof DOMParser === 'undefined') {
    return raw.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/on\w+="[^"]*"/gi, '');
  }
  const parser = new DOMParser();
  const parsed = parser.parseFromString(raw, 'text/html');
  const container = parsed.createElement('div');
  for (const child of Array.from(parsed.body.childNodes)) {
    const clean = sanitizeNode(child, parsed);
    if (clean) container.appendChild(clean);
  }
  return container.innerHTML;
}

export function stripHtmlToText(value) {
  if (!value || typeof value !== 'string') return '';
  if (!looksLikeHtml(value) && !value.includes('&')) {
    return value.trim();
  }
  const withBreaks = value
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<(br\s*\/?|\/p|\/div|\/li|\/h[1-6]|\/blockquote)>/gi, '\n');

  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(withBreaks, 'text/html');
    const text = doc.body.textContent || '';
    return text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  return withBreaks
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function hasRichTextContent(value) {
  return stripHtmlToText(value).length > 0;
}

export function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function toEditorHtml(value) {
  if (!value || typeof value !== 'string') return '';
  if (looksLikeHtml(value)) return sanitizeRichTextHtml(value);
  return value
    .split(/\r?\n/)
    .map((line) => (line.trim() ? `<p>${escapeHtml(line)}</p>` : '<p><br></p>'))
    .join('');
}
