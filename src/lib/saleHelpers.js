import {
  buildCourierShareMap,
  calculateSaleProfit,
  calculateUnitBaseCost,
  getSaleUnits,
} from './calculations.js';
import { getTodayISODate, toFiniteNumber } from './format.js';

export const CORREIOS_TRACKING_URL = 'https://rastreamento.correios.com.br/app/index.php';

export function getProductUnitCost(product) {
  if (
    product?.unit_base_cost_brl !== null &&
    product?.unit_base_cost_brl !== undefined &&
    Number.isFinite(Number(product.unit_base_cost_brl))
  ) {
    return Math.max(0, Number(product.unit_base_cost_brl));
  }
  return calculateUnitBaseCost(product);
}

/**
 * Computes courier shares and per-sale profit metrics across the FULL unfiltered
 * sales + deliveries dataset FIRST, so downstream search/filter never distorts
 * a shared courier trip's total_units_in_delivery denominator.
 */
export function enrichSalesWithMetrics(sales = [], deliveries = []) {
  const deliveriesById = new Map();
  for (const delivery of deliveries) {
    if (delivery?.id) {
      deliveriesById.set(delivery.id, delivery);
    }
  }

  const courierShareMap = buildCourierShareMap(deliveries, sales);

  return sales.map((sale) => {
    const courierShareBrl = sale?.id ? courierShareMap[sale.id] ?? 0 : 0;
    const metrics = calculateSaleProfit(sale, courierShareBrl);
    const delivery = sale?.delivery_id ? deliveriesById.get(sale.delivery_id) ?? null : null;

    return {
      ...sale,
      delivery,
      metrics,
    };
  });
}

export function filterEnrichedSales(
  enrichedSales = [],
  { searchQuery = '', courierFilter = 'ALL' } = {},
) {
  const query = String(searchQuery || '').trim().toLowerCase();

  return enrichedSales.filter((sale) => {
    const hasCourier = Boolean(sale?.delivery_id);
    if (courierFilter === 'WITH_COURIER' && !hasCourier) return false;
    if (courierFilter === 'NO_COURIER' && hasCourier) return false;

    if (!query) return true;

    const customer = String(sale?.customer_name || '').toLowerCase();
    const tracking = String(sale?.tracking_code || '').toLowerCase();
    if (customer.includes(query) || tracking.includes(query)) {
      return true;
    }

    const items = sale?.sale_items || [];
    return items.some((item) => {
      const productName = String(item?.products?.name || '').toLowerCase();
      const productCategory = String(item?.products?.category || '').toLowerCase();
      return productName.includes(query) || productCategory.includes(query);
    });
  });
}

export function summarizeEnrichedSales(enrichedSales = []) {
  let totalRevenueBrl = 0;
  let netProfitBrl = 0;
  let profitPctSum = 0;
  let totalUnits = 0;

  for (const sale of enrichedSales) {
    const metrics = sale?.metrics || calculateSaleProfit(sale, 0);
    totalRevenueBrl += metrics.totalReceivedBrl;
    netProfitBrl += metrics.profitBrl;
    profitPctSum += metrics.profitPct;
    totalUnits += metrics.unitsCount;
  }

  const salesCount = enrichedSales.length;
  const averageProfitPct = salesCount > 0 ? profitPctSum / salesCount : 0;

  return {
    salesCount,
    totalUnits,
    totalRevenueBrl,
    netProfitBrl,
    averageProfitPct,
  };
}

function parseStrictNonNegative(raw) {
  if (raw === '' || raw === null || raw === undefined) return Number.NaN;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function parseStrictInteger(raw) {
  if (raw === '' || raw === null || raw === undefined) return Number.NaN;
  const parsed = Number(raw);
  return Number.isInteger(parsed) ? parsed : Number.NaN;
}

export function validateNewSalePayload(formValues, productsById = new Map(), { t = null } = {}) {
  const msg = (key, fallback, params) => (typeof t === 'function' ? t(key, params) : fallback);
  const errors = {};
  const itemErrors = {};

  const saleDate = String(formValues?.sale_date ?? '').trim() || getTodayISODate();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(saleDate)) {
    errors.sale_date = msg('validation.sale.dateInvalid', 'Enter a valid sale date (YYYY-MM-DD).');
  }

  const rawCustomer = String(formValues?.customer_name ?? '').trim();
  const customerName = rawCustomer ? rawCustomer : null;

  const totalReceivedBrl = parseStrictNonNegative(formValues?.total_received_brl);
  if (!Number.isFinite(totalReceivedBrl) || totalReceivedBrl < 0) {
    errors.total_received_brl = msg(
      'validation.sale.totalReceivedNonNegative',
      'Total amount received must be 0 or greater.',
    );
  }

  const rawTracking = String(formValues?.tracking_code ?? '').trim();
  const trackingCode = rawTracking ? rawTracking : null;

  const rawDeliveryId = String(formValues?.delivery_id ?? '').trim();
  const deliveryId = rawDeliveryId ? rawDeliveryId : null;

  const rows = Array.isArray(formValues?.items) ? formValues.items : [];
  if (rows.length === 0) {
    errors.items = msg('validation.sale.itemsRequired', 'Add at least one product to record a sale.');
  }

  const seenProductIds = new Set();
  const normalizedItems = [];

  rows.forEach((row, index) => {
    const rowError = {};
    const productId = String(row?.product_id ?? '').trim();
    const qty = parseStrictInteger(row?.quantity);

    if (!productId) {
      rowError.product_id = msg('validation.sale.selectProduct', 'Select a product.');
    } else if (!productsById.has(productId)) {
      rowError.product_id = msg('validation.sale.productNotFound', 'Selected product was not found.');
    } else if (seenProductIds.has(productId)) {
      rowError.product_id = msg(
        'validation.sale.duplicateProduct',
        'This product is already added in another line.',
      );
    } else {
      seenProductIds.add(productId);
    }

    const product = productId ? productsById.get(productId) : null;
    const available = Number(product?.quantity_available ?? 0);

    if (!Number.isInteger(qty) || qty < 1) {
      rowError.quantity = msg(
        'validation.sale.qtyMinOne',
        'Quantity must be a whole number of at least 1.',
      );
    } else if (product && available <= 0) {
      rowError.quantity = msg('validation.sale.noStock', 'This batch has no available stock.');
    } else if (product && qty > available) {
      rowError.quantity = msg(
        'validation.sale.insufficientStock',
        `Only ${available} unit${available === 1 ? '' : 's'} available in stock.`,
        { count: available },
      );
    }

    if (Object.keys(rowError).length > 0) {
      itemErrors[index] = rowError;
    } else {
      normalizedItems.push({
        product_id: productId,
        quantity: qty,
      });
    }
  });

  const hasItemErrors = Object.keys(itemErrors).length > 0;
  const isValid = Object.keys(errors).length === 0 && !hasItemErrors && normalizedItems.length > 0;

  return {
    isValid,
    errors,
    itemErrors,
    rpcParams: isValid
      ? {
          p_sale_date: saleDate,
          p_customer_name: customerName,
          p_total_received_brl: totalReceivedBrl,
          p_tracking_code: trackingCode,
          p_delivery_id: deliveryId,
          p_items: normalizedItems,
        }
      : null,
  };
}

