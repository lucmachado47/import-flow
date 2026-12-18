import { calculateDeliverySplit, getSaleUnits } from './calculations.js';
import { getTodayISODate, toFiniteNumber } from './format.js';

/**
 * Enriches each courier delivery with its linked sales, total units,
 * cost per unit, and exact per-sale courier share:
 *   per_sale_courier_share(S) = (D.fee_brl / total_units_in_delivery(D)) * units_in_sale(S)
 */
export function enrichDeliveriesWithSplit(deliveries = [], sales = []) {
  const salesByDeliveryId = new Map();

  for (const sale of sales) {
    if (!sale?.delivery_id) continue;
    if (!salesByDeliveryId.has(sale.delivery_id)) {
      salesByDeliveryId.set(sale.delivery_id, []);
    }
    salesByDeliveryId.get(sale.delivery_id).push(sale);
  }

  return deliveries.map((delivery) => {
    const linkedRaw = salesByDeliveryId.get(delivery.id) || [];
    const split = calculateDeliverySplit(delivery, linkedRaw);

    const linkedSales = linkedRaw.map((sale) => ({
      ...sale,
      unitsInSale: getSaleUnits(sale),
      courierShareBrl: split.sharesBySaleId[sale.id] ?? 0,
    }));

    return {
      ...delivery,
      feeBrl: split.feeBrl,
      totalUnits: split.totalUnits,
      costPerUnitBrl: split.costPerUnitBrl,
      linkedSalesCount: linkedSales.length,
      linkedSales,
    };
  });
}

export function summarizeDeliveries(enrichedDeliveries = []) {
  let totalSpendBrl = 0;
  let totalLinkedSales = 0;
  let totalUnitsShipped = 0;

  for (const delivery of enrichedDeliveries) {
    totalSpendBrl += Math.max(0, toFiniteNumber(delivery?.feeBrl ?? delivery?.fee_brl, 0));
    totalLinkedSales += Number(delivery?.linkedSalesCount ?? 0);
    totalUnitsShipped += Number(delivery?.totalUnits ?? 0);
  }

  const totalTrips = enrichedDeliveries.length;
  const avgCostPerUnitBrl = totalUnitsShipped > 0 ? totalSpendBrl / totalUnitsShipped : 0;

  return {
    totalTrips,
    totalSpendBrl,
    totalLinkedSales,
    totalUnitsShipped,
    avgCostPerUnitBrl,
  };
}

/**
 * Returns sales eligible to be linked in DeliveryModal:
 * - All unlinked sales (delivery_id === null)
 * - Plus sales currently linked to editingDeliveryId (when editing an existing trip)
 */
export function getSelectableSalesForDelivery(sales = [], editingDeliveryId = null) {
  return sales.filter(
    (sale) => !sale?.delivery_id || (editingDeliveryId && sale.delivery_id === editingDeliveryId),
  );
}

export function previewDeliverySplit(feeBrlInput, selectedSales = []) {
  const feeBrl = Math.max(0, toFiniteNumber(feeBrlInput, 0));
  const split = calculateDeliverySplit({ fee_brl: feeBrl }, selectedSales);

  const breakdown = selectedSales.map((sale) => ({
    saleId: sale.id,
    saleDate: sale.sale_date,
    customerName: sale.customer_name || null,
    unitsInSale: getSaleUnits(sale),
    totalReceivedBrl: toFiniteNumber(sale.total_received_brl, 0),
    courierShareBrl: split.sharesBySaleId[sale.id] ?? 0,
  }));

  return {
    feeBrl: split.feeBrl,
    selectedSalesCount: selectedSales.length,
    totalUnits: split.totalUnits,
    costPerUnitBrl: split.costPerUnitBrl,
    sharesBySaleId: split.sharesBySaleId,
    breakdown,
  };
}

export function validateDeliveryPayload(formValues, { editingDeliveryId = null, t = null } = {}) {
  const msg = (key, fallback, params) => (typeof t === 'function' ? t(key, params) : fallback);
  const errors = {};

  const deliveryDate = String(formValues?.delivery_date ?? '').trim() || getTodayISODate();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deliveryDate)) {
    errors.delivery_date = msg(
      'validation.delivery.dateInvalid',
      'Enter a valid delivery date (YYYY-MM-DD).',
    );
  }

  const rawFee = formValues?.fee_brl;
  const feeBrl =
    rawFee === '' || rawFee === null || rawFee === undefined ? Number.NaN : Number(rawFee);
  if (!Number.isFinite(feeBrl) || feeBrl < 0) {
    errors.fee_brl = msg(
      'validation.delivery.feeNonNegative',
      'Delivery fee must be 0 or greater.',
    );
  }

  const rawNotes = String(formValues?.notes ?? '').trim();
  const notes = rawNotes ? rawNotes : null;

  const rawSaleIds = Array.isArray(formValues?.sale_ids) ? formValues.sale_ids : [];
  const saleIds = Array.from(
    new Set(rawSaleIds.map((id) => String(id || '').trim()).filter(Boolean)),
  );

  const isValid = Object.keys(errors).length === 0;

  return {
    isValid,
    errors,
    rpcParams: isValid
      ? {
          p_delivery_id: editingDeliveryId || null,
          p_delivery_date: deliveryDate,
          p_fee_brl: feeBrl,
          p_notes: notes,
          p_sale_ids: saleIds,
        }
      : null,
  };
}