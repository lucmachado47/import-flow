import {
  DEFAULT_SETTINGS,
  calculateBatchCosts,
  calculateSuggestedPriceSimulation,
  getAllowedCurrencies,
  getExchangeRateForCurrency,
} from './calculations.js';
import { enrichDeliveriesWithSplit } from './deliveryHelpers.js';
import { getTodayISODate, toFiniteNumber } from './format.js';
import {
  PRODUCT_ORIGINS,
  getDefaultCurrencyForOrigin,
  isCurrencyAllowedForOrigin,
} from './productHelpers.js';
import { enrichSalesWithMetrics } from './saleHelpers.js';

export const PRODUCTS_TEMPLATE_HEADERS = Object.freeze([
  'name',
  'category',
  'origin',
  'purchase_currency',
  'quantity_purchased',
  'quantity_available',
  'total_product_value',
  'exchange_rate_used',
  'intl_shipping_brl',
  'import_tax_brl',
  'commission_brl',
  'suggested_price_brl',
  'purchased_at',
]);

export const PRODUCTS_EXPORT_HEADERS = Object.freeze([
  'Purchased At',
  'Name',
  'Category',
  'Origin',
  'Purchase Currency',
  'Quantity Purchased',
  'Quantity Available',
  'Total Product Value',
  'Exchange Rate Used',
  'Product Value (BRL)',
  'Intl Shipping (BRL)',
  'Import Tax (BRL)',
  'Commission (BRL)',
  'Total Batch Cost (BRL)',
  'Unit Base Cost (BRL)',
  'Inventory Value (BRL)',
  'Suggested Price (BRL)',
  'Est. Profit (BRL)',
  'Est. Profit (%)',
]);

export const SALES_EXPORT_HEADERS = Object.freeze([
  'Sale Date',
  'Customer',
  'Type',
  'Items',
  'Total Units',
  'Total Received (BRL)',
  'Items Base Cost (BRL)',
  'Courier Status',
  'Courier Date',
  'Courier Share (BRL)',
  'Total Cost (BRL)',
  'Profit (BRL)',
  'Profit (%)',
  'Tracking Code',
]);

export const DELIVERIES_EXPORT_HEADERS = Object.freeze([
  'Delivery Date',
  'Delivery Fee (BRL)',
  'Linked Sales Count',
  'Total Units',
  'Cost per Unit (BRL)',
  'Linked Sales',
  'Notes',
]);

