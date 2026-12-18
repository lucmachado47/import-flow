import { describe, expect, it } from 'vitest';
import {
  enrichSalesWithMetrics,
  filterEnrichedSales,
  previewNewSaleMetrics,
  summarizeEnrichedSales,
  validateEditSalePayload,
  validateNewSalePayload,
} from './saleHelpers.js';

const MOCK_PRODUCTS = new Map([
  [
    'prod-1',
    {
      id: 'prod-1',
      name: 'Sony WH-1000XM5',
      category: 'Audio',
      origin: 'JP',
      quantity_available: 4,
      unit_base_cost_brl: 1200,
    },
  ],
  [
    'prod-2',
    {
      id: 'prod-2',
      name: 'Switch Pro Controller',
      category: 'Gaming',
      origin: 'JP',
      quantity_available: 2,
      unit_base_cost_brl: 250,
    },
  ],
  [
    'prod-empty',
    {
      id: 'prod-empty',
      name: 'Sold Out Watch',
      category: 'Accessories',
      origin: 'CN',
      quantity_available: 0,
      unit_base_cost_brl: 300,
    },
  ],
]);

describe('saleHelpers — single & bundle validation and RPC payload', () => {
  it('builds exact create_sale_with_items RPC payload for a multi-product bundle', () => {
    const result = validateNewSalePayload(
      {
        sale_date: '2026-12-18',
        customer_name: '  Ana Costa  ',
        total_received_brl: '3200',
        tracking_code: '  BR987654321BR ',
        delivery_id: '',
        items: [
          { product_id: 'prod-1', quantity: '2' },
          { product_id: 'prod-2', quantity: '1' },
        ],
      },
      MOCK_PRODUCTS,
    );

    expect(result.isValid).toBe(true);
    expect(result.rpcParams).toEqual({
      p_sale_date: '2026-12-18',
      p_customer_name: 'Ana Costa',
      p_total_received_brl: 3200,
      p_tracking_code: 'BR987654321BR',
      p_delivery_id: null,
      p_items: [
        { product_id: 'prod-1', quantity: 2 },
        { product_id: 'prod-2', quantity: 1 },
      ],
    });
  });

  it('rejects duplicate products across bundle lines and quantities exceeding stock', () => {
    const result = validateNewSalePayload(
      {
        sale_date: '2026-12-18',
        customer_name: '',
        total_received_brl: '500',
        tracking_code: '',
        delivery_id: '',
        items: [
          { product_id: 'prod-2', quantity: '3' }, // exceeds available 2
          { product_id: 'prod-2', quantity: '1' }, // duplicate product
        ],
      },
      MOCK_PRODUCTS,
    );

    expect(result.isValid).toBe(false);
    expect(result.rpcParams).toBeNull();
    expect(result.itemErrors[0].quantity).toMatch(/Only 2 units available/i);
    expect(result.itemErrors[1].product_id).toMatch(/already added/i);
  });

  it('rejects out-of-stock products, non-integer quantities, and empty/negative revenue', () => {
    const result = validateNewSalePayload(
      {
        sale_date: '2026-12-18',
        total_received_brl: '',
        items: [
          { product_id: 'prod-empty', quantity: '1' },
          { product_id: 'prod-1', quantity: '1.5' },
        ],
      },
      MOCK_PRODUCTS,
    );

    expect(result.isValid).toBe(false);
    expect(result.errors.total_received_brl).toBeTruthy();
    expect(result.itemErrors[0].quantity).toMatch(/no available stock/i);
    expect(result.itemErrors[1].quantity).toMatch(/whole number/i);
  });

  it('validates edit sale metadata payload cleanly', () => {
    const valid = validateEditSalePayload({
      sale_date: '2026-12-18',
      customer_name: '  ',
      total_received_brl: '450.5',
      tracking_code: '  AA111BB  ',
      delivery_id: 'del-1',
    });

    expect(valid.isValid).toBe(true);
    expect(valid.payload).toEqual({
      sale_date: '2026-12-18',
      customer_name: null,
      total_received_brl: 450.5,
      tracking_code: 'AA111BB',
      delivery_id: 'del-1',
    });

    const invalid = validateEditSalePayload({
      sale_date: '',
      total_received_brl: '-1',
    });
    expect(invalid.isValid).toBe(false);
    expect(invalid.errors.sale_date).toBeTruthy();
    expect(invalid.errors.total_received_brl).toBeTruthy();
  });
});

