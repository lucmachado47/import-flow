import { describe, expect, it } from 'vitest';
import { calculateDashboardKPIs, calculateSaleProfit } from './calculations.js';
import {
  enrichDeliveriesWithSplit,
  getSelectableSalesForDelivery,
  previewDeliverySplit,
  summarizeDeliveries,
  validateDeliveryPayload,
} from './deliveryHelpers.js';

describe('deliveryHelpers — multi-customer & multi-unit courier split', () => {
  const deliveries = [
    { id: 'del-1', delivery_date: '2026-12-18', fee_brl: 30, notes: 'Downtown Correios' },
    { id: 'del-empty', delivery_date: '2026-12-17', fee_brl: 30, notes: 'No sales linked yet' },
  ];

  const sales = [
    {
      id: 'sale-a',
      sale_date: '2026-12-18',
      customer_name: 'Alice',
      total_received_brl: 300,
      delivery_id: 'del-1',
      sale_items: [{ id: 'i1', quantity: 1, unit_base_cost_brl: 100 }],
    },
    {
      id: 'sale-b',
      sale_date: '2026-12-18',
      customer_name: 'Bob',
      total_received_brl: 700,
      delivery_id: 'del-1',
      sale_items: [
        { id: 'i2', quantity: 2, unit_base_cost_brl: 120 },
        { id: 'i3', quantity: 3, unit_base_cost_brl: 80 },
      ],
    },
    {
      id: 'sale-unlinked',
      sale_date: '2026-12-16',
      customer_name: 'Clara',
      total_received_brl: 180,
      delivery_id: null,
      sale_items: [{ id: 'i4', quantity: 2, unit_base_cost_brl: 50 }],
    },
  ];

  it('splits fee proportionally across different customers with single and bundled items', () => {
    const enriched = enrichDeliveriesWithSplit(deliveries, sales);
    const trip1 = enriched.find((d) => d.id === 'del-1');

    // total_units = 1 (Alice) + 5 (Bob: 2+3) = 6 -> costPerUnit = 30 / 6 = 5 BRL
    expect(trip1.totalUnits).toBe(6);
    expect(trip1.costPerUnitBrl).toBeCloseTo(5, 4);
    expect(trip1.linkedSalesCount).toBe(2);

    const alice = trip1.linkedSales.find((s) => s.id === 'sale-a');
    const bob = trip1.linkedSales.find((s) => s.id === 'sale-b');

    expect(alice.unitsInSale).toBe(1);
    expect(alice.courierShareBrl).toBeCloseTo(5, 4);
    expect(bob.unitsInSale).toBe(5);
    expect(bob.courierShareBrl).toBeCloseTo(25, 4);
    expect(alice.courierShareBrl + bob.courierShareBrl).toBeCloseTo(30, 4);
  });

  it('handles zero-unit / empty deliveries without division by zero', () => {
    const enriched = enrichDeliveriesWithSplit(deliveries, sales);
    const emptyTrip = enriched.find((d) => d.id === 'del-empty');

    expect(emptyTrip.totalUnits).toBe(0);
    expect(emptyTrip.costPerUnitBrl).toBe(0);
    expect(emptyTrip.linkedSales).toEqual([]);

    const summary = summarizeDeliveries(enriched);
    expect(summary.totalTrips).toBe(2);
    expect(summary.totalSpendBrl).toBeCloseTo(60, 4);
    expect(summary.totalLinkedSales).toBe(2);
    expect(summary.totalUnitsShipped).toBe(6);
    expect(summary.avgCostPerUnitBrl).toBeCloseTo(10, 4);
  });

  it('filters selectable sales cleanly for Add vs Edit modes', () => {
    // Add mode: only unlinked sales
    const forAdd = getSelectableSalesForDelivery(sales, null);
    expect(forAdd.map((s) => s.id)).toEqual(['sale-unlinked']);

    // Edit del-1: unlinked sales + sales already linked to del-1
    const forEditDel1 = getSelectableSalesForDelivery(sales, 'del-1');
    expect(forEditDel1.map((s) => s.id)).toEqual(['sale-a', 'sale-b', 'sale-unlinked']);

    // Edit del-empty: unlinked sales only (excludes sales belonging to del-1)
    const forEditEmpty = getSelectableSalesForDelivery(sales, 'del-empty');
    expect(forEditEmpty.map((s) => s.id)).toEqual(['sale-unlinked']);
  });

  it('previews live cost split accurately', () => {
    const preview = previewDeliverySplit('45', [sales[0], sales[2]]);
    // Alice (1u) + Clara (2u) = 3u -> 45 / 3 = 15/u
    expect(preview.totalUnits).toBe(3);
    expect(preview.costPerUnitBrl).toBeCloseTo(15, 4);
    expect(preview.sharesBySaleId['sale-a']).toBeCloseTo(15, 4);
    expect(preview.sharesBySaleId['sale-unlinked']).toBeCloseTo(30, 4);
  });
});

