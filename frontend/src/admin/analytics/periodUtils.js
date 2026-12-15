export const SALES_CHANNELS = [
  { key: 'web', label: 'Web' },
  { key: 'whatsapp', label: 'WhatsApp' },
  { key: 'marketplace', label: 'Marketplace' },
  { key: 'mercadolibre', label: 'Mercado Libre' },
  { key: 'presencial', label: 'Presencial' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'tiktok', label: 'TikTok' },
  { key: 'other', label: 'Otro' }
];

export const RECOGNIZED_SALE_STATUSES = new Set(['paid', 'processing', 'shipped', 'delivered']);

const hasNumericValue = value => (
  value !== null &&
  value !== undefined &&
  String(value).trim() !== '' &&
  Number.isFinite(Number(value))
);

export const getOrderShippingRevenue = order => {
  const shipping = Number(order?.shippingCost);
  return Number.isFinite(shipping) && shipping > 0 ? shipping : 0;
};

export const getOrderProductRevenue = order => {
  const subtotal = Number(order?.subtotal);
  const total = Number(order?.total);
  const shipping = getOrderShippingRevenue(order);
  if (hasNumericValue(order?.subtotal) && subtotal >= 0 &&
      (subtotal > 0 || !hasNumericValue(order?.total) || total <= shipping)) {
    return Math.round((subtotal + Number.EPSILON) * 100) / 100;
  }
  if (hasNumericValue(order?.total) && total >= shipping) {
    return Math.round((total - shipping + Number.EPSILON) * 100) / 100;
  }
  return hasNumericValue(order?.subtotal) && subtotal >= 0 ? subtotal : 0;
};

export const getOrderTotalRevenue = order => {
  const total = Number(order?.total);
  const combinedRevenue = getOrderProductRevenue(order) + getOrderShippingRevenue(order);
  return hasNumericValue(order?.total) &&
      total >= 0 &&
      (total > 0 || combinedRevenue === 0) &&
      total + 0.01 >= combinedRevenue
    ? total
    : combinedRevenue;
};

export const parseAdminDate = value => {
  if (typeof value === 'string') {
    const mysqlDate = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)$/.exec(value);
    if (mysqlDate) return new Date(`${mysqlDate[1]}T${mysqlDate[2]}-05:00`);
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const startOfDay = date => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const addDays = (date, days) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

export const getPeriodBounds = (period, value) => {
  const now = new Date();
  let start;

  if (period === 'month') {
    const [year, month] = (value || '').split('-').map(Number);
    start = year && month ? new Date(year, month - 1, 1) : new Date(now.getFullYear(), now.getMonth(), 1);
  } else if (period === 'year') {
    const year = Number(value);
    start = new Date(Number.isInteger(year) && year >= 2000 ? year : now.getFullYear(), 0, 1);
  } else {
    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(value || '')
      ? new Date(`${value}T00:00:00`)
      : startOfDay(now);
    const day = startOfDay(Number.isNaN(parsedDate.getTime()) ? now : parsedDate);
    if (period === 'week') {
      start = addDays(day, -((day.getDay() + 6) % 7));
    } else {
      start = day;
    }
  }

  let end;
  let previousStart;
  if (period === 'day') {
    end = addDays(start, 1);
    previousStart = addDays(start, -1);
  } else if (period === 'week') {
    end = addDays(start, 7);
    previousStart = addDays(start, -7);
  } else if (period === 'month') {
    end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
    previousStart = new Date(start.getFullYear(), start.getMonth() - 1, 1);
  } else {
    end = new Date(start.getFullYear() + 1, 0, 1);
    previousStart = new Date(start.getFullYear() - 1, 0, 1);
  }

  const previousEnd = new Date(start);
  return { start, end, previousStart, previousEnd };
};

export const channelKey = order => {
  const rawChannel = String(order?.sourceChannel || 'web').trim().toLowerCase();
  return SALES_CHANNELS.some(channel => channel.key === rawChannel) ? rawChannel : 'other';
};

export const formatCurrency = value => `$${Number(value || 0).toLocaleString('es-CO', { maximumFractionDigits: 0 })}`;

export const formatPeriodRange = (start, end) => (
  `${start.toLocaleDateString('es-CO')} – ${new Date(end.getTime() - 1).toLocaleDateString('es-CO')}`
);
