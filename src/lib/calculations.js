import { toFiniteNumber } from './format.js';

export const DEFAULT_SETTINGS = Object.freeze({
  jpy_to_brl: 0.036,
  cny_to_brl: 0.78,
  usd_to_brl: 5.5,
  default_commission_brl: 0,
  default_delivery_fee_brl: 30,
});

export const ORIGIN_CURRENCIES = Object.freeze({
  BR: ['BRL'],
  JP: ['JPY', 'BRL'],
  CN: ['USD', 'CNY', 'BRL'],
});

export function getAllowedCurrencies(origin) {
  return ORIGIN_CURRENCIES[origin] || ['BRL'];
}

export function getExchangeRateForCurrency(currency, settings = DEFAULT_SETTINGS) {
  const code = String(currency || 'BRL').toUpperCase();
  const activeSettings = { ...DEFAULT_SETTINGS, ...(settings || {}) };

  if (code === 'BRL') return 1;
  if (code === 'JPY') return toFiniteNumber(activeSettings.jpy_to_brl, DEFAULT_SETTINGS.jpy_to_brl);
  if (code === 'CNY') return toFiniteNumber(activeSettings.cny_to_brl, DEFAULT_SETTINGS.cny_to_brl);
  if (code === 'USD') return toFiniteNumber(activeSettings.usd_to_brl, DEFAULT_SETTINGS.usd_to_brl);
  return 1;
}

/**
 * Computes batch total cost and unit base cost in BRL per SPEC.md Section 5.1:
 *   batch_product_brl = total_product_value * exchange_rate_used
 *   total_batch_cost_brl = batch_product_brl + intl_shipping_brl + import_tax_brl + commission_brl
 *   unit_base_cost_brl = total_batch_cost_brl / quantity_purchased
 *
 * Enforces BR extra costs = 0 and BRL exchange rate = 1.
 */
export function calculateBatchCosts({
  origin = 'BR',
  purchase_currency = 'BRL',
  total_product_value = 0,
  exchange_rate_used = 1,
  intl_shipping_brl = 0,
  import_tax_brl = 0,
  commission_brl = 0,
  quantity_purchased = 0,
} = {}) {
  const isDomestic = origin === 'BR';
  const currency = String(purchase_currency || 'BRL').toUpperCase();

  const quantityPurchased = Math.max(0, toFiniteNumber(quantity_purchased, 0));
  const totalProductValue = Math.max(0, toFiniteNumber(total_product_value, 0));
  const effectiveExchangeRate =
    currency === 'BRL' ? 1 : Math.max(0, toFiniteNumber(exchange_rate_used, 1));

  const effectiveIntlShippingBrl = isDomestic ? 0 : Math.max(0, toFiniteNumber(intl_shipping_brl, 0));
  const effectiveImportTaxBrl = isDomestic ? 0 : Math.max(0, toFiniteNumber(import_tax_brl, 0));
  const effectiveCommissionBrl = isDomestic ? 0 : Math.max(0, toFiniteNumber(commission_brl, 0));

  const batchProductBrl = totalProductValue * effectiveExchangeRate;
  const extraCostsBrl = effectiveIntlShippingBrl + effectiveImportTaxBrl + effectiveCommissionBrl;
  const totalBatchCostBrl = batchProductBrl + extraCostsBrl;
  const unitBaseCostBrl = quantityPurchased > 0 ? totalBatchCostBrl / quantityPurchased : 0;

  return {
    batchProductBrl,
    extraCostsBrl,
    totalBatchCostBrl,
    unitBaseCostBrl,
    effectiveExchangeRate,
    effectiveIntlShippingBrl,
    effectiveImportTaxBrl,
    effectiveCommissionBrl,
  };
}

export function calculateUnitBaseCost(params) {
  return calculateBatchCosts(params).unitBaseCostBrl;
}

