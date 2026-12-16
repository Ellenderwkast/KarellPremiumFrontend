import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import SEO from './SEO';
import { adminSettingsService } from '../services/api';
import { normalizeSavedLegalContent } from '../utils/legalContentUtils';
import '../styles/legalRichContent.css';

const formatCurrentDate = () => new Date().toLocaleDateString('es-CO', {
  day: 'numeric',
  month: 'long',
  year: 'numeric'
});

const renderInlineText = (text, keyPrefix) => {
  const tokenPattern = /(\[[^\]]+\]\(https?:\/\/[^)]+\)|https?:\/\/[^\s]+|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,})/g;
  return text.split(tokenPattern).map((token, index) => {
    const markdownLink = /^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/.exec(token);
    if (markdownLink) {
      return <a key={`${keyPrefix}-${index}`} href={markdownLink[2]}>{markdownLink[1]}</a>;
    }
    if (/^https?:\/\//.test(token)) {
      return <a key={`${keyPrefix}-${index}`} href={token}>{token}</a>;
    }
    if (/^[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}$/.test(token)) {
      return <a key={`${keyPrefix}-${index}`} href={`mailto:${token}`}>{token}</a>;
    }
    return token;
  });
};

const parseDocument = text => {
  const sections = [];
  let section = null;
  let paragraph = [];
  let list = [];
  let preamble = [];

  const addBlock = block => {
    if (section) section.blocks.push(block);
    else preamble.push(block);
  };
  const flushParagraph = () => {
    if (!paragraph.length) return;
    addBlock({ type: 'paragraph', text: paragraph.join(' ') });
    paragraph = [];
  };
  const flushList = () => {
    if (!list.length) return;
    addBlock({ type: 'list', items: list });
    list = [];
  };
  const flushBlocks = () => {
    flushParagraph();
    flushList();
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) {
      flushBlocks();
      continue;
    }
    const sectionHeading = /^#\s+(\d+)\.\s+(.+)$/.exec(line);
    if (sectionHeading) {
      flushBlocks();
      section = { title: `${sectionHeading[1]}. ${sectionHeading[2]}`, blocks: [] };
      sections.push(section);
      continue;
    }
    const subsectionHeading = /^##\s+(\d+(?:\.\d+)+)\s+(.+)$/.exec(line);
    if (subsectionHeading) {
      flushBlocks();
      addBlock({ type: 'subheading', text: `${subsectionHeading[1]} ${subsectionHeading[2]}` });
      continue;
    }
    const bullet = /^(?:[-*•·])\s+(.+)$/.exec(line);
    if (bullet) {
      flushParagraph();
      list.push(bullet[1]);
      continue;
    }
    flushList();
    paragraph.push(line.replace(/\*\*/g, ''));
  }
  flushBlocks();
  return { sections, preamble };
};

function LegalDocument({ title, description, className, sectionClassName, documentText, documentKey }) {
  const navigate = useNavigate();
  const [savedContent, setSavedContent] = useState(null);
  const currentDate = formatCurrentDate();
  const content = parseDocument(documentText.replace(/\{\{CURRENT_DATE\}\}/g, currentDate));

  useEffect(() => {
    let active = true;
    adminSettingsService.getPublicLegalContent()
      .then(response => {
        const savedDocument = response.data?.[documentKey];
        if (active && typeof savedDocument === 'string' && savedDocument.trim()) {
          setSavedContent(savedDocument);
        }
      })
      .catch(error => {
        console.error(`Error al cargar el documento legal ${documentKey}:`, error);
      });
    return () => {
      active = false;
    };
  }, [documentKey]);

  const savedHtml = savedContent && /<[a-z][\s\S]*>/i.test(savedContent)
    ? normalizeSavedLegalContent(
      savedContent
        .replace(/\{\{CURRENT_DATE\}\}/g, currentDate)
        .replace(/(Última actualización propuesta:\s*)[^<.]*(\.?)/gi, `$1${currentDate}$2`)
        .replace(/(Fecha de entrada en vigor propuesta:\s*)[^<.]*(\.?)/gi, `$1${currentDate}$2`)
    )
    : '';

  const renderBlock = (block, index) => {
    if (block.type === 'list') {
      return (
        <ul key={`list-${index}`}>
          {block.items.map((item, itemIndex) => (
            <li key={`item-${index}-${itemIndex}`}>{renderInlineText(item, `item-${index}-${itemIndex}`)}</li>
          ))}
        </ul>
      );
    }
    if (block.type === 'subheading') {
      return <h3 key={`heading-${index}`}>{renderInlineText(block.text, `heading-${index}`)}</h3>;
    }
    return <p key={`paragraph-${index}`}>{renderInlineText(block.text, `paragraph-${index}`)}</p>;
  };

  return (
    <div className={className}>
      <SEO title={title} description={description} />
      <div className={`${sectionClassName}-header`}>
        <button onClick={() => navigate(-1)} className="btn-back" type="button">← Volver</button>
        <h1>{title}</h1>
        <p className="last-update">Última actualización: {currentDate}</p>
      </div>
      <div className={`${sectionClassName}-content`}>
        {savedHtml ? (
          <div className="legal-rich-content" dangerouslySetInnerHTML={{ __html: savedHtml }} />
        ) : (
          <>
            {content.preamble.map(renderBlock)}
            {content.sections.map((item, index) => (
              <section className={`${sectionClassName}-section`} key={`${item.title}-${index}`}>
                <h2>{item.title}</h2>
                {item.blocks.map(renderBlock)}
              </section>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

export default LegalDocument;
