import { describe, expect, it } from 'vitest';
import i18n from '../i18n/index.js';
import {
  PRODUCTS_TEMPLATE_HEADERS,
  buildDeliveriesExportRows,
  buildProductsExportRows,
  buildProductsTemplateRows,
  buildSalesExportRows,
  normalizeHeaderKey,
  parseExcelDateToISO,
  parseProductsExcelFile,
  validateImportedProductRows,
} from './excel.js';

const SAMPLE_SETTINGS = {
  jpy_to_brl: 0.036,
  cny_to_brl: 0.78,
  usd_to_brl: 5.5,
  default_commission_brl: 45,
  default_delivery_fee_brl: 30,
};

describe('Excel export row builders', () => {
  it('buildProductsExportRows computes landed batch costs, unit base cost, inventory value, and simulator profit', () => {
    const rows = buildProductsExportRows([
      {
        id: 'p-jp',
        name: 'Pokemon Booster Box',
        category: 'TCG',
        origin: 'JP',
        purchase_currency: 'JPY',
        quantity_purchased: 10,
        quantity_available: 6,
        total_product_value: 50000,
        exchange_rate_used: 0.036,
        intl_shipping_brl: 150,
        import_tax_brl: 100,
        commission_brl: 50,
        unit_base_cost_brl: 210,
        suggested_price_brl: 315,
        purchased_at: '2026-03-01',
      },
      {
        id: 'p-br',
        name: 'Acrylic Display Case',
        category: 'Accessories',
        origin: 'BR',
        purchase_currency: 'BRL',
        quantity_purchased: 5,
        quantity_available: 5,
        total_product_value: 250,
        exchange_rate_used: 1,
        intl_shipping_brl: 99,
        import_tax_brl: 88,
        commission_brl: 77,
        suggested_price_brl: null,
        purchased_at: '2026-03-02',
      },
    ]);

    expect(rows).toHaveLength(2);

    expect(rows[0]).toMatchObject({
      'Purchased At': '2026-03-01',
      Name: 'Pokemon Booster Box',
      Origin: 'JP',
      'Purchase Currency': 'JPY',
      'Product Value (BRL)': 1800,
      'Intl Shipping (BRL)': 150,
      'Import Tax (BRL)': 100,
      'Commission (BRL)': 50,
      'Total Batch Cost (BRL)': 2100,
      'Unit Base Cost (BRL)': 210,
      'Inventory Value (BRL)': 1260,
      'Suggested Price (BRL)': 315,
      'Est. Profit (BRL)': 105,
      'Est. Profit (%)': 50,
    });

    // Domestic BR row enforces 0 extra costs and blank simulator metrics when suggested_price_brl is null
    expect(rows[1]).toMatchObject({
      Origin: 'BR',
      'Intl Shipping (BRL)': 0,
      'Import Tax (BRL)': 0,
      'Commission (BRL)': 0,
      'Unit Base Cost (BRL)': 50,
      'Inventory Value (BRL)': 250,
      'Suggested Price (BRL)': '',
      'Est. Profit (BRL)': '',
      'Est. Profit (%)': '',
    });
  });

  it('buildSalesExportRows calculates unit-based courier shares, "No courier" status, and profit metrics', () => {
    const deliveries = [
      { id: 'd-1', delivery_date: '2026-03-10', fee_brl: 30, notes: 'Post office run' },
    ];

    const sales = [
      {
        id: 's-1',
        sale_date: '2026-03-10',
        customer_name: 'Alice',
        total_received_brl: 500,
        tracking_code: 'BR123456789BR',
        delivery_id: 'd-1',
        sale_items: [
          { quantity: 2, unit_base_cost_brl: 100, products: { name: 'Item A' } },
          { quantity: 1, unit_base_cost_brl: 80, products: { name: 'Item B' } },
        ],
      },
      {
        id: 's-2',
        sale_date: '2026-03-10',
        customer_name: 'Bob',
        total_received_brl: 200,
        tracking_code: null,
        delivery_id: 'd-1',
        sale_items: [{ quantity: 3, unit_base_cost_brl: 50, products: { name: 'Item C' } }],
      },
      {
        id: 's-3',
        sale_date: '2026-03-11',
        customer_name: 'Local Pickup',
        total_received_brl: 120,
        tracking_code: null,
        delivery_id: null,
        sale_items: [{ quantity: 1, unit_base_cost_brl: 100, products: { name: 'Item D' } }],
      },
    ];

    const rows = buildSalesExportRows(sales, deliveries);
    expect(rows).toHaveLength(3);

    // Delivery d-1 has 3 + 3 = 6 units -> R$ 5/unit -> Alice (3u) gets R$ 15, Bob (3u) gets R$ 15
    expect(rows[0]).toMatchObject({
      Customer: 'Alice',
      Type: 'Bundle',
      Items: 'Item A x2; Item B x1',
      'Total Units': 3,
      'Total Received (BRL)': 500,
      'Items Base Cost (BRL)': 280,
      'Courier Status': 'Linked',
      'Courier Date': '2026-03-10',
      'Courier Share (BRL)': 15,
      'Total Cost (BRL)': 295,
      'Profit (BRL)': 205,
      'Tracking Code': 'BR123456789BR',
    });
    expect(rows[0]['Profit (%)']).toBeCloseTo((205 / 295) * 100, 2);

    // Unlinked sale shows "No courier" and 0 courier share
    expect(rows[2]).toMatchObject({
      Customer: 'Local Pickup',
      Type: 'Single',
      'Courier Status': 'No courier',
      'Courier Date': '',
      'Courier Share (BRL)': 0,
      'Total Cost (BRL)': 100,
      'Profit (BRL)': 20,
      'Profit (%)': 20,
    });
  });

  it('buildDeliveriesExportRows computes cost per unit and handles zero-linked trips safely', () => {
    const deliveries = [
      { id: 'd-1', delivery_date: '2026-03-10', fee_brl: 30, notes: 'Morning drop-off' },
      { id: 'd-empty', delivery_date: '2026-03-12', fee_brl: 30, notes: null },
    ];
    const sales = [
      {
        id: 's-1',
        customer_name: 'Alice',
        delivery_id: 'd-1',
        sale_items: [{ quantity: 2 }],
      },
      {
        id: 's-2',
        customer_name: 'Bob',
        delivery_id: 'd-1',
        sale_items: [{ quantity: 4 }],
      },
    ];

    const rows = buildDeliveriesExportRows(deliveries, sales);
    expect(rows).toHaveLength(2);

    expect(rows[0]).toMatchObject({
      'Delivery Date': '2026-03-10',
      'Delivery Fee (BRL)': 30,
      'Linked Sales Count': 2,
      'Total Units': 6,
      'Cost per Unit (BRL)': 5,
      Notes: 'Morning drop-off',
    });
    expect(rows[0]['Linked Sales']).toContain('Alice (2u, R$ 10.00)');
    expect(rows[0]['Linked Sales']).toContain('Bob (4u, R$ 20.00)');

    expect(rows[1]).toMatchObject({
      'Delivery Date': '2026-03-12',
      'Linked Sales Count': 0,
      'Total Units': 0,
      'Cost per Unit (BRL)': 0,
      'Linked Sales': '',
    });
  });

  it('template sample row matches canonical headers and validates cleanly', () => {
    const sampleRows = buildProductsTemplateRows('2026-03-15');
    expect(sampleRows).toHaveLength(1);
    expect(Object.keys(sampleRows[0])).toEqual([...PRODUCTS_TEMPLATE_HEADERS]);

    const result = validateImportedProductRows(sampleRows, SAMPLE_SETTINGS, {
      defaultDate: '2026-03-15',
    });
    expect(result.summary).toEqual({ total: 1, valid: 1, invalid: 0, withWarnings: 0 });
    expect(result.validRows[0].payload).not.toHaveProperty('unit_base_cost_brl');
  });
});