/**
 * Suggested Price Simulator per SPEC.md Section 5.1:
 *   estimated_profit_brl = suggested_price_brl - unit_base_cost_brl
 *   estimated_profit_pct = unit_base_cost_brl > 0 ? (estimated_profit_brl / unit_base_cost_brl) * 100 : 0
 */
export function calculateSuggestedPriceSimulation(unitBaseCostBrl, suggestedPriceBrl) {
  const baseCost = Math.max(0, toFiniteNumber(unitBaseCostBrl, 0));
  const hasSuggestedPrice =
    suggestedPriceBrl !== null &&
    suggestedPriceBrl !== undefined &&
    suggestedPriceBrl !== '' &&
    Number.isFinite(Number(suggestedPriceBrl));

  if (!hasSuggestedPrice) {
    return {
      hasSuggestedPrice: false,
      unitBaseCostBrl: baseCost,
      suggestedPriceBrl: null,
      estimatedProfitBrl: 0,
      estimatedProfitPct: 0,
    };
  }

  const suggested = toFiniteNumber(suggestedPriceBrl, 0);
  const estimatedProfitBrl = suggested - baseCost;
  const estimatedProfitPct = baseCost > 0 ? (estimatedProfitBrl / baseCost) * 100 : 0;

  return {
    hasSuggestedPrice: true,
    unitBaseCostBrl: baseCost,
    suggestedPriceBrl: suggested,
    estimatedProfitBrl,
    estimatedProfitPct,
  };
}

export function getSaleUnits(sale) {
  const items = sale?.sale_items || sale?.items || [];
  return items.reduce((sum, item) => sum + Math.max(0, toFiniteNumber(item?.quantity, 0)), 0);
}

/**
 * Courier Delivery Cost Split per SPEC.md Section 5.3:
 *   per_sale_courier_share(S) =
 *     if S.delivery_id is null or total_units_in_delivery(D) === 0: 0.00
 *     else: (D.fee_brl / total_units_in_delivery(D)) * units_in_sale(S)
 */
export function calculateDeliverySplit(delivery, linkedSales = []) {
  const feeBrl = Math.max(0, toFiniteNumber(delivery?.fee_brl, 0));
  const totalUnits = linkedSales.reduce((sum, sale) => sum + getSaleUnits(sale), 0);
  const costPerUnitBrl = totalUnits > 0 ? feeBrl / totalUnits : 0;

  const sharesBySaleId = {};
  for (const sale of linkedSales) {
    if (!sale?.id) continue;
    const units = getSaleUnits(sale);
    sharesBySaleId[sale.id] = totalUnits > 0 ? costPerUnitBrl * units : 0;
  }

  return {
    feeBrl,
    totalUnits,
    costPerUnitBrl,
    sharesBySaleId,
  };
}

export function buildCourierShareMap(deliveries = [], sales = []) {
  const salesByDeliveryId = new Map();

  for (const sale of sales) {
    if (!sale?.delivery_id) continue;
    if (!salesByDeliveryId.has(sale.delivery_id)) {
      salesByDeliveryId.set(sale.delivery_id, []);
    }
    salesByDeliveryId.get(sale.delivery_id).push(sale);
  }

  const shareMap = {};
  for (const sale of sales) {
    if (sale?.id) {
      shareMap[sale.id] = 0;
    }
  }

  for (const delivery of deliveries) {
    if (!delivery?.id) continue;
    const linkedSales = salesByDeliveryId.get(delivery.id) || [];
    const { sharesBySaleId } = calculateDeliverySplit(delivery, linkedSales);
    Object.assign(shareMap, sharesBySaleId);
  }

  return shareMap;
}

/**
 * Per-Sale Profit per SPEC.md Section 5.4:
 *   items_cost_brl = SUM(item.quantity * item.unit_base_cost_brl)
 *   total_cost_brl = items_cost_brl + per_sale_courier_share(S)
 *   profit_brl = S.total_received_brl - total_cost_brl
 *   profit_pct = total_cost_brl > 0 ? (profit_brl / total_cost_brl) * 100 : 0
 */
