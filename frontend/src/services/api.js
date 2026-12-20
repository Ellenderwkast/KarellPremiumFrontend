import axios from 'axios';
import { useAuthStore } from '../store/authStore';

const isDev = import.meta.env.DEV;

const PRODUCTION_HOSTS = new Set(['karellpremium.com.co', 'www.karellpremium.com.co']);

const normalizeApiUrl = value => {
  const rawValue = String(value || '').trim();
  if (!rawValue) return '';

  if (rawValue.startsWith('/')) {
    return rawValue.replace(/\/+$/, '') || '/api';
  }

  const withoutTrailingSlash = rawValue.replace(/\/+$/, '');
  return /\/api$/i.test(withoutTrailingSlash) ? withoutTrailingSlash : `${withoutTrailingSlash}/api`;
};

const getRuntimeApiOverride = () => {
  if (typeof window === 'undefined') return '';

  try {
    const localOverride = window.localStorage?.getItem('NGROK_API_URL');
    if (localOverride) {
      return normalizeApiUrl(localOverride);
    }
  } catch (error) {
    if (isDev) console.warn('No se pudo leer NGROK_API_URL desde localStorage:', error);
  }

  const runtimeEnvUrl = window.__ENV__?.VITE_API_URL;
  return normalizeApiUrl(runtimeEnvUrl);
};

const getApiBaseUrl = () => normalizeApiUrl(API_URL).replace(/\/api$/i, '');

// Detecta la URL del API dinámicamente en tiempo de ejecución
const getApiUrl = () => {
  if (isDev) {
    console.log('window.location:', {
    href: window.location.href,
    hostname: window.location.hostname,
    port: window.location.port,
    origin: window.location.origin
    });
  }

  const runtimeApiOverride = getRuntimeApiOverride();
  if (runtimeApiOverride) {
    if (isDev) {
      console.log('ℹ️ API URL desde runtime override:', runtimeApiOverride);
    }
    return runtimeApiOverride;
  }

  const hostname = window.location.hostname;
  const port = window.location.port;
  const protocol = window.location.protocol;
  const normalizedEnvApiUrl = normalizeApiUrl(import.meta.env.VITE_API_URL);

  if (PRODUCTION_HOSTS.has(hostname)) {
    if (normalizedEnvApiUrl && !/onrender\.com/i.test(normalizedEnvApiUrl)) {
      if (isDev) console.log('ℹ️ API URL de producción desde .env válida:', normalizedEnvApiUrl);
      return normalizedEnvApiUrl;
    }
    const url = `${window.location.origin}/api`;
    if (isDev) console.log('ℹ️ API URL (same-origin producción fallback):', url);
    return url;
  }

  // 1) Si hay variable de entorno explícita, usarla
  if (normalizedEnvApiUrl) {
    if (isDev) {
      console.log('ℹ️ API URL desde .env:', normalizedEnvApiUrl);
    }
    return normalizedEnvApiUrl;
  }

  // 2) Detección dinámica
  // Si estamos en localhost o 127.0.0.1, siempre usar puerto 4000
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    const url = `${protocol}//localhost:4000/api`;
    if (isDev) console.log('ℹ️ API URL (localhost):', url);
    return url;
  }
  
  // Si está en el mismo origen (ngrok/producción), usar /api
  if (port === '' || port === '80' || port === '443') {
    const url = `${window.location.origin}/api`;
    if (isDev) console.log('ℹ️ API URL (producción/ngrok):', url);
    return url;
  }
  
  // Otras direcciones IP en desarrollo: usar puerto 4000
  const url = `${protocol}//${hostname}:4000/api`;
  if (isDev) {
    console.log('ℹ️ API URL (desarrollo con IP):', url);
    console.log('  - Protocol:', protocol);
    console.log('  - Hostname:', hostname);
  }
  return url;
};

export const API_URL = getApiUrl();
if (isDev) console.log('API_URL configurada:', API_URL);

