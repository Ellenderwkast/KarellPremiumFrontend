export const PRODUCT_CATEGORIES = [
  { value: 'audio', label: 'Audio y audífonos' },
  { value: 'smartwatches', label: 'Relojes inteligentes' },
  { value: 'tech-accessories', label: 'Accesorios tecnológicos' },
  { value: 'fashion', label: 'Moda y ropa' },
  { value: 'other', label: 'Otros productos' }
];

const CATEGORY_ALIASES = new Map([
  ['audio', 'audio'],
  ['audio y audífonos', 'audio'],
  ['audio y audifonos', 'audio'],
  ['audifonos', 'audio'],
  ['audífonos', 'audio'],
  ['relojes inteligentes', 'smartwatches'],
  ['smartwatch', 'smartwatches'],
  ['smartwatches', 'smartwatches'],
  ['accesorios', 'tech-accessories'],
  ['accesorios tecnologicos', 'tech-accessories'],
  ['accesorios tecnológicos', 'tech-accessories'],
  ['tech-accessories', 'tech-accessories'],
  ['moda', 'fashion'],
  ['moda y ropa', 'fashion'],
  ['ropa', 'fashion'],
  ['fashion', 'fashion'],
  ['otros', 'other'],
  ['otros productos', 'other'],
  ['other', 'other']
]);

export const normalizeSizes = value => {
  const rawSizes = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(',')
      : [];
  const sizes = rawSizes
    .map(size => String(size || '').trim())
    .filter(Boolean);
  return [...new Set(sizes)];
};

export const inferProductCategory = product => {
  const explicit = product?.attributes?.category || product?.category;
  const explicitKey = String(explicit || '').trim().toLowerCase();
  if (CATEGORY_ALIASES.has(explicitKey)) return CATEGORY_ALIASES.get(explicitKey);

  const title = `${product?.title || ''} ${product?.name || ''}`.toLowerCase();
  if (/\b(vestido|top|blusa|falda|pantal[oó]n|camisa|ropa|crochet|boho)\b/.test(title)) return 'fashion';
  if (/\b(reloj(?:es)?|watch(?:es)?|smartwatch(?:es)?)\b/.test(title)) return 'smartwatches';
  if (/\b(aud[ií]fonos?|auriculares?|headphones?|earbuds?|parlantes?)\b/.test(title)) return 'audio';
  if (/\b(mouse|teclados?|cargadores?|adaptadores?|cables?|fundas?|soportes?)\b/.test(title)) return 'tech-accessories';
  return 'other';
};

export const getProductCategoryLabel = product => {
  const category = inferProductCategory(product);
  return PRODUCT_CATEGORIES.find(option => option.value === category)?.label || '';
};

export const isFashionProduct = product => inferProductCategory(product) === 'fashion';

export const getProductSizes = (product, colorVariant = null) => {
  const variantSizes = normalizeSizes(colorVariant?.sizes);
  return variantSizes.length > 0
    ? variantSizes
    : normalizeSizes(product?.attributes?.sizes);
};