export function calculateSaleProfit(sale, courierShareBrl = 0) {
  const items = sale?.sale_items || sale?.items || [];
  const unitsCount = getSaleUnits(sale);
  const itemsCostBrl = items.reduce(
    (sum, item) =>
      sum +
      Math.max(0, toFiniteNumber(item?.quantity, 0)) *
        Math.max(0, toFiniteNumber(item?.unit_base_cost_brl, 0)),
    0,
  );

  const hasCourier = Boolean(sale?.delivery_id);
  const effectiveCourierShareBrl = hasCourier ? Math.max(0, toFiniteNumber(courierShareBrl, 0)) : 0;
  const totalCostBrl = itemsCostBrl + effectiveCourierShareBrl;
  const totalReceivedBrl = Math.max(0, toFiniteNumber(sale?.total_received_brl, 0));
  const profitBrl = totalReceivedBrl - totalCostBrl;
  const profitPct = totalCostBrl > 0 ? (profitBrl / totalCostBrl) * 100 : 0;

  return {
    unitsCount,
    itemsCostBrl,
    courierShareBrl: effectiveCourierShareBrl,
    totalCostBrl,
    totalReceivedBrl,
    profitBrl,
    profitPct,
    hasCourier,
  };
}

/**
 * Dashboard KPIs per SPEC.md Section 5.4:
 * 1. Total Invested (BRL) = SUM(product.quantity_purchased * product.unit_base_cost_brl)
 * 2. Total Revenue (BRL) = SUM(sale.total_received_brl)
 * 3. Net Profit (BRL) = SUM(sale.profit_brl)
 * 4. Average Profit (%) = mean of sale.profit_pct across all sales (0 when no sales exist)
 * 5. Inventory Value (BRL) = SUM(product.quantity_available * product.unit_base_cost_brl)
 */
export function calculateDashboardKPIs({ products = [], sales = [], deliveries = [] } = {}) {
  let totalInvestedBrl = 0;
  let inventoryValueBrl = 0;
  let totalUnitsInStock = 0;

  for (const product of products) {
    const unitCost =
      product?.unit_base_cost_brl !== null &&
      product?.unit_base_cost_brl !== undefined &&
      Number.isFinite(Number(product.unit_base_cost_brl))
        ? Math.max(0, Number(product.unit_base_cost_brl))
        : calculateUnitBaseCost(product);

    const qtyPurchased = Math.max(0, toFiniteNumber(product?.quantity_purchased, 0));
    const qtyAvailable = Math.max(0, toFiniteNumber(product?.quantity_available, 0));

    totalInvestedBrl += qtyPurchased * unitCost;
    inventoryValueBrl += qtyAvailable * unitCost;
    totalUnitsInStock += qtyAvailable;
  }

  const courierShareMap = buildCourierShareMap(deliveries, sales);

  let totalRevenueBrl = 0;
  let netProfitBrl = 0;
  let profitPctSum = 0;

  const enrichedSales = sales.map((sale) => {
    const courierShare = sale?.id ? courierShareMap[sale.id] ?? 0 : 0;
    const metrics = calculateSaleProfit(sale, courierShare);

    totalRevenueBrl += metrics.totalReceivedBrl;
    netProfitBrl += metrics.profitBrl;
    profitPctSum += metrics.profitPct;

    return {
      ...sale,
      metrics,
    };
  });

  const totalSalesCount = sales.length;
  const averageProfitPct = totalSalesCount > 0 ? profitPctSum / totalSalesCount : 0;

  return {
    totalInvestedBrl,
    totalRevenueBrl,
    netProfitBrl,
    averageProfitPct,
    inventoryValueBrl,
    totalBatches: products.length,
    totalUnitsInStock,
    totalSalesCount,
    enrichedSales,
  };
}