// Helper para obtener URL completa de archivos estáticos
export const getStaticUrl = path => {
  if (!path) return '';

  // 0) Si viene como objeto (por ejemplo { url, path } desde backend),
  //    intentar extraer una cadena útil antes de continuar.
  if (typeof path === 'object') {
    try {
      const isFileLike = typeof File !== 'undefined' && (path instanceof File || path instanceof Blob);
      if (!isFileLike) {
        const candidates = ['url', 'path', 'image', 'src'];
        for (const key of candidates) {
          const v = path[key];
          if (typeof v === 'string' && v.trim()) {
            return getStaticUrl(v.trim());
          }
        }
        const firstString = Object.values(path).find(v => typeof v === 'string' && v.trim());
        if (firstString) {
          return getStaticUrl(firstString.trim());
        }
      }
    } catch (e) {
      // continuar con el flujo normal abajo
    }
  }

  let p = typeof path === 'string' ? path : String(path || '');
  p = p.trim();
  if (!p) return '';

  // Normalizar posibles rutas tipo Windows (backslashes, paths absolutos del servidor)
  if (p.includes('\\')) {
    p = p.replace(/\\/g, '/');
  }
  const lower = p.toLowerCase();
  const idxUploads = lower.indexOf('/uploads/');
  const idxImages = lower.indexOf('/images/');
  if (idxUploads !== -1) {
    p = p.slice(idxUploads);
  } else if (idxImages !== -1) {
    p = p.slice(idxImages);
  }

  // 1) URLs absolutas (http/https):
  //    - Si apuntan a /uploads o /images en una IP/LAN antigua, normalizamos
  //      a la base de VITE_API_URL cuando esté definida.
  if (p.startsWith('http://') || p.startsWith('https://')) {
    try {
      const parsed = new URL(p);
      const pathname = parsed.pathname || '';
      if (pathname.startsWith('/uploads') || pathname.startsWith('/images')) {
        const apiBaseUrl = getApiBaseUrl();
        if (apiBaseUrl) {
          const base = apiBaseUrl;
          const fullUrl = `${base}${pathname}`;
          if (isDev) console.log(`getStaticUrl(absolute-normalized) '${p}' => '${fullUrl}'`);
          return fullUrl;
        }
        // si no hay URL base del API, devolver la ruta tal cual
        return p;
      }
    } catch (e) {
      return p;
    }
    return p; // otras URLs externas se respetan tal cual
  }

  // 2) Data URI (previews locales)
  if (p.startsWith('data:')) return p;

  // 3) Rutas absolutas manejadas por nuestros servidores
  if (p.startsWith('/')) {
    const origin = window.location.origin;

    // 3.a) /images/... → normalmente estáticos del frontend (Vite / Vercel)
    //     pero conservando compatibilidad con escenarios LAN antiguos.
    if (p.startsWith('/images/')) {
      try {
        const resolvedApiUrl = normalizeApiUrl(API_URL);

        if (resolvedApiUrl) {
          // Si tenemos una URL efectiva del API, decidimos según el host:
          // - Si API y frontend comparten origen → usar ese origen.
          // - Si son distintos (ej: Vercel + Render) → servir desde el origen del frontend.
          try {
            const apiUrl = new URL(resolvedApiUrl, window.location.origin);
            const apiOrigin = apiUrl.origin;
            if (apiOrigin === origin) {
              const fullUrl = `${apiOrigin}${p}`;
              if (isDev) console.log(`getStaticUrl(images same-origin) '${p}' => '${fullUrl}'`);
              return fullUrl;
            }
            const fullUrl = `${origin}${p}`;
            if (isDev) console.log(`getStaticUrl(images frontend-origin) '${p}' => '${fullUrl}'`);
            return fullUrl;
          } catch {
            const fullUrl = `${origin}${p}`;
            if (isDev) console.log(`getStaticUrl(images origin-fallback) '${p}' => '${fullUrl}'`);
            return fullUrl;
          }
        }

        // Sin URL efectiva del API: mantener el comportamiento previo
        const hostname = window.location.hostname;
        // Cuando el navegador está en 'localhost' preferimos servir desde Vite
        if (hostname === 'localhost' || hostname === '127.0.0.1') {
          const fullUrl = `${origin}${p}`;
          if (isDev) console.log(`getStaticUrl(images dev-localhost) '${p}' => '${fullUrl}'`);
          return fullUrl;
        }

        // Para dispositivos en la LAN que visitan la web a través de la IP del host,
        // asumir que el backend escucha en el puerto 4000 en la misma IP del host.
        const proto = window.location.protocol;
        const fullUrl = `${proto}//${hostname}:4000${p}`;
        if (isDev) console.log(`getStaticUrl(images lan-4000) '${p}' => '${fullUrl}'`);
        return fullUrl;
      } catch (e) {
        const hostname = window.location.hostname;
        const port = window.location.port || (window.location.protocol === 'https:' ? 443 : 80);
        const baseUrl = `${window.location.protocol}//${hostname}${port && port !== '80' && port !== '443' ? ':' + port : ''}`;
        const fullUrl = `${baseUrl}${p}`;
        if (isDev) console.log(`getStaticUrl(images-fallback) '${p}' => '${fullUrl}'`);
        return fullUrl;
      }
    }

    // 3.b) /uploads/... y otras rutas absolutas → siempre desde el backend
    const baseUrl = getApiBaseUrl();
    const fullUrl = `${baseUrl}${p}`;
    if (isDev) console.log(`getStaticUrl('${p}') => '${fullUrl}'`);
    return fullUrl;
  }

  // 4) Rutas relativas conocidas: normalizar prefijos "uploads/" o "images/" a rutas absolutas
  //    para que se beneficien de la lógica anterior.
  const cleaned = p.replace(/^\.\//, '');
  if (cleaned.startsWith('uploads/')) {
    const normalized = `/${cleaned}`;
    if (isDev) console.log(`getStaticUrl(relative-uploads) '${p}' => '${normalized}'`);
    return getStaticUrl(normalized);
  }
  if (cleaned.startsWith('images/')) {
    const normalized = `/${cleaned}`;
    if (isDev) console.log(`getStaticUrl(relative-images) '${p}' => '${normalized}'`);
    return getStaticUrl(normalized);
  }

  // 5) Otras rutas relativas: asumir que apuntan al backend (por ejemplo
  //    "avatars/..", "profile-images/..."), construyendo la URL con la
  //    base de API_URL sin el sufijo "/api".
  const baseUrl = getApiBaseUrl();
  const normalizedRelative = cleaned.replace(/^\/+/, '');
  const fullUrl = `${baseUrl}/${normalizedRelative}`;
  if (isDev) console.log(`getStaticUrl(relative-backend) '${p}' => '${fullUrl}'`);
  return fullUrl;
};

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'ngrok-skip-browser-warning': 'true'
  }
});

