import {
  DEFAULT_SETTINGS,
  getAllowedCurrencies,
  getExchangeRateForCurrency,
} from './calculations.js';
import { getTodayISODate } from './format.js';

export const PRODUCT_ORIGINS = Object.freeze(['BR', 'JP', 'CN']);

export const ORIGIN_LABELS = Object.freeze({
  BR: 'Brazil (BR)',
  JP: 'Japan (JP)',
  CN: 'China (CN)',
});

export const ORIGIN_DEFAULT_CURRENCY = Object.freeze({
  BR: 'BRL',
  JP: 'JPY',
  CN: 'USD',
});

export function getDefaultCurrencyForOrigin(origin) {
  return ORIGIN_DEFAULT_CURRENCY[origin] || 'BRL';
}

export function isCurrencyAllowedForOrigin(origin, currency) {
  const allowed = getAllowedCurrencies(origin);
  return allowed.includes(String(currency || '').toUpperCase());
}

export function resolveCurrencyForOrigin(origin, currentCurrency) {
  const code = String(currentCurrency || '').toUpperCase();
  if (isCurrencyAllowedForOrigin(origin, code)) {
    return code;
  }
  return getDefaultCurrencyForOrigin(origin);
}

/**
 * Resolves the exchange_rate_used snapshot for a product batch:
 * - BRL always uses 1.
 * - On Edit, preserves existingProduct.exchange_rate_used when purchase_currency is unchanged.
 * - On Add (or when purchase_currency changes to another foreign currency on Edit), uses the
 *   current locked rate from settings.
 */
export function resolveBatchExchangeRate({
  mode = 'add',
  purchaseCurrency = 'BRL',
  settings = DEFAULT_SETTINGS,
  existingProduct = null,
} = {}) {
  const currency = String(purchaseCurrency || 'BRL').toUpperCase();
  if (currency === 'BRL') {
    return {
      rate: 1,
      source: 'brl',
    };
  }

  if (
    mode === 'edit' &&
    existingProduct &&
    String(existingProduct.purchase_currency || '').toUpperCase() === currency &&
    Number.isFinite(Number(existingProduct.exchange_rate_used)) &&
    Number(existingProduct.exchange_rate_used) > 0
  ) {
    return {
      rate: Number(existingProduct.exchange_rate_used),
      source: 'preserved',
    };
  }

  return {
    rate: getExchangeRateForCurrency(currency, settings),
    source: 'settings',
  };
}

function parseStrictNonNegativeNumber(raw) {
  if (raw === '' || raw === null || raw === undefined) return 0;
  const num = Number(raw);
  return Number.isFinite(num) ? num : Number.NaN;
}

function parseStrictInteger(raw) {
  if (raw === '' || raw === null || raw === undefined) return Number.NaN;
  const num = Number(raw);
  return Number.isInteger(num) ? num : Number.NaN;
}

