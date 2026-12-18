let activeIntlLocale = 'en-US';

export function setActiveIntlLocale(language) {
  const code = String(language || '').trim().toLowerCase();
  activeIntlLocale = code.startsWith('pt') ? 'pt-BR' : 'en-US';
  return activeIntlLocale;
}

export function getActiveIntlLocale() {
  return activeIntlLocale;
}

export function toFiniteNumber(value, fallback = 0) {
  if (value === null || value === undefined || value === '') return fallback;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeSpaces(text) {
  return String(text).replace(/\u00a0/g, ' ');
}

export function formatBRL(value, options = {}) {
  const {
    signed = false,
    minimumFractionDigits = 2,
    maximumFractionDigits = 2,
  } = options;

  const num = toFiniteNumber(value, 0);
  const absFormatted = normalizeSpaces(
    new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      minimumFractionDigits,
      maximumFractionDigits,
    }).format(Math.abs(num)),
  );

  if (num < 0) return `-${absFormatted}`;
  if (signed && num > 0) return `+${absFormatted}`;
  return absFormatted;
}

const CURRENCY_META = {
  BRL: { label: 'BRL', symbol: 'R$', locale: 'pt-BR', minDecimals: 2, maxDecimals: 2 },
  JPY: { label: 'JPY', symbol: '¥', locale: 'en-US', minDecimals: 0, maxDecimals: 2 },
  CNY: { label: 'CNY', symbol: '¥', locale: 'en-US', minDecimals: 2, maxDecimals: 2 },
  USD: { label: 'USD', symbol: '$', locale: 'en-US', minDecimals: 2, maxDecimals: 2 },
};

export function formatCurrency(value, currency = 'BRL', options = {}) {
  const code = String(currency || 'BRL').toUpperCase();
  if (code === 'BRL') {
    return formatBRL(value, options);
  }

  const meta = CURRENCY_META[code] || {
    label: code,
    symbol: '',
    locale: 'en-US',
    minDecimals: 2,
    maxDecimals: 2,
  };

  const num = toFiniteNumber(value, 0);
  const formattedNumber = new Intl.NumberFormat(meta.locale, {
    minimumFractionDigits: options.minimumFractionDigits ?? meta.minDecimals,
    maximumFractionDigits: options.maximumFractionDigits ?? meta.maxDecimals,
  }).format(Math.abs(num));

  const prefix = `${meta.label} ${meta.symbol}`;
  if (num < 0) return `-${prefix}${formattedNumber}`;
  if (options.signed && num > 0) return `+${prefix}${formattedNumber}`;
  return `${prefix}${formattedNumber}`;
}

export function formatFX(rate, options = {}) {
  const {
    minimumFractionDigits = 4,
    maximumFractionDigits = 6,
    locale = activeIntlLocale,
  } = options;

  const num = toFiniteNumber(rate, 0);
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(num);
}

export function formatFXPair(currency, rate) {
  const code = String(currency || 'BRL').toUpperCase();
  if (code === 'BRL') return '1 BRL = R$ 1,00';
  return `1 ${code} = R$ ${formatFX(rate)}`;
}

export function formatPercent(value, options = {}) {
  const {
    signed = false,
    minimumFractionDigits = 1,
    maximumFractionDigits = 1,
    locale = activeIntlLocale,
  } = options;

  const num = toFiniteNumber(value, 0);
  const absFormatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(Math.abs(num));

  if (num < 0) return `-${absFormatted}%`;
  if (signed && num > 0) return `+${absFormatted}%`;
  return `${absFormatted}%`;
}

export function formatInteger(value, options = {}) {
  const { locale = activeIntlLocale } = options;
  const num = Math.trunc(toFiniteNumber(value, 0));
  return new Intl.NumberFormat(locale).format(num);
}

export function formatDate(value, options = {}) {
  if (!value) return '—';

  let dateObj = null;

  if (value instanceof Date) {
    dateObj = value;
  } else if (typeof value === 'string') {
    const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
    if (isoDateOnly) {
      const year = Number(isoDateOnly[1]);
      const month = Number(isoDateOnly[2]) - 1;
      const day = Number(isoDateOnly[3]);
      dateObj = new Date(year, month, day);
    } else {
      dateObj = new Date(value);
    }
  } else {
    dateObj = new Date(value);
  }

  if (!dateObj || Number.isNaN(dateObj.getTime())) {
    return '—';
  }

  const { locale = activeIntlLocale, ...intlOptions } = options;

  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...intlOptions,
  }).format(dateObj);
}

export function getTodayISODate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}