export function validateEditSalePayload(formValues, { t = null } = {}) {
  const msg = (key, fallback, params) => (typeof t === 'function' ? t(key, params) : fallback);
  const errors = {};

  const saleDate = String(formValues?.sale_date ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(saleDate)) {
    errors.sale_date = msg('validation.sale.dateInvalid', 'Enter a valid sale date (YYYY-MM-DD).');
  }

  const rawCustomer = String(formValues?.customer_name ?? '').trim();
  const customerName = rawCustomer ? rawCustomer : null;

  const totalReceivedBrl = parseStrictNonNegative(formValues?.total_received_brl);
  if (!Number.isFinite(totalReceivedBrl) || totalReceivedBrl < 0) {
    errors.total_received_brl = msg(
      'validation.sale.totalReceivedNonNegative',
      'Total amount received must be 0 or greater.',
    );
  }

  const rawTracking = String(formValues?.tracking_code ?? '').trim();
  const trackingCode = rawTracking ? rawTracking : null;

  const rawDeliveryId = String(formValues?.delivery_id ?? '').trim();
  const deliveryId = rawDeliveryId ? rawDeliveryId : null;

  const isValid = Object.keys(errors).length === 0;

  return {
    isValid,
    errors,
    payload: isValid
      ? {
          sale_date: saleDate,
          customer_name: customerName,
          total_received_brl: totalReceivedBrl,
          tracking_code: trackingCode,
          delivery_id: deliveryId,
        }
      : null,
  };
}

export function previewNewSaleMetrics(
  formValues,
  productsById = new Map(),
  deliveries = [],
  existingSales = [],
) {
  const rows = Array.isArray(formValues?.items) ? formValues.items : [];

  let totalUnits = 0;
  let itemsCostBrl = 0;
  const stockImpacts = [];

  for (const row of rows) {
    const product = row?.product_id ? productsById.get(row.product_id) : null;
    if (!product) continue;

    const qty = Math.max(0, Math.trunc(toFiniteNumber(row.quantity, 0)));
    const unitCost = getProductUnitCost(product);
    const available = Math.max(0, Number(product.quantity_available) || 0);

    totalUnits += qty;
    itemsCostBrl += qty * unitCost;
    stockImpacts.push({
      productId: product.id,
      name: product.name,
      origin: product.origin,
      before: available,
      after: Math.max(0, available - qty),
      deducted: qty,
      exceedsStock: qty > available,
    });
  }

  const deliveryId = String(formValues?.delivery_id || '').trim() || null;
  let estimatedCourierShareBrl = 0;

  if (deliveryId && totalUnits > 0) {
    const delivery = deliveries.find((d) => d.id === deliveryId);
    if (delivery) {
      const existingDeliveryUnits = existingSales
        .filter((s) => s.delivery_id === deliveryId)
        .reduce((sum, s) => sum + getSaleUnits(s), 0);
      const projectedTotalUnits = existingDeliveryUnits + totalUnits;
      if (projectedTotalUnits > 0) {
        estimatedCourierShareBrl =
          (Math.max(0, toFiniteNumber(delivery.fee_brl, 0)) / projectedTotalUnits) * totalUnits;
      }
    }
  }

  const totalCostBrl = itemsCostBrl + estimatedCourierShareBrl;
  const hasReceivedAmount =
    formValues?.total_received_brl !== '' &&
    formValues?.total_received_brl !== null &&
    formValues?.total_received_brl !== undefined &&
    Number.isFinite(Number(formValues.total_received_brl));
  const totalReceivedBrl = hasReceivedAmount ? Math.max(0, Number(formValues.total_received_brl)) : 0;
  const estimatedProfitBrl = totalReceivedBrl - totalCostBrl;
  const estimatedProfitPct = totalCostBrl > 0 ? (estimatedProfitBrl / totalCostBrl) * 100 : 0;

  return {
    totalUnits,
    itemsCostBrl,
    estimatedCourierShareBrl,
    totalCostBrl,
    hasReceivedAmount,
    totalReceivedBrl,
    estimatedProfitBrl,
    estimatedProfitPct,
    stockImpacts,
  };
}