const HEADER_ALIASES = Object.freeze({
  // Name (EN & PT-BR)
  name: 'name',
  product_name: 'name',
  product: 'name',
  nome: 'name',
  nome_do_produto: 'name',
  nome_produto: 'name',
  produto: 'name',

  // Category (EN & PT-BR)
  category: 'category',
  variant: 'category',
  category_variant: 'category',
  categoria: 'category',
  variante: 'category',
  categoria_variante: 'category',

  // Origin (EN & PT-BR)
  origin: 'origin',
  country: 'origin',
  origem: 'origin',
  pais: 'origin',
  pais_de_origem: 'origin',

  // Purchase currency (EN & PT-BR)
  purchase_currency: 'purchase_currency',
  currency: 'purchase_currency',
  moeda_de_compra: 'purchase_currency',
  moeda_da_compra: 'purchase_currency',
  moeda_compra: 'purchase_currency',
  moeda: 'purchase_currency',

  // Quantity purchased (EN & PT-BR)
  quantity_purchased: 'quantity_purchased',
  qty_purchased: 'quantity_purchased',
  quantity: 'quantity_purchased',
  quantidade_comprada: 'quantity_purchased',
  qtd_comprada: 'quantity_purchased',
  qtde_comprada: 'quantity_purchased',
  quantidade: 'quantity_purchased',

  // Quantity available (EN & PT-BR)
  quantity_available: 'quantity_available',
  qty_available: 'quantity_available',
  stock: 'quantity_available',
  quantidade_disponivel: 'quantity_available',
  qtd_disponivel: 'quantity_available',
  qtde_disponivel: 'quantity_available',
  estoque_disponivel: 'quantity_available',
  estoque: 'quantity_available',
  disponivel: 'quantity_available',

  // Total product value (EN & PT-BR)
  total_product_value: 'total_product_value',
  batch_value: 'total_product_value',
  valor_total: 'total_product_value',
  valor_total_dos_produtos: 'total_product_value',
  valor_total_do_produto: 'total_product_value',
  valor_total_produtos: 'total_product_value',
  valor_total_do_lote: 'total_product_value',
  valor_do_lote: 'total_product_value',
  valor_lote: 'total_product_value',

  // Exchange rate used (EN & PT-BR)
  exchange_rate_used: 'exchange_rate_used',
  exchange_rate: 'exchange_rate_used',
  fx_rate: 'exchange_rate_used',
  taxa_de_cambio: 'exchange_rate_used',
  taxa_de_cambio_usada: 'exchange_rate_used',
  taxa_de_cambio_utilizada: 'exchange_rate_used',
  taxa_cambio: 'exchange_rate_used',
  cambio_usado: 'exchange_rate_used',
  cambio: 'exchange_rate_used',
  cotacao: 'exchange_rate_used',

  // International shipping BRL (EN & PT-BR)
  intl_shipping_brl: 'intl_shipping_brl',
  intl_shipping: 'intl_shipping_brl',
  international_shipping_brl: 'intl_shipping_brl',
  international_shipping: 'intl_shipping_brl',
  frete_internacional_brl: 'intl_shipping_brl',
  frete_internacional_r: 'intl_shipping_brl',
  frete_internacional: 'intl_shipping_brl',
  frete_intl_brl: 'intl_shipping_brl',
  frete_intl: 'intl_shipping_brl',
  frete: 'intl_shipping_brl',

  // Import tax BRL (EN & PT-BR)
  import_tax_brl: 'import_tax_brl',
  import_tax: 'import_tax_brl',
  imposto_de_importacao_brl: 'import_tax_brl',
  imposto_de_importacao_r: 'import_tax_brl',
  imposto_de_importacao: 'import_tax_brl',
  imposto_importacao_brl: 'import_tax_brl',
  imposto_importacao: 'import_tax_brl',
  taxa_de_importacao_brl: 'import_tax_brl',
  taxa_de_importacao: 'import_tax_brl',
  taxa_importacao: 'import_tax_brl',
  imposto_brl: 'import_tax_brl',
  imposto: 'import_tax_brl',

  // Commission BRL (EN & PT-BR)
  commission_brl: 'commission_brl',
  commission: 'commission_brl',
  comissao_brl: 'commission_brl',
  comissao_r: 'commission_brl',
  comissao: 'commission_brl',
  comissao_do_exportador_brl: 'commission_brl',
  comissao_do_exportador_r: 'commission_brl',
  comissao_do_exportador: 'commission_brl',
  comissao_exportador_brl: 'commission_brl',
  comissao_exportador: 'commission_brl',

  // Suggested price BRL (EN & PT-BR)
  suggested_price_brl: 'suggested_price_brl',
  suggested_price: 'suggested_price_brl',
  preco_sugerido_brl: 'suggested_price_brl',
  preco_sugerido_r: 'suggested_price_brl',
  preco_sugerido: 'suggested_price_brl',
  preco_sugerido_de_venda_brl: 'suggested_price_brl',
  preco_sugerido_de_venda_r: 'suggested_price_brl',
  preco_sugerido_de_venda: 'suggested_price_brl',
  preco_de_venda_sugerido_brl: 'suggested_price_brl',
  preco_de_venda_sugerido: 'suggested_price_brl',
  preco_venda_sugerido: 'suggested_price_brl',

  // Purchased at (EN & PT-BR)
  purchased_at: 'purchased_at',
  purchase_date: 'purchased_at',
  data_da_compra: 'purchased_at',
  data_de_compra: 'purchased_at',
  data_compra: 'purchased_at',
  comprado_em: 'purchased_at',
});

async function loadXlsx() {
  const mod = await import('xlsx');
  return mod?.default && mod.default.utils ? mod.default : mod;
}

function roundTo(value, decimals = 2) {
  const num = toFiniteNumber(value, 0);
  const factor = 10 ** decimals;
  return Math.round((num + Number.EPSILON) * factor) / factor;
}

function isBlankValue(value) {
  return value === null || value === undefined || String(value).trim() === '';
}

