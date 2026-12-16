const escapeHtml = value => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const formatInlineMarkdown = value => escapeHtml(value)
  .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2">$1</a>')
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

export const legalTextToHtml = (text, currentDate = '') => {
  const lines = String(text || '')
    .replace(/\{\{CURRENT_DATE\}\}/g, currentDate)
    .split(/\r?\n/);
  const blocks = [];
  let paragraph = [];
  let list = [];

  const flushParagraph = () => {
    if (!paragraph.length) return;
    blocks.push(`<p>${formatInlineMarkdown(paragraph.join(' '))}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (!list.length) return;
    blocks.push(`<ul>${list.map(item => `<li>${formatInlineMarkdown(item)}</li>`).join('')}</ul>`);
    list = [];
  };
  const flush = () => {
    flushParagraph();
    flushList();
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flush();
      continue;
    }
    const heading = /^#\s+(\d+)\.\s+(.+)$/.exec(line);
    if (heading) {
      flush();
      blocks.push(`<h2>${heading[1]}. ${formatInlineMarkdown(heading[2])}</h2>`);
      continue;
    }
    const subheading = /^##\s+(\d+(?:\.\d+)+)\s+(.+)$/.exec(line);
    if (subheading) {
      flush();
      blocks.push(`<h3>${subheading[1]} ${formatInlineMarkdown(subheading[2])}</h3>`);
      continue;
    }
    const bullet = /^(?:[-*•·])\s+(.+)$/.exec(line);
    if (bullet) {
      flushParagraph();
      list.push(bullet[1]);
      continue;
    }
    flushList();
    paragraph.push(line);
  }
  flush();
  return blocks.join('');
};

const ALLOWED_TAGS = new Set([
  'A', 'B', 'BLOCKQUOTE', 'BR', 'DIV', 'EM', 'H1', 'H2', 'H3', 'H4',
  'HR', 'I', 'LI', 'OL', 'P', 'SPAN', 'STRONG', 'U', 'UL'
]);
const DROP_TAGS = new Set(['IFRAME', 'OBJECT', 'SCRIPT', 'STYLE', 'SVG', 'TEMPLATE']);

export const sanitizeLegalHtml = html => {
  if (typeof DOMParser === 'undefined') return '';
  const document = new DOMParser().parseFromString(String(html || ''), 'text/html');
  const sanitizeNode = node => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType !== 1) continue;
      if (DROP_TAGS.has(child.tagName)) {
        child.remove();
        continue;
      }
      if (!ALLOWED_TAGS.has(child.tagName)) {
        child.replaceWith(...child.childNodes);
        continue;
      }
      for (const attribute of [...child.attributes]) {
        if (child.tagName !== 'A' || attribute.name !== 'href') {
          child.removeAttribute(attribute.name);
          continue;
        }
        try {
          const baseUrl = typeof window === 'undefined' ? 'https://www.karellpremium.com.co' : window.location.origin;
          const url = new URL(attribute.value, baseUrl);
          if (!['http:', 'https:', 'mailto:'].includes(url.protocol)) child.removeAttribute('href');
          else child.setAttribute('href', url.toString());
        } catch {
          child.removeAttribute('href');
        }
      }
      sanitizeNode(child);
    }
  };

  sanitizeNode(document.body);
  return document.body.innerHTML;
};

export const normalizeSavedLegalContent = html => {
  const sanitized = sanitizeLegalHtml(html);
  if (!sanitized || typeof DOMParser === 'undefined') return sanitized;

  const document = new DOMParser().parseFromString(sanitized, 'text/html');
  const replacements = [
    [
      /El canal de WhatsApp publicado actualmente no sustituye la obligación de habilitar un mecanismo accesible, trazable y con constancia de recepción para peticiones, quejas y reclamos \(PQR\)\.?/gi,
      'Las peticiones, quejas y reclamos se pueden radicar en el formulario PQR, que genera un número de radicado y envía una constancia al correo informado.'
    ],
    [
      /una vez se implemente un mecanismo que genere constancia de radicación y permita seguimiento/gi,
      'mediante el formulario PQR disponible en https://www.karellpremium.com.co/pqr'
    ],
    [
      /Se entregará un número o identificador de caso con fecha y hora de recepción y un medio para consultar su estado\.?/gi,
      'El formulario envía una constancia con el número de radicado y la fecha de recepción; para hacer seguimiento, responde al correo de constancia e incluye el radicado.'
    ],
    [
      /NIT\/CC\s*:?\s*1087204978(?:-1)?/gi,
      'NIT 1087204978-1'
    ],
    [
      /identificado\(a\)\s+con\s+1087204978(?:-1)?/gi,
      'identificado con NIT 1087204978-1'
    ],
    [
      /Horario(?:\s+de\s+atención)?\s*:?\s*24\/7/gi,
      'Atención por canales digitales; consulta el canal PQR para radicar solicitudes'
    ]
  ];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    let value = node.nodeValue || '';
    for (const [pattern, replacement] of replacements) value = value.replace(pattern, replacement);
    if (value !== node.nodeValue) node.nodeValue = value;
    node = walker.nextNode();
  }

  return document.body.innerHTML;
};
