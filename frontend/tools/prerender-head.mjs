import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '../dist');
const templatePath = path.join(distDir, 'index.html');
const SITE_BASE = 'https://www.karellpremium.com.co';
const OG_IMAGE = `${SITE_BASE}/images/logo_2026.png`;
const DEFAULT_BACKEND_URL = 'https://karellpremiumbackend-production.up.railway.app';
const configuredApiUrl = process.env.PRERENDER_API_URL || process.env.VITE_API_URL || `${DEFAULT_BACKEND_URL}/api`;
const normalizedApiUrl = configuredApiUrl.replace(/\/+$/, '');
const API_BASE_URL = /^https?:\/\//i.test(configuredApiUrl)
  ? (/\/api$/i.test(normalizedApiUrl) ? normalizedApiUrl : `${normalizedApiUrl}/api`)
  : `${DEFAULT_BACKEND_URL}/api`;
const API_ORIGIN = new URL(API_BASE_URL).origin;
const SITEMAP_SOURCE = process.env.PRERENDER_SITEMAP_URL || `${API_ORIGIN}/sitemap.xml`;

if (!fs.existsSync(templatePath)) {
  console.error('No se encontró dist/index.html. Ejecuta primero "npm run build".');
  process.exit(1);
}

const template = fs.readFileSync(templatePath, 'utf8');

const routeMeta = {
  '/': {
    title: 'Audífonos Bluetooth y Accesorios Tecnológicos al Mejor Precio Colombia',
    description: 'Compra audífonos Bluetooth, relojes inteligentes y accesorios tecnológicos en Colombia. Envíos rápidos, pago contra entrega y garantía.',
    robots: 'index, follow'
  },
  '/products': {
    title: 'Catálogo de Productos | Karell Premium',
    description: 'Explora nuestro catálogo de audífonos, relojes inteligentes y accesorios tecnológicos con envío a toda Colombia.',
    robots: 'index, follow'
  },
  '/blog': {
    title: 'Blog de Tecnología y Audio | Karell Premium',
    description: 'Consejos, guías y noticias sobre audífonos, smartwatches y gadgets en Colombia.',
    robots: 'index, follow'
  },
  '/cart': {
    title: 'Carrito | Karell Premium',
    description: 'Revisa los productos en tu carrito antes de comprar.',
    robots: 'noindex, nofollow'
  },
  '/checkout': {
    title: 'Checkout | Karell Premium',
    description: 'Confirma tu compra con pago contra entrega o en línea.',
    robots: 'noindex, nofollow'
  },
  '/payment-return': {
    title: 'Retorno de pago | Karell Premium',
    description: 'Procesando tu pago, por favor espera.',
    robots: 'noindex, nofollow'
  },
  '/payment-result': {
    title: 'Resultado de pago | Karell Premium',
    description: 'Resumen del estado de tu pago.',
    robots: 'noindex, nofollow'
  },
  '/login': {
    title: 'Iniciar sesión | Karell Premium',
    description: 'Accede a tu cuenta para gestionar pedidos y compras.',
    robots: 'noindex, nofollow'
  },
  '/register': {
    title: 'Crear cuenta | Karell Premium',
    description: 'Regístrate para comprar más rápido y seguir tus pedidos.',
    robots: 'noindex, nofollow'
  },
  '/terms': {
    title: 'Términos y Condiciones | Karell Premium',
    description: 'Consulta los términos y condiciones de servicio de Karell Premium.',
    robots: 'index, follow'
  },
  '/privacy': {
    title: 'Política de Privacidad | Karell Premium',
    description: 'Lee cómo protegemos y usamos tus datos personales en Karell Premium.',
    robots: 'index, follow'
  }
};

const baseRoutes = Object.keys(routeMeta);

function extractLocs(xml) {
  const regex = /<loc>(.*?)<\/loc>/g;
  const urls = [];
  let match;
  while ((match = regex.exec(xml)) !== null) {
    const value = (match[1] || '').trim();
    if (value) urls.push(value);
  }
  return Array.from(new Set(urls));
}

async function getRoutesFromSitemap() {
  try {
    const response = await fetch(SITEMAP_SOURCE);
    if (!response.ok) {
      console.warn(`No se pudo leer sitemap para prerender (${response.status}) en ${SITEMAP_SOURCE}`);
      return [];
    }

    const xml = await response.text();
    const locs = extractLocs(xml);
    const dynamicRoutes = locs
      .map((rawUrl) => {
        try {
          return new URL(rawUrl).pathname;
        } catch {
          return null;
        }
      })
      .filter((pathname) => pathname && /^\/(products|blog)\/[A-Za-z0-9._~%\-]+$/.test(pathname));

    return Array.from(new Set(dynamicRoutes));
  } catch (error) {
    console.warn('No se pudieron obtener rutas dinámicas desde sitemap:', error.message);
    return [];
  }
}