export function buildProductPayload(
  formValues,
  { mode = 'add', settings = DEFAULT_SETTINGS, existingProduct = null, t = null } = {},
) {
  const msg = (key, fallback, params) => (typeof t === 'function' ? t(key, params) : fallback);
  const errors = {};

  const name = String(formValues?.name ?? '').trim();
  if (!name) {
    errors.name = msg('validation.product.nameRequired', 'Product name is required.');
  }

  const rawCategory = String(formValues?.category ?? '').trim();
  const category = rawCategory ? rawCategory : null;

  const origin = String(formValues?.origin ?? '').toUpperCase();
  if (!PRODUCT_ORIGINS.includes(origin)) {
    errors.origin = msg('validation.product.originInvalid', 'Origin must be BR, JP, or CN.');
  }

  const purchaseCurrency = String(formValues?.purchase_currency ?? '').toUpperCase();
  if (!errors.origin && !isCurrencyAllowedForOrigin(origin, purchaseCurrency)) {
    const emptyLabel = msg('validation.product.emptyCurrency', '(empty)');
    errors.purchase_currency = msg(
      'validation.product.currencyDisallowed',
      `Currency ${purchaseCurrency || '(empty)'} is not allowed for ${origin} origin.`,
      { currency: purchaseCurrency || emptyLabel, origin },
    );
  }

  const purchasedAt = String(formValues?.purchased_at ?? '').trim() || getTodayISODate();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(purchasedAt)) {
    errors.purchased_at = msg(
      'validation.product.purchasedAtInvalid',
      'Enter a valid purchase date (YYYY-MM-DD).',
    );
  }

  const quantityPurchased = parseStrictInteger(formValues?.quantity_purchased);
  if (!Number.isInteger(quantityPurchased) || quantityPurchased <= 0) {
    errors.quantity_purchased = msg(
      'validation.product.qtyPurchasedPositive',
      'Quantity purchased must be a whole number greater than 0.',
    );
  }

  let quantityAvailable = quantityPurchased;
  if (mode === 'edit') {
    quantityAvailable = parseStrictInteger(formValues?.quantity_available);
    if (!Number.isInteger(quantityAvailable) || quantityAvailable < 0) {
      errors.quantity_available = msg(
        'validation.product.qtyAvailableNonNegative',
        'Quantity available must be a whole number of 0 or more.',
      );
    } else if (Number.isInteger(quantityPurchased) && quantityAvailable > quantityPurchased) {
      errors.quantity_available = msg(
        'validation.product.qtyAvailableExceeds',
        'Quantity available cannot exceed quantity purchased.',
      );
    }
  }

  const totalProductValue =
    formValues?.total_product_value === '' ||
    formValues?.total_product_value === null ||
    formValues?.total_product_value === undefined
      ? Number.NaN
      : Number(formValues.total_product_value);

  if (!Number.isFinite(totalProductValue) || totalProductValue < 0) {
    errors.total_product_value = msg(
      'validation.product.totalValueNonNegative',
      'Total batch value must be 0 or greater.',
    );
  }

  const { rate: exchangeRateUsed } = resolveBatchExchangeRate({
    mode,
    purchaseCurrency,
    settings,
    existingProduct,
  });

  if (!Number.isFinite(exchangeRateUsed) || exchangeRateUsed <= 0) {
    errors.exchange_rate_used = msg(
      'validation.product.exchangeRatePositive',
      'Exchange rate must be greater than 0.',
    );
  }

  const isDomestic = origin === 'BR';
  let intlShippingBrl = 0;
  let importTaxBrl = 0;
  let commissionBrl = 0;

  if (!isDomestic) {
    intlShippingBrl = parseStrictNonNegativeNumber(formValues?.intl_shipping_brl);
    importTaxBrl = parseStrictNonNegativeNumber(formValues?.import_tax_brl);
    commissionBrl = parseStrictNonNegativeNumber(formValues?.commission_brl);

    if (!Number.isFinite(intlShippingBrl) || intlShippingBrl < 0) {
      errors.intl_shipping_brl = msg(
        'validation.product.intlShippingNonNegative',
        'International shipping must be 0 or greater.',
      );
    }
    if (!Number.isFinite(importTaxBrl) || importTaxBrl < 0) {
      errors.import_tax_brl = msg(
        'validation.product.importTaxNonNegative',
        'Import tax must be 0 or greater.',
      );
    }
    if (!Number.isFinite(commissionBrl) || commissionBrl < 0) {
      errors.commission_brl = msg(
        'validation.product.commissionNonNegative',
        'Exporter commission must be 0 or greater.',
      );
    }
  }

  let suggestedPriceBrl = null;
  const rawSuggested = formValues?.suggested_price_brl;
  if (rawSuggested !== '' && rawSuggested !== null && rawSuggested !== undefined) {
    const parsedSuggested = Number(rawSuggested);
    if (!Number.isFinite(parsedSuggested) || parsedSuggested < 0) {
      errors.suggested_price_brl = msg(
        'validation.product.suggestedPriceNonNegative',
        'Suggested selling price must be 0 or greater.',
      );
    } else {
      suggestedPriceBrl = parsedSuggested;
    }
  }

  const isValid = Object.keys(errors).length === 0;

  return {
    isValid,
    errors,
    payload: isValid
      ? {
          name,
          category,
          origin,
          quantity_purchased: quantityPurchased,
          quantity_available: quantityAvailable,
          purchase_currency: purchaseCurrency,
          total_product_value: totalProductValue,
          exchange_rate_used: purchaseCurrency === 'BRL' ? 1 : exchangeRateUsed,
          intl_shipping_brl: isDomestic ? 0 : intlShippingBrl,
          import_tax_brl: isDomestic ? 0 : importTaxBrl,
          commission_brl: isDomestic ? 0 : commissionBrl,
          suggested_price_brl: suggestedPriceBrl,
          purchased_at: purchasedAt,
        }
      : null,
  };
}

export function isForeignKeyDeleteError(error) {
  if (!error) return false;
  if (error.code === '23503') return true;
  const message = String(error.message || '').toLowerCase();
  const details = String(error.details || '').toLowerCase();
  return (
    message.includes('foreign key') ||
    message.includes('sale_items') ||
    details.includes('sale_items')
  );
}