describe('saleHelpers — courier split consistency under filtering & live preview', () => {
  const deliveries = [{ id: 'del-1', delivery_date: '2026-12-18', fee_brl: 30 }];
  const sales = [
    {
      id: 'sale-1',
      sale_date: '2026-12-18',
      customer_name: 'Alice',
      total_received_brl: 200,
      tracking_code: 'BR001',
      delivery_id: 'del-1',
      sale_items: [
        { id: 'si-1', product_id: 'prod-1', quantity: 1, unit_base_cost_brl: 100, products: { name: 'Headphones' } },
      ],
    },
    {
      id: 'sale-2',
      sale_date: '2026-12-18',
      customer_name: 'Bob',
      total_received_brl: 400,
      tracking_code: 'BR002',
      delivery_id: 'del-1',
      sale_items: [
        { id: 'si-2', product_id: 'prod-2', quantity: 2, unit_base_cost_brl: 100, products: { name: 'Controller' } },
      ],
    },
    {
      id: 'sale-3',
      sale_date: '2026-12-17',
      customer_name: 'Carlos',
      total_received_brl: 150,
      tracking_code: null,
      delivery_id: null,
      sale_items: [
        { id: 'si-3', product_id: 'prod-2', quantity: 1, unit_base_cost_brl: 80, products: { name: 'Controller' } },
      ],
    },
  ];

  it('preserves exact courier split across full dataset even when filtered to one sale', () => {
    const enriched = enrichSalesWithMetrics(sales, deliveries);
    // del-1 has 3 total units (1 from Alice, 2 from Bob) -> R$ 30 / 3 = R$ 10/unit
    const filteredToAlice = filterEnrichedSales(enriched, { searchQuery: 'alice' });

    expect(filteredToAlice).toHaveLength(1);
    expect(filteredToAlice[0].metrics.courierShareBrl).toBeCloseTo(10, 4);
    expect(filteredToAlice[0].metrics.totalCostBrl).toBeCloseTo(110, 4);
    expect(filteredToAlice[0].metrics.profitBrl).toBeCloseTo(90, 4);

    const noCourierOnly = filterEnrichedSales(enriched, { courierFilter: 'NO_COURIER' });
    expect(noCourierOnly).toHaveLength(1);
    expect(noCourierOnly[0].id).toBe('sale-3');
    expect(noCourierOnly[0].metrics.hasCourier).toBe(false);
    expect(noCourierOnly[0].metrics.courierShareBrl).toBe(0);

    const summary = summarizeEnrichedSales(enriched);
    expect(summary.salesCount).toBe(3);
    expect(summary.totalUnits).toBe(4);
    expect(summary.totalRevenueBrl).toBeCloseTo(750, 4);
  });

  it('previews live bundle cost, projected courier share, and stock impact safely', () => {
    const preview = previewNewSaleMetrics(
      {
        total_received_brl: '3000',
        delivery_id: 'del-1',
        items: [
          { product_id: 'prod-1', quantity: '2' },
          { product_id: 'prod-2', quantity: '1' },
        ],
      },
      MOCK_PRODUCTS,
      deliveries,
      sales,
    );

    // items cost: 2*1200 + 1*250 = 2650; existing del-1 units = 3, new units = 3 -> projected 6 units -> share = (30/6)*3 = 15
    expect(preview.totalUnits).toBe(3);
    expect(preview.itemsCostBrl).toBeCloseTo(2650, 4);
    expect(preview.estimatedCourierShareBrl).toBeCloseTo(15, 4);
    expect(preview.totalCostBrl).toBeCloseTo(2665, 4);
    expect(preview.estimatedProfitBrl).toBeCloseTo(335, 4);
    expect(preview.stockImpacts).toEqual([
      {
        productId: 'prod-1',
        name: 'Sony WH-1000XM5',
        origin: 'JP',
        before: 4,
        after: 2,
        deducted: 2,
        exceedsStock: false,
      },
      {
        productId: 'prod-2',
        name: 'Switch Pro Controller',
        origin: 'JP',
        before: 2,
        after: 1,
        deducted: 1,
        exceedsStock: false,
      },
    ]);
  });
});
