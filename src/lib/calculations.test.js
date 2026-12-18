import { describe, expect, it } from 'vitest';
import {
  buildCourierShareMap,
  calculateBatchCosts,
  calculateDashboardKPIs,
  calculateDeliverySplit,
  calculateSaleProfit,
  calculateSuggestedPriceSimulation,
  calculateUnitBaseCost,
} from './calculations.js';

describe('calculations — unit base cost & suggested price simulator', () => {
  it('computes unit base cost for an international JP batch', () => {
    const result = calculateBatchCosts({
      origin: 'JP',
      purchase_currency: 'JPY',
      total_product_value: 10000,
      exchange_rate_used: 0.036,
      intl_shipping_brl: 120,
      import_tax_brl: 80,
      commission_brl: 40,
      quantity_purchased: 10,
    });

    expect(result.batchProductBrl).toBeCloseTo(360, 4);
    expect(result.extraCostsBrl).toBeCloseTo(240, 4);
    expect(result.totalBatchCostBrl).toBeCloseTo(600, 4);
    expect(result.unitBaseCostBrl).toBeCloseTo(60, 4);
  });

  it('forces extra costs to 0 for BR origin and rate to 1 for BRL', () => {
    const result = calculateBatchCosts({
      origin: 'BR',
      purchase_currency: 'BRL',
      total_product_value: 500,
      exchange_rate_used: 5.5,
      intl_shipping_brl: 99,
      import_tax_brl: 88,
      commission_brl: 77,
      quantity_purchased: 5,
    });

    expect(result.effectiveExchangeRate).toBe(1);
    expect(result.effectiveIntlShippingBrl).toBe(0);
    expect(result.effectiveImportTaxBrl).toBe(0);
    expect(result.effectiveCommissionBrl).toBe(0);
    expect(result.unitBaseCostBrl).toBeCloseTo(100, 4);
  });

  it('handles zero quantity purchased safely without division by zero', () => {
    expect(
      calculateUnitBaseCost({
        origin: 'CN',
        purchase_currency: 'USD',
        total_product_value: 100,
        exchange_rate_used: 5.5,
        quantity_purchased: 0,
      }),
    ).toBe(0);
  });

  it('simulates suggested price profit and handles zero base cost safely', () => {
    const sim = calculateSuggestedPriceSimulation(60, 90);
    expect(sim.hasSuggestedPrice).toBe(true);
    expect(sim.estimatedProfitBrl).toBeCloseTo(30, 4);
    expect(sim.estimatedProfitPct).toBeCloseTo(50, 4);

    const zeroBase = calculateSuggestedPriceSimulation(0, 50);
    expect(zeroBase.estimatedProfitBrl).toBeCloseTo(50, 4);
    expect(zeroBase.estimatedProfitPct).toBe(0);
  });
});

describe('calculations — courier split, per-sale profit, and dashboard KPIs', () => {
  it('splits a courier fee proportionally by total units across linked sales', () => {
    const delivery = { id: 'del-1', fee_brl: 30 };
    const sales = [
      { id: 's1', delivery_id: 'del-1', sale_items: [{ quantity: 1, unit_base_cost_brl: 50 }] },
      {
        id: 's2',
        delivery_id: 'del-1',
        sale_items: [
          { quantity: 1, unit_base_cost_brl: 40 },
          { quantity: 1, unit_base_cost_brl: 30 },
        ],
      },
    ];

    const split = calculateDeliverySplit(delivery, sales);
    expect(split.totalUnits).toBe(3);
    expect(split.costPerUnitBrl).toBeCloseTo(10, 4);
    expect(split.sharesBySaleId.s1).toBeCloseTo(10, 4);
    expect(split.sharesBySaleId.s2).toBeCloseTo(20, 4);

    const shareMap = buildCourierShareMap([delivery], [
      ...sales,
      { id: 's3', delivery_id: null, sale_items: [{ quantity: 2, unit_base_cost_brl: 20 }] },
    ]);
    expect(shareMap.s3).toBe(0);
  });

  it('calculates per-sale profit safely including zero total cost', () => {
    const sale = {
      id: 's1',
      delivery_id: 'del-1',
      total_received_brl: 150,
      sale_items: [{ quantity: 2, unit_base_cost_brl: 40 }],
    };

    const profit = calculateSaleProfit(sale, 20);
    expect(profit.itemsCostBrl).toBeCloseTo(80, 4);
    expect(profit.totalCostBrl).toBeCloseTo(100, 4);
    expect(profit.profitBrl).toBeCloseTo(50, 4);
    expect(profit.profitPct).toBeCloseTo(50, 4);

    const zeroCost = calculateSaleProfit(
      { id: 's-zero', delivery_id: null, total_received_brl: 25, sale_items: [] },
      0,
    );
    expect(zeroCost.profitBrl).toBeCloseTo(25, 4);
    expect(zeroCost.profitPct).toBe(0);
  });

  it('aggregates dashboard KPIs accurately', () => {
    const products = [
      { quantity_purchased: 10, quantity_available: 7, unit_base_cost_brl: 60 },
      { quantity_purchased: 5, quantity_available: 4, unit_base_cost_brl: 100 },
    ];
    const deliveries = [{ id: 'del-1', fee_brl: 30 }];
    const sales = [
      {
        id: 's1',
        delivery_id: 'del-1',
        total_received_brl: 300,
        sale_items: [{ quantity: 3, unit_base_cost_brl: 60 }],
      },
      {
        id: 's2',
        delivery_id: null,
        total_received_brl: 150,
        sale_items: [{ quantity: 1, unit_base_cost_brl: 100 }],
      },
    ];

    const kpis = calculateDashboardKPIs({ products, sales, deliveries });
    expect(kpis.totalInvestedBrl).toBeCloseTo(1100, 4);
    expect(kpis.inventoryValueBrl).toBeCloseTo(820, 4);
    expect(kpis.totalRevenueBrl).toBeCloseTo(450, 4);
    // s1 cost = 180 + 30 = 210 -> profit = 90 (42.8571%)
    // s2 cost = 100 + 0 = 100 -> profit = 50 (50%)
    expect(kpis.netProfitBrl).toBeCloseTo(140, 4);
    expect(kpis.averageProfitPct).toBeCloseTo((90 / 210 * 100 + 50) / 2, 4);
  });
});