api.interceptors.request.use(config => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  config.headers['ngrok-skip-browser-warning'] = 'true';
  return config;
});

export const authService = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  register: userData => api.post('/auth/register', userData),
  logout: () => useAuthStore.getState().logout(),
  getProfile: () => api.get('/auth/me'),
  updateProfile: data => api.patch('/auth/me', data),
  createFromOrder: data => api.post('/auth/create-from-order', data),
  getAllUsers: () => api.get('/auth/users'),
  createUser: data => api.post('/auth/users', data),
  updateUserRole: (id, isAdmin) => api.patch(`/auth/users/${id}/role`, { isAdmin }),
  deleteUser: id => api.delete(`/auth/users/${id}`),
  // Login con Google
  loginWithGoogle: credential => api.post('/auth/google', { credential })
};

let productListRequest = null;

const getAllProducts = () => {
  if (!productListRequest) {
    productListRequest = api.get('/products').finally(() => {
      productListRequest = null;
    });
  }
  return productListRequest;
};

export const productService = {
  getAll: getAllProducts,
  getAllAdmin: () => api.get('/products/admin'),
  getById: slugOrId => api.get(`/products/${slugOrId}`),
  getByIdAdmin: id => api.get(`/products/admin/${id}`),
  search: query => api.get('/products/search', { params: { q: query } }),
  searchAdmin: query => api.get('/products/admin/search', { params: { q: query } }),
  create: data => api.post('/products', data),
  update: (id, data) => api.put(`/products/${id}`, data),
  delete: id => api.delete(`/products/${id}`),
  reorder: productIds => api.patch('/products/admin/reorder', { productIds }),
  adjustStock: (id, data) => api.patch(`/products/${id}/stock`, data)
  ,
  uploadImage: (formData, config = {}) => api.post('/products/upload-image', formData, config)
};

