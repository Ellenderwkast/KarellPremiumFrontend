export const publishWhatsAppContext = context => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('karell-whatsapp-context', {
    detail: context || null
  }));
};
