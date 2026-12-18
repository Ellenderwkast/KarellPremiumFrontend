import React, { useEffect, useState } from 'react';
import '../styles/whatsapp.css';

const WhatsAppButton = () => {
  const phone = '573158164656'; // Número fijo de WhatsApp
  const [productContext, setProductContext] = useState(null);

  useEffect(() => {
    const handleContext = event => setProductContext(event.detail || null);
    window.addEventListener('karell-whatsapp-context', handleContext);
    return () => window.removeEventListener('karell-whatsapp-context', handleContext);
  }, []);

  const contextParts = productContext?.productTitle
    ? [
        `Hola, estoy interesado en ${productContext.productTitle}`,
        productContext.color ? `Color: ${productContext.color}` : '',
        productContext.size ? `Talla: ${productContext.size}` : '',
        productContext.url ? `Producto: ${productContext.url}` : ''
      ].filter(Boolean)
    : ['¡Hola! Estoy interesado en sus productos'];
  const text = encodeURIComponent(contextParts.join('\n'));
  const href = `https://wa.me/${phone}?text=${text}`;

  return (
    <a className="whatsapp-float" href={href} target="_blank" rel="noreferrer">
      <div className="whatsapp-icon">
        <svg viewBox="0 0 32 32" fill="currentColor">
          <path d="M16 0C7.164 0 0 7.164 0 16c0 2.832.744 5.488 2.048 7.792L0 32l8.416-2.048C10.72 31.256 13.376 32 16 32c8.836 0 16-7.164 16-16S24.836 0 16 0zm0 29.344c-2.528 0-4.928-.672-6.976-1.856l-.48-.288-5.088 1.248 1.28-4.96-.32-.512C2.88 21.024 2.144 18.56 2.144 16c0-7.648 6.208-13.856 13.856-13.856S29.856 8.352 29.856 16 23.648 29.344 16 29.344zm7.52-10.24c-.416-.208-2.432-1.2-2.816-1.344-.384-.128-.656-.192-.928.208-.288.384-1.088 1.344-1.328 1.632-.24.272-.496.304-.912.096-.416-.208-1.76-.64-3.344-2.048-1.232-1.088-2.064-2.432-2.304-2.848-.24-.416-.016-.64.176-.848.192-.192.416-.496.624-.752.208-.24.272-.416.416-.688.128-.288.064-.528-.032-.736-.096-.208-.928-2.24-1.28-3.072-.336-.8-.672-.688-.928-.704h-.784c-.272 0-.72.096-1.088.496-.384.416-1.456 1.424-1.456 3.456s1.488 4.016 1.696 4.288c.208.288 2.928 4.48 7.104 6.272.992.432 1.76.688 2.368.864.992.32 1.904.272 2.624.16.8-.128 2.432-.992 2.784-1.952.336-.96.336-1.792.24-1.952-.112-.176-.4-.288-.816-.496z" />
        </svg>
      </div>
      <span className="whatsapp-text">WhatsApp</span>
    </a>
  );
};

export default WhatsAppButton;