export const promotionService = {
  getActive: () => api.get('/promotions'),
  getAllAdmin: () => api.get('/promotions/admin'),
  create: promotion => api.post('/promotions', promotion),
  update: (id, promotion) => api.put(`/promotions/${id}`, promotion),
  delete: id => api.delete(`/promotions/${id}`)
};

export const productLabelService = {
  getCatalog: () => api.get('/product-labels/catalog'),
  updateCodeFields: (id, fields) => api.patch(`/product-labels/codes/${id}`, { fields }),
  getTemplates: () => api.get('/product-labels/templates'),
  createTemplate: template => api.post('/product-labels/templates', template),
  updateTemplate: (id, template) => api.put(`/product-labels/templates/${id}`, template),
  deleteTemplate: id => api.delete(`/product-labels/templates/${id}`)
};

export const experienceCardService = {
  getPublic: () => api.get('/experience-cards'),
  getAllAdmin: () => api.get('/experience-cards/admin'),
  create: card => api.post('/experience-cards', card),
  update: (id, card) => api.put(`/experience-cards/${id}`, card),
  delete: id => api.delete(`/experience-cards/${id}`),
  reorder: ids => api.patch('/experience-cards/reorder', { ids })
};

export const adminSettingsService = {
  getPreferences: () => api.get('/site-settings/admin/preferences'),
  updatePreferences: preferences => api.put('/site-settings/admin/preferences', preferences),
  getHomepageBackground: () => api.get('/site-settings/homepage-background'),
  uploadHomepageBackground: formData => api.post('/site-settings/admin/homepage-background', formData),
  resetHomepageBackground: () => api.delete('/site-settings/admin/homepage-background'),
  getPublicLegalContent: () => api.get('/site-settings/legal-content'),
  getLegalContent: () => api.get('/site-settings/admin/legal-content'),
  updateLegalContent: (document, content) => api.put('/site-settings/admin/legal-content', { document, content })
};

export const orderService = {
  create: orderData => api.post('/orders', orderData),
  createManual: orderData => api.post('/orders/manual', orderData),
  getAll: () => api.get('/orders'),
  getAllAdmin: () => api.get('/orders/all'),
  getById: id => api.get(`/orders/${id}`),
  getGuest: (id, email) => api.get(`/orders/guest/${id}`, { params: { email } }),
  updateStatus: (id, status) => api.patch(`/orders/${id}`, { status }),
  updateProfitability: (id, operatingExpenses) => api.patch(`/orders/${id}/profitability`, { operatingExpenses }),
  update: (id, data) => api.put(`/orders/${id}`, data),
  delete: (id) => api.delete(`/orders/${id}`)
};

export const paymentService = {
  createWompi: data => api.post('/payments/wompi/create', data),
  signWompi: data => api.post('/payments/wompi/sign', data)
};

export const shippingService = {
  calculate: (city, items, department) => api.post('/shipping/calculate', { city, department, items }),
  cotizarCoordinadora: (data) => api.post('/coordinadora/cotizar', data)
};

export const productInterestService = {
  create: (data) => api.post('/product-interest', data),
  list: (params) => api.get('/product-interest', { params }),
  update: (id, data) => api.patch(`/product-interest/${id}`, data),
  delete: (id) => api.delete(`/product-interest/${id}`)
};

export const pqrService = {
  submit: data => api.post('/pqr', data)
};

export const reviewService = {
  listByProduct: (productId) => api.get(`/products/${productId}/reviews`),
  createForProduct: (productId, data) => api.post(`/products/${productId}/reviews`, data),
  update: (reviewId, data) => api.put(`/reviews/${reviewId}`, data),
  delete: (reviewId) => api.delete(`/reviews/${reviewId}`)
};

export default api;