async function getPublicProducts() {
  try {
    const response = await fetch(`${API_BASE_URL}/products`);
    if (!response.ok) {
      console.warn(`No se pudo leer el catálogo para prerender (${response.status}) en ${API_BASE_URL}/products`);
      return null;
    }

    const products = await response.json();
    if (!Array.isArray(products)) {
      console.warn('La API no devolvió una lista de productos para prerender.');
      return null;
    }
    return products.filter(product => product?.slug && !product.attributes?.isHidden);
  } catch (error) {
    console.warn('No se pudo obtener el catálogo para prerender:', error.message);
    return null;
  }
}

async function getBlogRoutes() {
  try {
    const blogModule = await import(pathToFileURL(path.resolve(__dirname, '../src/blogdata/posts.js')).href);
    const posts = blogModule.blogPosts || [];
    return posts.map(p => `/blog/${p.slug}`).filter(Boolean);
  } catch (e) {
    console.warn('No se pudieron obtener slugs de blog:', e.message);
    return [];
  }
}

function metaForRoute(route, product = null) {
  if (routeMeta[route]) return routeMeta[route];
  const isProductDetail = /^\/products\/[A-Za-z0-9._~%-]+/.test(route);
  const isBlogPost = /^\/blog\/[A-Za-z0-9._~%-]+/.test(route);
  if (isProductDetail) {
    const slug = route.split('/').pop();
    const title = product?.title || decodeURIComponent(slug).replace(/[-_]+/g, ' ');
    return {
      title: `${title} | Comprar en Karell Premium`,
      description: product?.description
        ? plainText(product.description).slice(0, 300)
        : `Compra ${title} con envío a toda Colombia y pago contra entrega en Karell Premium.`,
      robots: 'index, follow',
      ogType: 'product'
    };
  }
  if (isBlogPost) {
    const slug = route.split('/').pop();
    return {
      title: `${decodeURIComponent(slug).replace(/[-_]+/g, ' ')} | Blog Karell Premium`,
      description: `Lee el artículo ${decodeURIComponent(slug).replace(/[-_]+/g, ' ')} en el blog de Karell Premium: consejos y guías sobre audio y gadgets.`,
      robots: 'index, follow',
      ogType: 'article'
    };
  }
  return null;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function plainText(value) {
  return String(value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getProductImage(product) {
  const attributes = product?.attributes || {};
  const firstVariant = Array.isArray(attributes.colorVariants)
    ? attributes.colorVariants.find(variant => variant?.image || variant?.images?.length)
    : null;
  const rawImage = [
    product?.image,
    attributes.image,
    Array.isArray(attributes.images) ? attributes.images[0] : null,
    Array.isArray(attributes.gallery) ? attributes.gallery[0] : null,
    firstVariant?.image,
    Array.isArray(firstVariant?.images) ? firstVariant.images[0] : null
  ].find(Boolean);
  const image = typeof rawImage === 'string'
    ? rawImage
    : rawImage?.url || rawImage?.path || rawImage?.image || '';

  if (!image) return '';
  if (/^https?:\/\//i.test(image)) return image;
  if (image.startsWith('/images/')) return `${SITE_BASE}${image}`;
  return `${API_ORIGIN}${image.startsWith('/') ? '' : '/'}${image}`;
}

function renderProductSnapshot(product) {
  const title = plainText(product.title);
  const description = plainText(product.description);
  const image = getProductImage(product);
  const price = Number(product.price);
  const stock = Number(product.stock) || 0;
  const imageHtml = image
    ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(title)}" width="640" height="640" fetchpriority="high" />`
    : '';
  const descriptionHtml = description
    ? `<p>${escapeHtml(description)}</p>`
    : '';
  const priceHtml = Number.isFinite(price)
    ? `<p class="seo-prerender-price">Precio: <strong>$${price.toLocaleString('es-CO')} COP</strong></p>`
    : '';
  const availability = stock > 0 ? 'Disponible' : 'Agotado';
  const imageList = image ? [image] : [];
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: title,
    description,
    image: imageList,
    sku: product.sku || undefined,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'COP',
      price: Number.isFinite(price) ? price.toFixed(2) : undefined,
      availability: stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url: `${SITE_BASE}/products/${encodeURIComponent(product.slug)}`
    }
  };
  const jsonLd = JSON.stringify(structuredData).replace(/</g, '\\u003c');

  return `<main id="seo-prerender" class="seo-prerender">
    <article class="seo-prerender-product">
      ${imageHtml}
      <div>
        <h1>${escapeHtml(title)}</h1>
        ${descriptionHtml}
        ${priceHtml}
        <p>Disponibilidad: <strong>${availability}</strong></p>
        <a href="/products">Volver al catálogo</a>
      </div>
    </article>
  </main>
  <script id="prerender-product-jsonld" type="application/ld+json">${jsonLd}</script>`;
}

function getImageType(image) {
  const imagePath = String(image || '').split('?')[0].toLowerCase();
  if (imagePath.endsWith('.webp')) return 'image/webp';
  if (imagePath.endsWith('.png')) return 'image/png';
  if (imagePath.endsWith('.avif')) return 'image/avif';
  return 'image/jpeg';
}

function setMeta(html, name, content, attr = 'name') {
  if (!content) return html;
  const pattern = new RegExp(`(<meta[^>]*${attr}=["']${name}["'][^>]*content=["'])[^"']*(["'][^>]*>)`, 'i');
  if (pattern.test(html)) {
    return html.replace(pattern, (_match, prefix, suffix) => `${prefix}${escapeHtml(content)}${suffix}`);
  }
  // si no existe, insertar antes del cierre de </head>
  const injection = `  <meta ${attr}="${name}" content="${escapeHtml(content)}" />\n`;
  return html.replace('</head>', () => `${injection}</head>`);
}

function setTitle(html, title) {
  return html.replace(/<title>[^<]*<\/title>/i, () => `<title>${escapeHtml(title)}</title>`);
}

function setCanonical(html, href) {
  const pattern = /(<link[^>]*rel=["']canonical["'][^>]*href=["'])[^"']*(["'][^>]*>)/i;
  if (pattern.test(html)) return html.replace(pattern, (_match, prefix, suffix) => `${prefix}${escapeHtml(href)}${suffix}`);
  const injection = `  <link rel="canonical" href="${escapeHtml(href)}" />\n`;
  return html.replace('</head>', () => `${injection}</head>`);
}

function removeMeta(html, name, attr = 'property') {
  const pattern = new RegExp(`<meta[^>]*${attr}=["']${name}["'][^>]*>\\s*`, 'i');
  return html.replace(pattern, '');
}

async function main() {
  const blogRoutes = await getBlogRoutes();
  const products = await getPublicProducts();
  if (process.env.VERCEL && products === null) {
    throw new Error('No se pudo obtener el catálogo; se cancela el build para evitar desplegar fichas de producto incompletas.');
  }
  const sitemapRoutes = await getRoutesFromSitemap();
  const productRoutes = (products || []).map(product => `/products/${encodeURIComponent(product.slug)}`);
  const blogSitemapRoutes = sitemapRoutes.filter(route => route.startsWith('/blog/'));
  const allRoutes = Array.from(new Set([...baseRoutes, ...blogRoutes, ...productRoutes, ...blogSitemapRoutes]));

  for (const route of allRoutes) {
    const isProductRoute = route.startsWith('/products/');
    const slug = isProductRoute ? decodeURIComponent(route.split('/').pop()) : null;
    const product = isProductRoute ? products?.find(item => item.slug === slug) : null;
    const meta = metaForRoute(route, product);
    if (!meta) continue;

    let html = template;
    const canonical = `${SITE_BASE}${route === '/' ? '' : route}`;

    html = setTitle(html, meta.title);
    html = setMeta(html, 'title', meta.title, 'name');
    html = setMeta(html, 'description', meta.description, 'name');
    html = setMeta(html, 'robots', meta.robots || 'index, follow', 'name');
    html = setMeta(html, 'og:title', meta.title, 'property');
    html = setMeta(html, 'og:description', meta.description, 'property');
    html = setMeta(html, 'og:type', meta.ogType || 'website', 'property');
    const productImage = product ? getProductImage(product) : '';
    const openGraphImage = productImage || OG_IMAGE;
    html = setMeta(html, 'og:image', openGraphImage, 'property');
    html = setMeta(html, 'og:image:secure_url', openGraphImage, 'property');
    html = setMeta(html, 'og:image:type', getImageType(openGraphImage), 'property');
    if (productImage) {
      html = removeMeta(html, 'og:image:width');
      html = removeMeta(html, 'og:image:height');
    } else {
      html = setMeta(html, 'og:image:width', '1024', 'property');
      html = setMeta(html, 'og:image:height', '1024', 'property');
    }
    html = setMeta(html, 'twitter:title', meta.title, 'name');
    html = setMeta(html, 'twitter:description', meta.description, 'name');
    html = setMeta(html, 'twitter:image', openGraphImage, 'name');
    if (product) {
      html = setMeta(html, 'prerender-product-title', meta.title, 'name');
      html = setMeta(html, 'prerender-product-description', meta.description, 'name');
      html = setMeta(html, 'prerender-product-image', productImage, 'name');
      html = html.replace('<!-- SEO_PRERENDER_CONTENT -->', renderProductSnapshot(product));
      html = html.replace(/<h1 id="seo-h1-fallback"[\s\S]*?<\/h1>\s*/, '');
    } else {
      html = html.replace('<!-- SEO_PRERENDER_CONTENT -->', '');
    }
    html = setCanonical(html, canonical);

    const outDir = route === '/' ? distDir : path.join(distDir, route.replace(/^\//, ''));
    fs.mkdirSync(outDir, { recursive: true });
    const outPath = route === '/' ? path.join(outDir, 'index.html') : path.join(outDir, 'index.html');
    fs.writeFileSync(outPath, html, 'utf8');
    console.log(`Prerender${product ? ' product' : ' head'}:`, route, '->', outPath);
  }
}

main().catch(err => {
  console.error('Error en prerender:', err);
  process.exit(1);
});