export function normalizeHeaderKey(rawKey) {
  const normalized = String(rawKey ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[\s./-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  return HEADER_ALIASES[normalized] || normalized;
}

function parseExcelNumeric(raw) {
  if (isBlankValue(raw)) return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : Number.NaN;
  }

  const trimmed = String(raw).trim();
  if (/^-?\d+,\d+$/.test(trimmed)) {
    const normalized = Number(trimmed.replace(',', '.'));
    return Number.isFinite(normalized) ? normalized : Number.NaN;
  }

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function isValidCalendarDate(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 1900 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function formatUtcISODate(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseExcelDateToISO(raw, defaultDate = getTodayISODate(), t = null) {
  const msg = (key, fallback, params) => (typeof t === 'function' ? t(key, params) : fallback);

  if (isBlankValue(raw)) {
    return { value: defaultDate, error: null };
  }

  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) {
      return {
        value: null,
        error: msg('validation.excel.dateInvalid', 'purchased_at must be a valid date (YYYY-MM-DD).'),
      };
    }
    return { value: formatUtcISODate(raw), error: null };
  }

  const numericSerial =
    typeof raw === 'number'
      ? raw
      : typeof raw === 'string' && /^\d+(\.\d+)?$/.test(raw.trim())
        ? Number(raw.trim())
        : null;

  if (numericSerial !== null) {
    const serialInt = Math.floor(numericSerial);
    if (!Number.isFinite(numericSerial) || serialInt < 1 || serialInt > 2958465) {
      return {
        value: null,
        error: msg(
          'validation.excel.dateInvalidSerial',
          'purchased_at contains an invalid Excel date serial.',
        ),
      };
    }
    // Excel 1900 date system includes the historical Lotus 1-2-3 leap day bug (day 60 = 1900-02-29).
    const epochMs = serialInt >= 60 ? Date.UTC(1899, 11, 30) : Date.UTC(1899, 11, 31);
    const parsedDate = new Date(epochMs + serialInt * 86400000);
    return { value: formatUtcISODate(parsedDate), error: null };
  }

  const text = String(raw).trim();
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(text);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (!isValidCalendarDate(year, month, day)) {
      return {
        value: null,
        error: msg(
          'validation.excel.dateInvalidCalendar',
          `purchased_at "${text}" is not a valid calendar date.`,
          { value: text },
        ),
      };
    }
    return {
      value: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      error: null,
    };
  }

  return {
    value: null,
    error: msg(
      'validation.excel.dateInvalidFormat',
      `purchased_at "${text}" must use YYYY-MM-DD format or an Excel date cell.`,
      { value: text },
    ),
  };
}

function getEffectiveProductUnitCost(product) {
  if (
    product?.unit_base_cost_brl !== null &&
    product?.unit_base_cost_brl !== undefined &&
    product?.unit_base_cost_brl !== '' &&
    Number.isFinite(Number(product.unit_base_cost_brl))
  ) {
    return Math.max(0, Number(product.unit_base_cost_brl));
  }
  return calculateBatchCosts(product).unitBaseCostBrl;
}

/**
 * Pure row builder for the "Products" worksheet in the full ledger export.
 */
export function buildProductsExportRows(products = []) {
  return products.map((product) => {
    const costs = calculateBatchCosts(product);
    const unitBaseCostBrl = getEffectiveProductUnitCost(product);
    const qtyPurchased = Math.max(0, Math.trunc(toFiniteNumber(product?.quantity_purchased, 0)));
    const qtyAvailable = Math.max(0, Math.trunc(toFiniteNumber(product?.quantity_available, 0)));
    const totalProductValue = Math.max(0, toFiniteNumber(product?.total_product_value, 0));
    const inventoryValueBrl = qtyAvailable * unitBaseCostBrl;
    const simulation = calculateSuggestedPriceSimulation(
      unitBaseCostBrl,
      product?.suggested_price_brl,
    );

    return {
      'Purchased At': product?.purchased_at || '',
      Name: product?.name || '',
      Category: product?.category || '',
      Origin: product?.origin || '',
      'Purchase Currency': String(product?.purchase_currency || 'BRL').toUpperCase(),
      'Quantity Purchased': qtyPurchased,
      'Quantity Available': qtyAvailable,
      'Total Product Value': roundTo(totalProductValue, 2),
      'Exchange Rate Used': roundTo(costs.effectiveExchangeRate, 6),
      'Product Value (BRL)': roundTo(costs.batchProductBrl, 2),
      'Intl Shipping (BRL)': roundTo(costs.effectiveIntlShippingBrl, 2),
      'Import Tax (BRL)': roundTo(costs.effectiveImportTaxBrl, 2),
      'Commission (BRL)': roundTo(costs.effectiveCommissionBrl, 2),
      'Total Batch Cost (BRL)': roundTo(costs.totalBatchCostBrl, 2),
      'Unit Base Cost (BRL)': roundTo(unitBaseCostBrl, 4),
      'Inventory Value (BRL)': roundTo(inventoryValueBrl, 2),
      'Suggested Price (BRL)': simulation.hasSuggestedPrice
        ? roundTo(simulation.suggestedPriceBrl, 2)
        : '',
      'Est. Profit (BRL)': simulation.hasSuggestedPrice
        ? roundTo(simulation.estimatedProfitBrl, 2)
        : '',
      'Est. Profit (%)': simulation.hasSuggestedPrice
        ? roundTo(simulation.estimatedProfitPct, 2)
        : '',
    };
  });
}

/**
 * Pure row builder for the "Sales" worksheet in the full ledger export.
 * Computes courier share and profit over the FULL sales + deliveries dataset.
 */
export function buildSalesExportRows(sales = [], deliveries = []) {
  const enrichedSales = enrichSalesWithMetrics(sales, deliveries);

  return enrichedSales.map((sale) => {
    const items = sale.sale_items || sale.items || [];
    const itemsSummary = items
      .map((item) => {
        const productName = item?.products?.name || item?.product_name || 'Product';
        const qty = Math.max(0, Math.trunc(toFiniteNumber(item?.quantity, 0)));
        return `${productName} x${qty}`;
      })
      .join('; ');

    const { metrics } = sale;

    return {
      'Sale Date': sale.sale_date || '',
      Customer: sale.customer_name || '',
      Type: items.length > 1 ? 'Bundle' : 'Single',
      Items: itemsSummary,
      'Total Units': metrics.unitsCount,
      'Total Received (BRL)': roundTo(metrics.totalReceivedBrl, 2),
      'Items Base Cost (BRL)': roundTo(metrics.itemsCostBrl, 2),
      'Courier Status': metrics.hasCourier ? 'Linked' : 'No courier',
      'Courier Date': sale.delivery?.delivery_date || '',
      'Courier Share (BRL)': roundTo(metrics.courierShareBrl, 2),
      'Total Cost (BRL)': roundTo(metrics.totalCostBrl, 2),
      'Profit (BRL)': roundTo(metrics.profitBrl, 2),
      'Profit (%)': roundTo(metrics.profitPct, 2),
      'Tracking Code': sale.tracking_code || '',
    };
  });
}

/**
 * Pure row builder for the "Deliveries" worksheet in the full ledger export.
 */
export function buildDeliveriesExportRows(deliveries = [], sales = []) {
  const enrichedDeliveries = enrichDeliveriesWithSplit(deliveries, sales);

  return enrichedDeliveries.map((delivery) => {
    const linkedSummary = delivery.linkedSales
      .map((sale) => {
        const customer = sale.customer_name || 'Unspecified';
        return `${customer} (${sale.unitsInSale}u, R$ ${roundTo(sale.courierShareBrl, 2).toFixed(2)})`;
      })
      .join('; ');

    return {
      'Delivery Date': delivery.delivery_date || '',
      'Delivery Fee (BRL)': roundTo(delivery.feeBrl, 2),
      'Linked Sales Count': delivery.linkedSalesCount,
      'Total Units': delivery.totalUnits,
      'Cost per Unit (BRL)': roundTo(delivery.costPerUnitBrl, 4),
      'Linked Sales': linkedSummary,
      Notes: delivery.notes || '',
    };
  });
}

export function buildProductsTemplateRows(sampleDate = getTodayISODate()) {
  return [
    {
      name: 'Pokemon Booster Box SV2a',
      category: 'Trading Cards',
      origin: 'JP',
      purchase_currency: 'JPY',
      quantity_purchased: 10,
      quantity_available: 10,
      total_product_value: 55000,
      exchange_rate_used: DEFAULT_SETTINGS.jpy_to_brl,
      intl_shipping_brl: 180,
      import_tax_brl: 120,
      commission_brl: 50,
      suggested_price_brl: 320,
      purchased_at: sampleDate,
    },
  ];
}

function buildWorksheetWithColumns(XLSX, rows, headers) {
  const worksheet = XLSX.utils.json_to_sheet(rows, { header: headers });
  worksheet['!cols'] = headers.map((header) => {
    let maxLength = String(header).length;
    for (const row of rows) {
      const cellValue = row?.[header];
      if (cellValue !== null && cellValue !== undefined) {
        const len = String(cellValue).length;
        if (len > maxLength) maxLength = len;
      }
    }
    return { wch: Math.min(Math.max(maxLength + 3, 12), 44) };
  });
  return worksheet;
}

/**
 * Generates and downloads `import-flow-export-YYYY-MM-DD.xlsx` with 3 tabs:
 * Products, Sales, and Deliveries. Lazy-loads SheetJS on demand.
 */
export async function exportLedgerWorkbook({
  products = [],
  sales = [],
  deliveries = [],
  filename,
} = {}) {
  const XLSX = await loadXlsx();

  const productRows = buildProductsExportRows(products);
  const salesRows = buildSalesExportRows(sales, deliveries);
  const deliveryRows = buildDeliveriesExportRows(deliveries, sales);

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    workbook,
    buildWorksheetWithColumns(XLSX, productRows, [...PRODUCTS_EXPORT_HEADERS]),
    'Products',
  );
  XLSX.utils.book_append_sheet(
    workbook,
    buildWorksheetWithColumns(XLSX, salesRows, [...SALES_EXPORT_HEADERS]),
    'Sales',
  );
  XLSX.utils.book_append_sheet(
    workbook,
    buildWorksheetWithColumns(XLSX, deliveryRows, [...DELIVERIES_EXPORT_HEADERS]),
    'Deliveries',
  );

  const targetFilename = filename || `import-flow-export-${getTodayISODate()}.xlsx`;
  XLSX.writeFile(workbook, targetFilename);

  return {
    filename: targetFilename,
    counts: {
      products: productRows.length,
      sales: salesRows.length,
      deliveries: deliveryRows.length,
    },
  };
}