describe('validateImportedProductRows', () => {
  it('validates BR, JP, and CN rows, normalizes headers, computes preview unit cost, and omits unit_base_cost_brl from DB payload', () => {
    const rawRows = [
      {
        ' Name ': 'Domestic Sleeves Pack',
        Category: 'Accessories',
        origin: 'br',
        'Purchase Currency': 'brl',
        quantity_purchased: 20,
        quantity_available: 15,
        total_product_value: 400,
        purchased_at: '2026-03-05',
      },
      {
        name: 'Tokyo Figure',
        category: 'Collectibles',
        origin: 'JP',
        purchase_currency: 'JPY',
        quantity_purchased: 4,
        quantity_available: 4,
        total_product_value: 20000,
        exchange_rate_used: 0.04,
        intl_shipping_brl: 120,
        import_tax_brl: 80,
        commission_brl: 40,
        suggested_price_brl: 350,
        purchased_at: '2026-03-06',
      },
      {
        name: 'Shenzhen Keycaps',
        origin: 'CN',
        purchase_currency: 'CNY',
        quantity_purchased: 10,
        total_product_value: 500,
        exchange_rate_used: 0.8,
        intl_shipping_brl: 60,
        import_tax_brl: 40,
        commission_brl: 0,
        purchased_at: '2026-03-07',
      },
    ];

    const result = validateImportedProductRows(rawRows, SAMPLE_SETTINGS);
    expect(result.summary).toEqual({ total: 3, valid: 3, invalid: 0, withWarnings: 0 });

    // BR row
    expect(result.validRows[0].preview.unit_base_cost_brl).toBe(20);
    expect(result.validRows[0].payload).toEqual({
      name: 'Domestic Sleeves Pack',
      category: 'Accessories',
      origin: 'BR',
      quantity_purchased: 20,
      quantity_available: 15,
      purchase_currency: 'BRL',
      total_product_value: 400,
      exchange_rate_used: 1,
      intl_shipping_brl: 0,
      import_tax_brl: 0,
      commission_brl: 0,
      suggested_price_brl: null,
      purchased_at: '2026-03-05',
    });
    expect(result.validRows[0].payload).not.toHaveProperty('unit_base_cost_brl');

    // JP row: (20000 * 0.04 + 120 + 80 + 40) / 4 = 1040 / 4 = 260
    expect(result.validRows[1].preview.unit_base_cost_brl).toBe(260);
    expect(result.validRows[1].payload.suggested_price_brl).toBe(350);
    expect(result.validRows[1].payload).not.toHaveProperty('unit_base_cost_brl');

    // CN row: (500 * 0.8 + 60 + 40 + 0) / 10 = 500 / 10 = 50; quantity_available defaults to 10
    expect(result.validRows[2].preview.unit_base_cost_brl).toBe(50);
    expect(result.validRows[2].payload.quantity_available).toBe(10);
    expect(result.validRows[2].payload.category).toBeNull();
  });

  it('applies sensible defaults and Settings fallbacks when optional columns are blank', () => {
    const result = validateImportedProductRows(
      [
        {
          name: 'JP Auto Defaults',
          origin: 'JP',
          quantity_purchased: 5,
          total_product_value: 10000,
        },
        {
          name: 'CN Auto Defaults',
          origin: 'CN',
          quantity_purchased: 2,
          total_product_value: 100,
        },
      ],
      SAMPLE_SETTINGS,
      { defaultDate: '2026-03-20' },
    );

    expect(result.summary.valid).toBe(2);

    // JP defaults: JPY, FX=0.036, commission=45, qty_avail=5, purchased_at=2026-03-20
    expect(result.validRows[0].payload).toMatchObject({
      purchase_currency: 'JPY',
      quantity_available: 5,
      exchange_rate_used: 0.036,
      commission_brl: 45,
      intl_shipping_brl: 0,
      import_tax_brl: 0,
      purchased_at: '2026-03-20',
    });
    // (10000 * 0.036 + 45) / 5 = 405 / 5 = 81
    expect(result.validRows[0].preview.unit_base_cost_brl).toBe(81);

    // CN defaults: USD, FX=5.5, commission=45, qty_avail=2
    expect(result.validRows[1].payload).toMatchObject({
      purchase_currency: 'USD',
      quantity_available: 2,
      exchange_rate_used: 5.5,
      commission_brl: 45,
      purchased_at: '2026-03-20',
    });
    // (100 * 5.5 + 45) / 2 = 297.5
    expect(result.validRows[1].preview.unit_base_cost_brl).toBe(297.5);
  });

  it('forces BR extra costs to 0 and emits a warning when non-zero values are supplied', () => {
    const result = validateImportedProductRows(
      [
        {
          name: 'Domestic Plush',
          origin: 'BR',
          purchase_currency: 'BRL',
          quantity_purchased: 10,
          total_product_value: 500,
          exchange_rate_used: 5.5,
          intl_shipping_brl: 50,
          import_tax_brl: 25,
          commission_brl: 30,
          purchased_at: '2026-03-10',
        },
      ],
      SAMPLE_SETTINGS,
    );

    expect(result.summary).toEqual({ total: 1, valid: 1, invalid: 0, withWarnings: 1 });
    const row = result.validRows[0];
    expect(row.payload).toMatchObject({
      exchange_rate_used: 1,
      intl_shipping_brl: 0,
      import_tax_brl: 0,
      commission_brl: 0,
    });
    expect(row.preview.unit_base_cost_brl).toBe(50);
    expect(row.warnings.some((w) => w.includes('Domestic (BR)'))).toBe(true);
    expect(row.warnings.some((w) => w.includes('exchange_rate_used = 1'))).toBe(true);
  });

  it('rejects origin-currency mismatches, stock bounds violations, negative numbers, and missing required fields', () => {
    const result = validateImportedProductRows(
      [
        {
          name: 'BR in USD',
          origin: 'BR',
          purchase_currency: 'USD',
          quantity_purchased: 5,
          total_product_value: 100,
        },
        {
          name: 'JP in CNY',
          origin: 'JP',
          purchase_currency: 'CNY',
          quantity_purchased: 5,
          total_product_value: 100,
        },
        {
          name: 'Bad Stock Bounds',
          origin: 'CN',
          purchase_currency: 'USD',
          quantity_purchased: 5,
          quantity_available: 6,
          total_product_value: 100,
        },
        {
          name: '',
          origin: 'US',
          quantity_purchased: 0,
          quantity_available: -1,
          total_product_value: -10,
          intl_shipping_brl: -5,
          import_tax_brl: -2,
          commission_brl: -1,
          suggested_price_brl: -20,
          purchased_at: '2026-02-31',
        },
        {
          name: 'Non-positive FX',
          origin: 'JP',
          purchase_currency: 'JPY',
          quantity_purchased: 2.5,
          total_product_value: 1000,
          exchange_rate_used: 0,
        },
      ],
      SAMPLE_SETTINGS,
    );

    expect(result.summary).toEqual({ total: 5, valid: 0, invalid: 5, withWarnings: 0 });

    expect(result.invalidRows[0].errors[0]).toContain('not allowed for origin BR');
    expect(result.invalidRows[1].errors[0]).toContain('not allowed for origin JP');
    expect(result.invalidRows[2].errors[0]).toContain('cannot exceed quantity_purchased');

    const row4Errors = result.invalidRows[3].errors.join(' | ');
    expect(row4Errors).toContain('name is required');
    expect(row4Errors).toContain('origin must be one of BR, JP, or CN');
    expect(row4Errors).toContain('quantity_purchased must be a whole number greater than 0');
    expect(row4Errors).toContain('quantity_available must be a whole number of 0 or greater');
    expect(row4Errors).toContain('total_product_value must be a number of 0 or greater');
    expect(row4Errors).toContain('intl_shipping_brl must be 0 or greater');
    expect(row4Errors).toContain('import_tax_brl must be 0 or greater');
    expect(row4Errors).toContain('commission_brl must be 0 or greater');
    expect(row4Errors).toContain('suggested_price_brl must be 0 or greater');
    expect(row4Errors).toContain('not a valid calendar date');

    const row5Errors = result.invalidRows[4].errors.join(' | ');
    expect(row5Errors).toContain('quantity_purchased must be a whole number greater than 0');
    expect(row5Errors).toContain('exchange_rate_used must be greater than 0');
    expect(result.invalidRows[4].preview.unit_base_cost_brl).toBeNull();
  });

  it('handles Excel serial dates, ISO strings, slash dates, and rejects invalid dates', () => {
    // 2026-03-15 is Excel serial 46096
    expect(parseExcelDateToISO(46096, '2026-01-01')).toEqual({
      value: '2026-03-15',
      error: null,
    });
    expect(parseExcelDateToISO('2026-03-15', '2026-01-01')).toEqual({
      value: '2026-03-15',
      error: null,
    });
    expect(parseExcelDateToISO('2026/3/5', '2026-01-01')).toEqual({
      value: '2026-03-05',
      error: null,
    });
    expect(parseExcelDateToISO('', '2026-03-20')).toEqual({
      value: '2026-03-20',
      error: null,
    });
    expect(parseExcelDateToISO('2026-02-30').error).toBeTruthy();
    expect(parseExcelDateToISO('not-a-date').error).toBeTruthy();
  });

  it('parses an actual .xlsx workbook buffer end-to-end and preserves spreadsheet row numbers', async () => {
    const XLSX = await import('xlsx');
    const sheet = XLSX.utils.json_to_sheet(
      [
        {
          name: 'Valid Batch',
          category: 'Cards',
          origin: 'JP',
          purchase_currency: 'JPY',
          quantity_purchased: 2,
          quantity_available: 2,
          total_product_value: 10000,
          exchange_rate_used: 0.036,
          intl_shipping_brl: 20,
          import_tax_brl: 10,
          commission_brl: 10,
          suggested_price_brl: 250,
          purchased_at: 46096,
        },
        {
          name: '',
          category: '',
          origin: '',
          purchase_currency: '',
          quantity_purchased: '',
          quantity_available: '',
          total_product_value: '',
          exchange_rate_used: '',
          intl_shipping_brl: '',
          import_tax_brl: '',
          commission_brl: '',
          suggested_price_brl: '',
          purchased_at: '',
        },
        {
          name: 'Invalid Currency Row',
          category: 'Cards',
          origin: 'BR',
          purchase_currency: 'JPY',
          quantity_purchased: 2,
          quantity_available: 2,
          total_product_value: 100,
          purchased_at: '2026-03-15',
        },
      ],
      { header: [...PRODUCTS_TEMPLATE_HEADERS] },
    );

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, 'Products');
    const arrayBuffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });

    const mockFile = {
      name: 'batch-upload.xlsx',
      arrayBuffer: async () => arrayBuffer,
    };

    const parsed = await parseProductsExcelFile(mockFile, SAMPLE_SETTINGS);
    expect(parsed.fileName).toBe('batch-upload.xlsx');
    expect(parsed.sheetName).toBe('Products');
    expect(parsed.summary).toEqual({ total: 2, valid: 1, invalid: 1, withWarnings: 0 });
    expect(parsed.validRows[0].rowNumber).toBe(2);
    expect(parsed.validRows[0].payload.purchased_at).toBe('2026-03-15');
    expect(parsed.validRows[0].preview.unit_base_cost_brl).toBe(200);
    // Row 3 was blank and skipped; invalid row preserves exact Excel row number 4
    expect(parsed.invalidRows[0].rowNumber).toBe(4);
  });
});
describe('bilingual Excel header parsing (EN & PT-BR with accents)', () => {
  it('strips Unicode diacritics and maps Portuguese column headers to canonical DB keys', () => {
    expect(normalizeHeaderKey('Nome')).toBe('name');
    expect(normalizeHeaderKey('Categoria')).toBe('category');
    expect(normalizeHeaderKey('Origem')).toBe('origin');
    expect(normalizeHeaderKey('Moeda de Compra')).toBe('purchase_currency');
    expect(normalizeHeaderKey('Quantidade Comprada')).toBe('quantity_purchased');
    expect(normalizeHeaderKey('Quantidade Disponível')).toBe('quantity_available');
    expect(normalizeHeaderKey('Estoque')).toBe('quantity_available');
    expect(normalizeHeaderKey('Valor Total dos Produtos')).toBe('total_product_value');
    expect(normalizeHeaderKey('Taxa de Câmbio')).toBe('exchange_rate_used');
    expect(normalizeHeaderKey('Câmbio')).toBe('exchange_rate_used');
    expect(normalizeHeaderKey('Frete Internacional (BRL)')).toBe('intl_shipping_brl');
    expect(normalizeHeaderKey('Imposto de Importação (BRL)')).toBe('import_tax_brl');
    expect(normalizeHeaderKey('Comissão (BRL)')).toBe('commission_brl');
    expect(normalizeHeaderKey('Preço Sugerido de Venda (BRL)')).toBe('suggested_price_brl');
    expect(normalizeHeaderKey('Data da Compra')).toBe('purchased_at');
  });

  it('validates accented Portuguese spreadsheet rows and can re-import exported Products rows cleanly', async () => {
    const ptRows = [
      {
        Produto: 'Booster Box Japão',
        Categoria: 'Cartas Colecionáveis',
        Origem: 'JP',
        'Moeda de Compra': 'JPY',
        'Quantidade Comprada': 5,
        'Quantidade Disponível': 4,
        'Valor Total dos Produtos': 25000,
        'Taxa de Câmbio': 0.036,
        'Frete Internacional (BRL)': 100,
        'Imposto de Importação (BRL)': 50,
        'Comissão (BRL)': 50,
        'Preço Sugerido de Venda (BRL)': 320,
        'Data da Compra': '2026-03-18',
      },
    ];

    const result = validateImportedProductRows(ptRows, SAMPLE_SETTINGS);
    expect(result.summary).toEqual({ total: 1, valid: 1, invalid: 0, withWarnings: 0 });
    expect(result.validRows[0].payload).toEqual({
      name: 'Booster Box Japão',
      category: 'Cartas Colecionáveis',
      origin: 'JP',
      quantity_purchased: 5,
      quantity_available: 4,
      purchase_currency: 'JPY',
      total_product_value: 25000,
      exchange_rate_used: 0.036,
      intl_shipping_brl: 100,
      import_tax_brl: 50,
      commission_brl: 50,
      suggested_price_brl: 320,
      purchased_at: '2026-03-18',
    });
    // (25000 * 0.036 + 100 + 50 + 50) / 5 = 1100 / 5 = 220
    expect(result.validRows[0].preview.unit_base_cost_brl).toBe(220);

    // Re-importing rows exported by buildProductsExportRows works cleanly
    const exportedRows = buildProductsExportRows([result.validRows[0].payload]);
    const reimported = validateImportedProductRows(exportedRows, SAMPLE_SETTINGS);
    expect(reimported.summary).toEqual({ total: 1, valid: 1, invalid: 0, withWarnings: 0 });
    expect(reimported.validRows[0].payload).toEqual(result.validRows[0].payload);

    // Localized pt-BR error/warning messages work when passing i18n.getFixedT('pt-BR')
    const ptT = i18n.getFixedT('pt-BR');
    const ptValidated = validateImportedProductRows(
      [
        {
          Nome: 'Item Nacional',
          Origem: 'BR',
          'Moeda de Compra': 'BRL',
          'Quantidade Comprada': 2,
          'Valor Total': 100,
          'Frete Internacional (BRL)': 25,
        },
        {
          Nome: '',
          Origem: 'BR',
          'Moeda de Compra': 'USD',
          'Quantidade Comprada': 0,
          'Valor Total': -10,
        },
      ],
      SAMPLE_SETTINGS,
      { t: ptT },
    );

    expect(ptValidated.validRows[0].warnings[0]).toContain('Lotes nacionais (BR)');
    expect(ptValidated.invalidRows[0].errors.join(' | ')).toContain('obrigatório');
    expect(ptValidated.invalidRows[0].errors.join(' | ')).toContain('não é permitida');
  });
});