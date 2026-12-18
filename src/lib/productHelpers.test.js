import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, calculateSuggestedPriceSimulation } from './calculations.js';
import {
  buildProductPayload,
  getDefaultCurrencyForOrigin,
  isCurrencyAllowedForOrigin,
  isForeignKeyDeleteError,
  resolveBatchExchangeRate,
  resolveCurrencyForOrigin,
} from './productHelpers.js';

const CUSTOM_SETTINGS = {
  jpy_to_brl: 0.04,
  cny_to_brl: 0.85,
  usd_to_brl: 6.0,
  default_commission_brl: 25,
  default_delivery_fee_brl: 30,
};

describe('productHelpers — origin & currency rules', () => {
  it('enforces allowed currencies per origin', () => {
    expect(isCurrencyAllowedForOrigin('BR', 'BRL')).toBe(true);
    expect(isCurrencyAllowedForOrigin('BR', 'USD')).toBe(false);
    expect(isCurrencyAllowedForOrigin('BR', 'JPY')).toBe(false);

    expect(isCurrencyAllowedForOrigin('JP', 'JPY')).toBe(true);
    expect(isCurrencyAllowedForOrigin('JP', 'BRL')).toBe(true);
    expect(isCurrencyAllowedForOrigin('JP', 'USD')).toBe(false);

    expect(isCurrencyAllowedForOrigin('CN', 'USD')).toBe(true);
    expect(isCurrencyAllowedForOrigin('CN', 'CNY')).toBe(true);
    expect(isCurrencyAllowedForOrigin('CN', 'BRL')).toBe(true);
    expect(isCurrencyAllowedForOrigin('CN', 'JPY')).toBe(false);
  });

  it('auto-switches currency when switching to an incompatible origin', () => {
    expect(getDefaultCurrencyForOrigin('BR')).toBe('BRL');
    expect(getDefaultCurrencyForOrigin('JP')).toBe('JPY');
    expect(getDefaultCurrencyForOrigin('CN')).toBe('USD');

    expect(resolveCurrencyForOrigin('BR', 'JPY')).toBe('BRL');
    expect(resolveCurrencyForOrigin('JP', 'USD')).toBe('JPY');
    expect(resolveCurrencyForOrigin('JP', 'BRL')).toBe('BRL');
    expect(resolveCurrencyForOrigin('CN', 'JPY')).toBe('USD');
    expect(resolveCurrencyForOrigin('CN', 'CNY')).toBe('CNY');
  });
});

describe('productHelpers — exchange rate snapshot resolution', () => {
  it('uses locked settings rate on Add and 1 for BRL', () => {
    expect(
      resolveBatchExchangeRate({
        mode: 'add',
        purchaseCurrency: 'JPY',
        settings: CUSTOM_SETTINGS,
      }),
    ).toEqual({ rate: 0.04, source: 'settings' });

    expect(
      resolveBatchExchangeRate({
        mode: 'add',
        purchaseCurrency: 'BRL',
        settings: CUSTOM_SETTINGS,
      }),
    ).toEqual({ rate: 1, source: 'brl' });
  });

  it('preserves historical snapshot on Edit unless purchase currency changes', () => {
    const existingProduct = {
      origin: 'CN',
      purchase_currency: 'USD',
      exchange_rate_used: 5.15,
    };

    // Unchanged foreign currency -> keep historical snapshot even though settings changed to 6.0
    expect(
      resolveBatchExchangeRate({
        mode: 'edit',
        purchaseCurrency: 'USD',
        settings: CUSTOM_SETTINGS,
        existingProduct,
      }),
    ).toEqual({ rate: 5.15, source: 'preserved' });

    // Changed foreign currency (USD -> CNY) -> use current locked settings rate
    expect(
      resolveBatchExchangeRate({
        mode: 'edit',
        purchaseCurrency: 'CNY',
        settings: CUSTOM_SETTINGS,
        existingProduct,
      }),
    ).toEqual({ rate: 0.85, source: 'settings' });

    // Changed to BRL -> always 1
    expect(
      resolveBatchExchangeRate({
        mode: 'edit',
        purchaseCurrency: 'BRL',
        settings: CUSTOM_SETTINGS,
        existingProduct,
      }),
    ).toEqual({ rate: 1, source: 'brl' });
  });
});