/**
 * Generates and downloads `import-flow-products-template.xlsx` with 1 worksheet
 * ("Products"), canonical headers, and 1 realistic sample row. Lazy-loads SheetJS.
 */
export async function downloadProductsTemplate({
  filename = 'import-flow-products-template.xlsx',
  sampleDate = getTodayISODate(),
} = {}) {
  const XLSX = await loadXlsx();
  const sampleRows = buildProductsTemplateRows(sampleDate);
  const workbook = XLSX.utils.book_new();
  const worksheet = buildWorksheetWithColumns(XLSX, sampleRows, [...PRODUCTS_TEMPLATE_HEADERS]);

  XLSX.utils.book_append_sheet(workbook, worksheet, 'Products');
  XLSX.writeFile(workbook, filename);

  return { filename };
}

/**
 * Pure validator for parsed Excel product rows.
 * Enforces all Postgres constraints from 0001_initial_schema.sql and SPEC.md Section 5.5.
 * Computes preview `unit_base_cost_brl` while omitting it from `payload` (DB generated column).
 */
export function validateImportedProductRows(rawRows = [], settings = DEFAULT_SETTINGS, options = {}) {
  const activeSettings = { ...DEFAULT_SETTINGS, ...(settings || {}) };
  const defaultDate = options.defaultDate || getTodayISODate();
  const t = typeof options.t === 'function' ? options.t : null;
  const msg = (key, fallback, params) => (t ? t(key, params) : fallback);
  const evaluatedRows = [];

  rawRows.forEach((rawRow, index) => {
    const normalized = {};
    let hasAnyValue = false;

    for (const [key, value] of Object.entries(rawRow || {})) {
      if (key === '__rowNumber') continue;
      const canonicalKey = normalizeHeaderKey(key);
      if (!canonicalKey) continue;
      if (!isBlankValue(value)) {
        hasAnyValue = true;
      }
      if (normalized[canonicalKey] === undefined || isBlankValue(normalized[canonicalKey])) {
        normalized[canonicalKey] = value;
      }
    }

    if (!hasAnyValue) {
      return;
    }

    const rowNumber = Number.isInteger(rawRow?.__rowNumber) ? rawRow.__rowNumber : index + 2;
    const errors = [];
    const warnings = [];

    // 1. Name (required)
    const name = String(normalized.name ?? '').trim();
    if (!name) {
      errors.push(msg('validation.excel.nameRequired', 'name is required.'));
    }

    // 2. Category (optional)
    const rawCategory = String(normalized.category ?? '').trim();
    const category = rawCategory ? rawCategory : null;

    // 3. Origin (BR | JP | CN)
    const origin = String(normalized.origin ?? '').trim().toUpperCase();
    const validOrigin = PRODUCT_ORIGINS.includes(origin);
    if (!validOrigin) {
      errors.push(
        msg(
          'validation.excel.originInvalid',
          `origin must be one of BR, JP, or CN (received "${normalized.origin ?? ''}").`,
          { value: normalized.origin ?? '' },
        ),
      );
    }

    // 4. Purchase currency (sensible default when blank; validated against origin)
    let purchaseCurrency = String(normalized.purchase_currency ?? '').trim().toUpperCase();
    if (!purchaseCurrency && validOrigin) {
      purchaseCurrency = getDefaultCurrencyForOrigin(origin);
    }

    let validCurrency = false;
    if (validOrigin) {
      validCurrency = isCurrencyAllowedForOrigin(origin, purchaseCurrency);
      if (!validCurrency) {
        const allowed = getAllowedCurrencies(origin).join(', ');
        errors.push(
          msg(
            'validation.excel.currencyDisallowed',
            `purchase_currency "${purchaseCurrency}" is not allowed for origin ${origin} (allowed: ${allowed}).`,
            { currency: purchaseCurrency, origin, allowed },
          ),
        );
      }
    }

    // 5. Quantity purchased (integer > 0)
    const parsedQtyPurchased = parseExcelNumeric(normalized.quantity_purchased);
    const validQtyPurchased =
      parsedQtyPurchased !== null &&
      Number.isInteger(parsedQtyPurchased) &&
      parsedQtyPurchased > 0;

    if (!validQtyPurchased) {
      errors.push(
        msg(
          'validation.excel.qtyPurchasedPositive',
          'quantity_purchased must be a whole number greater than 0.',
        ),
      );
    }

    // 6. Quantity available (defaults to quantity_purchased when blank; 0 <= avail <= purchased)
    let quantityAvailable = validQtyPurchased ? parsedQtyPurchased : null;
    if (!isBlankValue(normalized.quantity_available)) {
      const parsedQtyAvail = parseExcelNumeric(normalized.quantity_available);
      if (parsedQtyAvail === null || !Number.isInteger(parsedQtyAvail) || parsedQtyAvail < 0) {
        errors.push(
          msg(
            'validation.excel.qtyAvailableNonNegative',
            'quantity_available must be a whole number of 0 or greater.',
          ),
        );
        quantityAvailable = null;
      } else if (validQtyPurchased && parsedQtyAvail > parsedQtyPurchased) {
        errors.push(
          msg(
            'validation.excel.qtyAvailableExceeds',
            'quantity_available cannot exceed quantity_purchased.',
          ),
        );
        quantityAvailable = parsedQtyAvail;
      } else {
        quantityAvailable = parsedQtyAvail;
      }
    }

    // 7. Total product value (required, >= 0)
    const parsedTotalValue = parseExcelNumeric(normalized.total_product_value);
    const validTotalValue =
      parsedTotalValue !== null && Number.isFinite(parsedTotalValue) && parsedTotalValue >= 0;

    if (!validTotalValue) {
      errors.push(
        msg(
          'validation.excel.totalValueNonNegative',
          'total_product_value must be a number of 0 or greater.',
        ),
      );
    }

    // 8. Exchange rate used (1 for BRL; positive number or Settings fallback for FX)
    let exchangeRateUsed = 1;
    let validExchangeRate = validCurrency;
    if (validCurrency) {
      if (purchaseCurrency === 'BRL') {
        exchangeRateUsed = 1;
        if (!isBlankValue(normalized.exchange_rate_used)) {
          const suppliedRate = parseExcelNumeric(normalized.exchange_rate_used);
          if (suppliedRate === null || !Number.isFinite(suppliedRate) || suppliedRate <= 0) {
            errors.push(
              msg(
                'validation.excel.exchangeRatePositive',
                'exchange_rate_used must be a positive number.',
              ),
            );
            validExchangeRate = false;
          } else if (Math.abs(suppliedRate - 1) > 1e-6) {
            warnings.push(
              msg(
                'validation.excel.brlRateWarning',
                `BRL purchases always use exchange_rate_used = 1 (supplied ${suppliedRate} was set to 1).`,
                { rate: suppliedRate },
              ),
            );
          }
        }
      } else if (isBlankValue(normalized.exchange_rate_used)) {
        const fallbackRate = getExchangeRateForCurrency(purchaseCurrency, activeSettings);
        if (!Number.isFinite(fallbackRate) || fallbackRate <= 0) {
          errors.push(
            msg(
              'validation.excel.noDefaultFx',
              `No valid default exchange rate configured for ${purchaseCurrency}.`,
              { currency: purchaseCurrency },
            ),
          );
          validExchangeRate = false;
        } else {
          exchangeRateUsed = fallbackRate;
        }
      } else {
        const suppliedRate = parseExcelNumeric(normalized.exchange_rate_used);
        if (suppliedRate === null || !Number.isFinite(suppliedRate) || suppliedRate <= 0) {
          errors.push(
            msg(
              'validation.excel.exchangeRateGtZero',
              'exchange_rate_used must be greater than 0.',
            ),
          );
          validExchangeRate = false;
        } else {
          exchangeRateUsed = suppliedRate;
        }
      }
    }

    // 9. Extra batch costs (BR forced to 0 with warning if non-zero supplied; JP/CN commission falls back to Settings)
    let intlShippingBrl = 0;
    let importTaxBrl = 0;
    let commissionBrl = 0;

    const parsedShipping = parseExcelNumeric(normalized.intl_shipping_brl);
    const parsedTax = parseExcelNumeric(normalized.import_tax_brl);
    const parsedCommission = parseExcelNumeric(normalized.commission_brl);

    const shippingBad =
      !isBlankValue(normalized.intl_shipping_brl) &&
      (!Number.isFinite(parsedShipping) || parsedShipping < 0);
    const taxBad =
      !isBlankValue(normalized.import_tax_brl) &&
      (!Number.isFinite(parsedTax) || parsedTax < 0);
    const commissionBad =
      !isBlankValue(normalized.commission_brl) &&
      (!Number.isFinite(parsedCommission) || parsedCommission < 0);

    if (shippingBad) {
      errors.push(
        msg('validation.excel.intlShippingNonNegative', 'intl_shipping_brl must be 0 or greater.'),
      );
    }
    if (taxBad) {
      errors.push(
        msg('validation.excel.importTaxNonNegative', 'import_tax_brl must be 0 or greater.'),
      );
    }
    if (commissionBad) {
      errors.push(
        msg('validation.excel.commissionNonNegative', 'commission_brl must be 0 or greater.'),
      );
    }

    if (origin === 'BR') {
      const hasNonZeroExtra =
        (Number.isFinite(parsedShipping) && parsedShipping > 0) ||
        (Number.isFinite(parsedTax) && parsedTax > 0) ||
        (Number.isFinite(parsedCommission) && parsedCommission > 0);

      if (hasNonZeroExtra) {
        warnings.push(
          msg(
            'validation.excel.brExtraCostsWarning',
            'Domestic (BR) batches do not incur international shipping, import tax, or commission; non-zero extra costs were forced to R$ 0.00.',
          ),
        );
      }

      intlShippingBrl = 0;
      importTaxBrl = 0;
      commissionBrl = 0;
    } else if (validOrigin) {
      intlShippingBrl = !isBlankValue(normalized.intl_shipping_brl) && !shippingBad ? parsedShipping : 0;
      importTaxBrl = !isBlankValue(normalized.import_tax_brl) && !taxBad ? parsedTax : 0;
      if (isBlankValue(normalized.commission_brl)) {
        commissionBrl = Math.max(0, toFiniteNumber(activeSettings.default_commission_brl, 0));
      } else if (!commissionBad) {
        commissionBrl = parsedCommission;
      }
    }

    // 10. Suggested price (optional, >= 0)
    let suggestedPriceBrl = null;
    if (!isBlankValue(normalized.suggested_price_brl)) {
      const parsedSuggested = parseExcelNumeric(normalized.suggested_price_brl);
      if (parsedSuggested === null || !Number.isFinite(parsedSuggested) || parsedSuggested < 0) {
        errors.push(
          msg(
            'validation.excel.suggestedPriceNonNegative',
            'suggested_price_brl must be 0 or greater.',
          ),
        );
      } else {
        suggestedPriceBrl = parsedSuggested;
      }
    }

    // 11. Purchased at (optional -> defaultDate; supports YYYY-MM-DD and Excel serial dates)
    const { value: purchasedAt, error: dateError } = parseExcelDateToISO(
      normalized.purchased_at,
      defaultDate,
      t,
    );
    if (dateError) {
      errors.push(dateError);
    }

    const isValid = errors.length === 0;

    // Preview costs (only meaningful when key math inputs are valid)
    const costs =
      validOrigin && validCurrency && validExchangeRate && validQtyPurchased && validTotalValue
        ? calculateBatchCosts({
            origin,
            purchase_currency: purchaseCurrency,
            total_product_value: parsedTotalValue,
            exchange_rate_used: exchangeRateUsed,
            intl_shipping_brl: intlShippingBrl,
            import_tax_brl: importTaxBrl,
            commission_brl: commissionBrl,
            quantity_purchased: parsedQtyPurchased,
          })
        : null;

    const preview = {
      name,
      category,
      origin: origin || String(normalized.origin ?? '').trim(),
      purchase_currency: purchaseCurrency || String(normalized.purchase_currency ?? '').trim(),
      quantity_purchased: validQtyPurchased ? parsedQtyPurchased : normalized.quantity_purchased,
      quantity_available: quantityAvailable,
      total_product_value: validTotalValue ? parsedTotalValue : normalized.total_product_value,
      exchange_rate_used: exchangeRateUsed,
      intl_shipping_brl: intlShippingBrl,
      import_tax_brl: importTaxBrl,
      commission_brl: commissionBrl,
      suggested_price_brl: suggestedPriceBrl,
      purchased_at: purchasedAt || String(normalized.purchased_at ?? '').trim(),
      total_batch_cost_brl: costs ? roundTo(costs.totalBatchCostBrl, 2) : null,
      unit_base_cost_brl: costs ? roundTo(costs.unitBaseCostBrl, 4) : null,
    };

    // DB insert payload strictly omits DB-generated column `unit_base_cost_brl`
    const payload = isValid
      ? {
          name,
          category,
          origin,
          quantity_purchased: parsedQtyPurchased,
          quantity_available: quantityAvailable,
          purchase_currency: purchaseCurrency,
          total_product_value: parsedTotalValue,
          exchange_rate_used: purchaseCurrency === 'BRL' ? 1 : exchangeRateUsed,
          intl_shipping_brl: origin === 'BR' ? 0 : intlShippingBrl,
          import_tax_brl: origin === 'BR' ? 0 : importTaxBrl,
          commission_brl: origin === 'BR' ? 0 : commissionBrl,
          suggested_price_brl: suggestedPriceBrl,
          purchased_at: purchasedAt,
        }
      : null;

    evaluatedRows.push({
      rowNumber,
      isValid,
      errors,
      warnings,
      preview,
      payload,
    });
  });

  const validRows = evaluatedRows.filter((row) => row.isValid);
  const invalidRows = evaluatedRows.filter((row) => !row.isValid);
  const withWarnings = evaluatedRows.filter((row) => row.warnings.length > 0).length;

  return {
    rows: evaluatedRows,
    validRows,
    invalidRows,
    summary: {
      total: evaluatedRows.length,
      valid: validRows.length,
      invalid: invalidRows.length,
      withWarnings,
    },
  };
}