describe('deliveryHelpers — save_delivery_with_sales RPC validation', () => {
  it('builds exact RPC params for create and edit, deduplicating sale_ids', () => {
    const createRes = validateDeliveryPayload({
      delivery_date: '2026-12-18',
      fee_brl: '30.00',
      notes: '  Afternoon trip  ',
      sale_ids: ['s1', 's2', 's1'],
    });

    expect(createRes.isValid).toBe(true);
    expect(createRes.rpcParams).toEqual({
      p_delivery_id: null,
      p_delivery_date: '2026-12-18',
      p_fee_brl: 30,
      p_notes: 'Afternoon trip',
      p_sale_ids: ['s1', 's2'],
    });

    const editRes = validateDeliveryPayload(
      {
        delivery_date: '2026-12-18',
        fee_brl: '0',
        notes: '   ',
        sale_ids: [],
      },
      { editingDeliveryId: 'del-1' },
    );

    expect(editRes.isValid).toBe(true);
    expect(editRes.rpcParams).toEqual({
      p_delivery_id: 'del-1',
      p_delivery_date: '2026-12-18',
      p_fee_brl: 0,
      p_notes: null,
      p_sale_ids: [],
    });
  });

  it('rejects negative or blank fee and invalid dates', () => {
    const invalid = validateDeliveryPayload({
      delivery_date: 'invalid',
      fee_brl: '',
      sale_ids: [],
    });

    expect(invalid.isValid).toBe(false);
    expect(invalid.rpcParams).toBeNull();
    expect(invalid.errors.delivery_date).toBeTruthy();
    expect(invalid.errors.fee_brl).toBeTruthy();
  });
});

describe('dashboard KPIs & per-sale profit edge cases', () => {
  it('handles negative profit (loss) and zero-cost sales safely', () => {
    const lossSale = calculateSaleProfit(
      {
        id: 'loss-1',
        delivery_id: 'del-1',
        total_received_brl: 80,
        sale_items: [{ quantity: 1, unit_base_cost_brl: 90 }],
      },
      10,
    );
    // totalCost = 100, profit = -20, profitPct = -20%
    expect(lossSale.totalCostBrl).toBeCloseTo(100, 4);
    expect(lossSale.profitBrl).toBeCloseTo(-20, 4);
    expect(lossSale.profitPct).toBeCloseTo(-20, 4);

    const zeroCostSale = calculateSaleProfit(
      {
        id: 'zero-1',
        delivery_id: null,
        total_received_brl: 50,
        sale_items: [{ quantity: 1, unit_base_cost_brl: 0 }],
      },
      0,
    );
    expect(zeroCostSale.totalCostBrl).toBe(0);
    expect(zeroCostSale.profitBrl).toBeCloseTo(50, 4);
    expect(zeroCostSale.profitPct).toBe(0);
  });

  it('aggregates all 5 Dashboard KPIs across batches, linked/unlinked sales, and deliveries', () => {
    const products = [
      { quantity_purchased: 10, quantity_available: 6, unit_base_cost_brl: 50 },
      { quantity_purchased: 4, quantity_available: 3, unit_base_cost_brl: 120 },
    ];
    const deliveries = [{ id: 'del-1', fee_brl: 30 }];
    const sales = [
      {
        id: 's1',
        delivery_id: 'del-1',
        total_received_brl: 260,
        sale_items: [{ quantity: 2, unit_base_cost_brl: 50 }],
      },
      {
        id: 's2',
        delivery_id: 'del-1',
        total_received_brl: 150,
        sale_items: [{ quantity: 1, unit_base_cost_brl: 120 }],
      },
      {
        id: 's3',
        delivery_id: null,
        total_received_brl: 150,
        sale_items: [{ quantity: 2, unit_base_cost_brl: 50 }],
      },
    ];

    // Total Invested: 10*50 + 4*120 = 500 + 480 = 980
    // Inventory Value: 6*50 + 3*120 = 300 + 360 = 660
    // del-1 units: 2 + 1 = 3 -> 10 BRL/unit -> s1 courier=20, s2 courier=10, s3 courier=0
    // s1: cost=120, rev=260, profit=140, pct=116.6667%
    // s2: cost=130, rev=150, profit=20, pct=15.3846%
    // s3: cost=100, rev=150, profit=50, pct=50%
    // Net Profit = 210, Avg Profit % = (140/120*100 + 20/130*100 + 50) / 3
    const kpis = calculateDashboardKPIs({ products, sales, deliveries });
    expect(kpis.totalInvestedBrl).toBeCloseTo(980, 4);
    expect(kpis.inventoryValueBrl).toBeCloseTo(660, 4);
    expect(kpis.totalRevenueBrl).toBeCloseTo(560, 4);
    expect(kpis.netProfitBrl).toBeCloseTo(210, 4);
    expect(kpis.averageProfitPct).toBeCloseTo((140 / 120 * 100 + 20 / 130 * 100 + 50) / 3, 4);
    expect(kpis.totalUnitsInStock).toBe(9);
    expect(kpis.totalSalesCount).toBe(3);

    // Empty dataset returns zeros safely
    const empty = calculateDashboardKPIs({ products: [], sales: [], deliveries: [] });
    expect(empty.totalInvestedBrl).toBe(0);
    expect(empty.totalRevenueBrl).toBe(0);
    expect(empty.netProfitBrl).toBe(0);
    expect(empty.averageProfitPct).toBe(0);
    expect(empty.inventoryValueBrl).toBe(0);
  });
});