describe('productHelpers — payload builder & validation', () => {
  it('zeroes extra costs for BR origin even if non-zero strings are present', () => {
    const result = buildProductPayload(
      {
        name: 'Domestic Packaging Kit',
        category: 'Supplies',
        origin: 'BR',
        purchased_at: '2026-12-18',
        quantity_purchased: '20',
        purchase_currency: 'BRL',
        total_product_value: '400',
        intl_shipping_brl: '120',
        import_tax_brl: '90',
        commission_brl: '45',
        suggested_price_brl: '35',
      },
      { mode: 'add', settings: CUSTOM_SETTINGS },
    );

    expect(result.isValid).toBe(true);
    expect(result.payload).toMatchObject({
      origin: 'BR',
      purchase_currency: 'BRL',
      exchange_rate_used: 1,
      quantity_purchased: 20,
      quantity_available: 20,
      intl_shipping_brl: 0,
      import_tax_brl: 0,
      commission_brl: 0,
      suggested_price_brl: 35,
    });
    expect(result.payload).not.toHaveProperty('unit_base_cost_brl');
  });

  it('snapshots FX rate and preserves extra costs for JP/CN batches', () => {
    const result = buildProductPayload(
      {
        name: 'Nintendo Switch Game',
        category: '',
        origin: 'JP',
        purchased_at: '2026-12-18',
        quantity_purchased: '5',
        purchase_currency: 'JPY',
        total_product_value: '25000',
        intl_shipping_brl: '150',
        import_tax_brl: '100',
        commission_brl: '25',
        suggested_price_brl: '',
      },
      { mode: 'add', settings: CUSTOM_SETTINGS },
    );

    expect(result.isValid).toBe(true);
    expect(result.payload).toEqual({
      name: 'Nintendo Switch Game',
      category: null,
      origin: 'JP',
      quantity_purchased: 5,
      quantity_available: 5,
      purchase_currency: 'JPY',
      total_product_value: 25000,
      exchange_rate_used: 0.04,
      intl_shipping_brl: 150,
      import_tax_brl: 100,
      commission_brl: 25,
      suggested_price_brl: null,
      purchased_at: '2026-12-18',
    });
  });

  it('rejects invalid origin/currency pairs and quantity_available > quantity_purchased on Edit', () => {
    const invalid = buildProductPayload(
      {
        name: '  ',
        origin: 'BR',
        purchase_currency: 'USD',
        quantity_purchased: '5',
        quantity_available: '6',
        total_product_value: '-10',
        suggested_price_brl: '-5',
        purchased_at: '2026-12-18',
      },
      { mode: 'edit', settings: DEFAULT_SETTINGS },
    );

    expect(invalid.isValid).toBe(false);
    expect(invalid.payload).toBeNull();
    expect(invalid.errors.name).toBeTruthy();
    expect(invalid.errors.purchase_currency).toBeTruthy();
    expect(invalid.errors.quantity_available).toBeTruthy();
    expect(invalid.errors.total_product_value).toBeTruthy();
    expect(invalid.errors.suggested_price_brl).toBeTruthy();
  });

  it('handles suggested price simulator edge cases (blank, loss, zero base cost)', () => {
    expect(calculateSuggestedPriceSimulation(80, '')).toEqual({
      hasSuggestedPrice: false,
      unitBaseCostBrl: 80,
      suggestedPriceBrl: null,
      estimatedProfitBrl: 0,
      estimatedProfitPct: 0,
    });

    const lossSim = calculateSuggestedPriceSimulation(100, 80);
    expect(lossSim.estimatedProfitBrl).toBeCloseTo(-20, 4);
    expect(lossSim.estimatedProfitPct).toBeCloseTo(-20, 4);

    const zeroBase = calculateSuggestedPriceSimulation(0, 120);
    expect(zeroBase.estimatedProfitBrl).toBeCloseTo(120, 4);
    expect(zeroBase.estimatedProfitPct).toBe(0);
  });

  it('detects Postgres FK violation errors on product delete', () => {
    expect(isForeignKeyDeleteError({ code: '23503', message: 'violates foreign key constraint' })).toBe(true);
    expect(isForeignKeyDeleteError({ code: '42501', message: 'permission denied' })).toBe(false);
    expect(
      isForeignKeyDeleteError({
        message: 'update or delete on table "products" violates constraint on "sale_items"',
      }),
    ).toBe(true);
  });
});