/**
 * Parses an uploaded `.xlsx` / `.xls` File (first worksheet) and validates all
 * product rows against Postgres constraints and Settings defaults. Lazy-loads SheetJS.
 */
export async function parseProductsExcelFile(file, settings = DEFAULT_SETTINGS, options = {}) {
  const t = typeof options.t === 'function' ? options.t : null;
  const msg = (key, fallback, params) => (t ? t(key, params) : fallback);

  if (!file) {
    throw new Error(
      msg('validation.excel.chooseFile', 'Please choose an Excel (.xlsx or .xls) file to import.'),
    );
  }

  const XLSX = await loadXlsx();
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });

  if (!workbook?.SheetNames?.length) {
    throw new Error(
      msg('validation.excel.noSheets', 'The uploaded workbook does not contain any worksheets.'),
    );
  }

  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  if (!worksheet) {
    throw new Error(
      msg('validation.excel.unreadableSheet', `Unable to read worksheet "${sheetName}".`, {
        sheetName,
      }),
    );
  }

  const rangeStartRow = worksheet['!ref']
    ? XLSX.utils.decode_range(worksheet['!ref']).s.r
    : 0;

  const rawRows = XLSX.utils.sheet_to_json(worksheet, {
    defval: '',
    raw: true,
    blankrows: true,
  });

  const rowsWithLineNumbers = rawRows.map((row, idx) => ({
    ...row,
    __rowNumber: idx + rangeStartRow + 2,
  }));

  const validation = validateImportedProductRows(rowsWithLineNumbers, settings, options);

  return {
    fileName: file.name || 'products.xlsx',
    sheetName,
    ...validation,
  };
}