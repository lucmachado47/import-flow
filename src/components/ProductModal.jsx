import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Calculator,
  Globe,
  Loader2,
  Lock,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  calculateBatchCosts,
  calculateSuggestedPriceSimulation,
  getAllowedCurrencies,
} from '../lib/calculations';
import { formatBRL, formatFX, formatPercent, getTodayISODate } from '../lib/format';
import {
  buildProductPayload,
  PRODUCT_ORIGINS,
  resolveBatchExchangeRate,
  resolveCurrencyForOrigin,
} from '../lib/productHelpers';

function createInitialFormState(product, settings) {
  if (product) {
    return {
      name: product.name ?? '',
      category: product.category ?? '',
      origin: product.origin ?? 'JP',
      purchased_at: product.purchased_at ?? getTodayISODate(),
      quantity_purchased: String(product.quantity_purchased ?? ''),
      quantity_available: String(product.quantity_available ?? ''),
      purchase_currency: product.purchase_currency ?? 'JPY',
      total_product_value: String(product.total_product_value ?? ''),
      intl_shipping_brl: String(product.intl_shipping_brl ?? 0),
      import_tax_brl: String(product.import_tax_brl ?? 0),
      commission_brl: String(product.commission_brl ?? 0),
      suggested_price_brl:
        product.suggested_price_brl !== null && product.suggested_price_brl !== undefined
          ? String(product.suggested_price_brl)
          : '',
    };
  }

  const defaultCommission = Number(settings?.default_commission_brl ?? 0);

  return {
    name: '',
    category: '',
    origin: 'JP',
    purchased_at: getTodayISODate(),
    quantity_purchased: '1',
    quantity_available: '1',
    purchase_currency: 'JPY',
    total_product_value: '',
    intl_shipping_brl: '0',
    import_tax_brl: '0',
    commission_brl: String(defaultCommission),
    suggested_price_brl: '',
  };
}

const CURRENCY_LABELS = {
  BRL: 'BRL (R$)',
  JPY: 'JPY (¥)',
  CNY: 'CNY (¥)',
  USD: 'USD ($)',
};

export default function ProductModal({
  open,
  product = null,
  settings,
  saving = false,
  submitError = '',
  onSave,
  onClose,
}) {
  const { t } = useTranslation();
  const mode = product ? 'edit' : 'add';
  const [form, setForm] = useState(() => createInitialFormState(product, settings));
  const [fieldErrors, setFieldErrors] = useState({});
  const [commissionTouched, setCommissionTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(createInitialFormState(product, settings));
    setFieldErrors({});
    setCommissionTouched(false);
  }, [open, product, settings]);

  useEffect(() => {
    if (!open) return undefined;
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !saving) {
        onClose?.();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, saving, onClose]);

  const allowedCurrencies = useMemo(() => getAllowedCurrencies(form.origin), [form.origin]);

  const fxInfo = useMemo(
    () =>
      resolveBatchExchangeRate({
        mode,
        purchaseCurrency: form.purchase_currency,
        settings,
        existingProduct: product,
      }),
    [mode, form.purchase_currency, settings, product],
  );

  const costPreview = useMemo(
    () =>
      calculateBatchCosts({
        origin: form.origin,
        purchase_currency: form.purchase_currency,
        total_product_value: form.total_product_value,
        exchange_rate_used: fxInfo.rate,
        intl_shipping_brl: form.intl_shipping_brl,
        import_tax_brl: form.import_tax_brl,
        commission_brl: form.commission_brl,
        quantity_purchased: form.quantity_purchased,
      }),
    [
      form.origin,
      form.purchase_currency,
      form.total_product_value,
      fxInfo.rate,
      form.intl_shipping_brl,
      form.import_tax_brl,
      form.commission_brl,
      form.quantity_purchased,
    ],
  );

  const simulator = useMemo(
    () => calculateSuggestedPriceSimulation(costPreview.unitBaseCostBrl, form.suggested_price_brl),
    [costPreview.unitBaseCostBrl, form.suggested_price_brl],
  );

  if (!open) return null;

  const isDomestic = form.origin === 'BR';

  function clearFieldError(field) {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function handleFieldChange(field, value) {
    if (field === 'commission_brl') {
      setCommissionTouched(true);
    }
    setForm((prev) => ({ ...prev, [field]: value }));
    clearFieldError(field);
  }

  function handleOriginChange(nextOrigin) {
    setForm((prev) => {
      const nextCurrency = resolveCurrencyForOrigin(nextOrigin, prev.purchase_currency);
      const switchingFromDomestic = prev.origin === 'BR' && nextOrigin !== 'BR';
      const defaultCommission = String(Number(settings?.default_commission_brl ?? 0));

      return {
        ...prev,
        origin: nextOrigin,
        purchase_currency: nextCurrency,
        commission_brl:
          mode === 'add' && switchingFromDomestic && !commissionTouched
            ? defaultCommission
            : prev.commission_brl,
      };
    });
    clearFieldError('origin');
    clearFieldError('purchase_currency');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const result = buildProductPayload(form, {
      mode,
      settings,
      existingProduct: product,
      t,
    });

    if (!result.isValid) {
      setFieldErrors(result.errors);
      return;
    }

    setFieldErrors({});
    await onSave?.(result.payload);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
        onClick={() => !saving && onClose?.()}
      />

      <div className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="product-modal-title" className="text-lg font-semibold text-slate-900">
              {mode === 'edit' ? t('productModal.editTitle') : t('productModal.addTitle')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {mode === 'edit' ? t('productModal.editSubtitle') : t('productModal.addSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label={t('common.closeModal')}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form id="product-batch-form" onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-5" noValidate>
          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="product-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                {t('productModal.nameLabel')} <span className="text-rose-500">*</span>
              </label>
              <input
                id="product-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => handleFieldChange('name', e.target.value)}
                disabled={saving}
                placeholder={t('productModal.namePlaceholder')}
                className={`block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs focus:outline-none focus:ring-2 ${
                  fieldErrors.name
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15'
                    : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
                }`}
              />
              {fieldErrors.name && <p className="mt-1 text-xs text-rose-600">{fieldErrors.name}</p>}
            </div>

            <div>
              <label htmlFor="product-category" className="block text-sm font-medium text-slate-700 mb-1.5">
                {t('productModal.categoryLabel')}{' '}
                <span className="text-xs font-normal text-slate-400">{t('common.optional')}</span>
              </label>
              <input
                id="product-category"
                type="text"
                value={form.category}
                onChange={(e) => handleFieldChange('category', e.target.value)}
                disabled={saving}
                placeholder={t('productModal.categoryPlaceholder')}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <span className="block text-sm font-medium text-slate-700 mb-1.5">
                {t('productModal.originLabel')}
              </span>
              <div className="grid grid-cols-3 gap-2">
                {PRODUCT_ORIGINS.map((code) => {
                  const active = form.origin === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      disabled={saving}
                      onClick={() => handleOriginChange(code)}
                      className={[
                        'flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition',
                        active
                          ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                      ].join(' ')}
                    >
                      <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                      {code}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 text-xs text-slate-500">{t(`common.origins.${form.origin}`)}</p>
            </div>

            <div>
              <label htmlFor="purchased-at" className="block text-sm font-medium text-slate-700 mb-1.5">
                {t('productModal.purchaseDateLabel')}
              </label>
              <input
                id="purchased-at"
                type="date"
                value={form.purchased_at}
                onChange={(e) => handleFieldChange('purchased_at', e.target.value)}
                disabled={saving}
                className={`block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs focus:outline-none focus:ring-2 ${
                  fieldErrors.purchased_at
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15'
                    : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
                }`}
              />
              {fieldErrors.purchased_at && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.purchased_at}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="quantity-purchased"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                {t('productModal.qtyPurchasedLabel')} <span className="text-rose-500">*</span>
              </label>
              <input
                id="quantity-purchased"
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                value={form.quantity_purchased}
                onChange={(e) => handleFieldChange('quantity_purchased', e.target.value)}
                disabled={saving}
                className={`block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 tabular-nums shadow-xs focus:outline-none focus:ring-2 ${
                  fieldErrors.quantity_purchased
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15'
                    : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
                }`}
              />
              {fieldErrors.quantity_purchased ? (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.quantity_purchased}</p>
              ) : (
                mode === 'add' && (
                  <p className="mt-1 text-xs text-slate-500">{t('productModal.qtyAutoStockHint')}</p>
                )
              )}
            </div>

            {mode === 'edit' && (
              <div>
                <label
                  htmlFor="quantity-available"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  {t('productModal.qtyAvailableLabel')}
                </label>
                <input
                  id="quantity-available"
                  type="number"
                  min="0"
                  max={form.quantity_purchased || undefined}
                  step="1"
                  inputMode="numeric"
                  value={form.quantity_available}
                  onChange={(e) => handleFieldChange('quantity_available', e.target.value)}
                  disabled={saving}
                  className={`block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 tabular-nums shadow-xs focus:outline-none focus:ring-2 ${
                    fieldErrors.quantity_available
                      ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15'
                      : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
                  }`}
                />
                {fieldErrors.quantity_available ? (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.quantity_available}</p>
                ) : (
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    {t('productModal.qtyAvailableRangeHint', { max: form.quantity_purchased || 0 })}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="purchase-currency"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  {t('productModal.currencyLabel')}
                </label>
                <select
                  id="purchase-currency"
                  value={form.purchase_currency}
                  onChange={(e) => handleFieldChange('purchase_currency', e.target.value)}
                  disabled={saving || allowedCurrencies.length === 1}
                  className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-100 disabled:text-slate-600"
                >
                  {allowedCurrencies.map((code) => (
                    <option key={code} value={code}>
                      {CURRENCY_LABELS[code] || code}
                    </option>
                  ))}
                </select>
                {fieldErrors.purchase_currency && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.purchase_currency}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="total-product-value"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  {t('productModal.totalBatchValueLabel', { currency: form.purchase_currency })}{' '}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  id="total-product-value"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={form.total_product_value}
                  onChange={(e) => handleFieldChange('total_product_value', e.target.value)}
                  disabled={saving}
                  placeholder="0.00"
                  className={`block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 tabular-nums shadow-xs focus:outline-none focus:ring-2 ${
                    fieldErrors.total_product_value
                      ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15'
                      : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
                  }`}
                />
                {fieldErrors.total_product_value && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.total_product_value}</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2 text-slate-600">
                <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>
                  {fxInfo.source === 'brl'
                    ? t('productModal.fxDomestic')
                    : fxInfo.source === 'preserved'
                      ? t('productModal.fxPreserved')
                      : t('productModal.fxFromSettings')}
                </span>
              </div>
              <span className="font-semibold text-slate-900 tabular-nums">
                {form.purchase_currency === 'BRL'
                  ? '1 BRL = R$ 1,00'
                  : `1 ${form.purchase_currency} = R$ ${formatFX(fxInfo.rate, {
                      minimumFractionDigits: form.purchase_currency === 'JPY' ? 6 : 4,
                      maximumFractionDigits: 6,
                    })}`}
              </span>
            </div>
          </div>

          {!isDomestic && (
            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {t('productModal.extraCostsTitle')}
                </h3>
                <p className="text-xs text-slate-500">{t('productModal.extraCostsSubtitle')}</p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="intl-shipping"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    {t('productModal.intlShippingLabel')}
                  </label>
                  <input
                    id="intl-shipping"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={form.intl_shipping_brl}
                    onChange={(e) => handleFieldChange('intl_shipping_brl', e.target.value)}
                    disabled={saving}
                    className={`block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 tabular-nums shadow-xs focus:outline-none focus:ring-2 ${
                      fieldErrors.intl_shipping_brl
                        ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15'
                        : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
                    }`}
                  />
                  {fieldErrors.intl_shipping_brl && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.intl_shipping_brl}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="import-tax"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    {t('productModal.importTaxLabel')}
                  </label>
                  <input
                    id="import-tax"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={form.import_tax_brl}
                    onChange={(e) => handleFieldChange('import_tax_brl', e.target.value)}
                    disabled={saving}
                    className={`block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 tabular-nums shadow-xs focus:outline-none focus:ring-2 ${
                      fieldErrors.import_tax_brl
                        ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15'
                        : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
                    }`}
                  />
                  {fieldErrors.import_tax_brl && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.import_tax_brl}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="commission-brl"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    {t('productModal.commissionLabel')}
                  </label>
                  <input
                    id="commission-brl"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={form.commission_brl}
                    onChange={(e) => handleFieldChange('commission_brl', e.target.value)}
                    disabled={saving}
                    className={`block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 tabular-nums shadow-xs focus:outline-none focus:ring-2 ${
                      fieldErrors.commission_brl
                        ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15'
                        : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
                    }`}
                  />
                  {fieldErrors.commission_brl && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.commission_brl}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-slate-900 p-4 text-white space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calculator className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  {t('productModal.simulatorTitle')}
                </span>
              </div>
              <span className="text-xs text-slate-400 tabular-nums">
                {t('productModal.totalBatch', { amount: formatBRL(costPreview.totalBatchCostBrl) })}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-lg bg-white/5 px-3 py-2.5">
                <p className="text-slate-400">{t('productModal.productCostBrl')}</p>
                <p className="mt-1 text-sm font-semibold tabular-nums">
                  {formatBRL(costPreview.batchProductBrl)}
                </p>
              </div>
              <div className="rounded-lg bg-white/5 px-3 py-2.5">
                <p className="text-slate-400">{t('productModal.extraCostsBrl')}</p>
                <p className="mt-1 text-sm font-semibold tabular-nums">
                  {isDomestic ? '—' : formatBRL(costPreview.extraCostsBrl)}
                </p>
              </div>
              <div className="rounded-lg bg-emerald-500/15 ring-1 ring-emerald-400/30 px-3 py-2.5">
                <p className="text-emerald-200">{t('productModal.unitBaseCostBrl')}</p>
                <p className="mt-1 text-base font-bold text-emerald-300 tabular-nums">
                  {formatBRL(costPreview.unitBaseCostBrl)}
                </p>
              </div>
            </div>

            <div className="border-t border-white/10 pt-3.5 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-end">
              <div>
                <label
                  htmlFor="suggested-price"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  {t('productModal.suggestedPriceLabel')}{' '}
                  <span className="text-slate-400 font-normal">
                    {t('productModal.suggestedPriceHint')}
                  </span>
                </label>
                <input
                  id="suggested-price"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={form.suggested_price_brl}
                  onChange={(e) => handleFieldChange('suggested_price_brl', e.target.value)}
                  disabled={saving}
                  placeholder={t('productModal.suggestedPricePlaceholder')}
                  className="block w-full rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-slate-400 tabular-nums focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/20"
                />
                {fieldErrors.suggested_price_brl && (
                  <p className="mt-1 text-xs text-rose-300">{fieldErrors.suggested_price_brl}</p>
                )}
              </div>

              <div className="rounded-lg bg-white/5 px-3.5 py-2.5">
                <p className="text-xs text-slate-400">{t('productModal.estimatedUnitProfit')}</p>
                {simulator.hasSuggestedPrice ? (
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <span
                      className={`text-sm font-semibold tabular-nums ${
                        simulator.estimatedProfitBrl >= 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {formatBRL(simulator.estimatedProfitBrl, { signed: true })}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                        simulator.estimatedProfitBrl >= 0
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {simulator.estimatedProfitBrl >= 0 ? (
                        <TrendingUp className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <TrendingDown className="h-3 w-3" aria-hidden="true" />
                      )}
                      {formatPercent(simulator.estimatedProfitPct, { signed: true })}
                    </span>
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-slate-400">{t('productModal.simulatorEmpty')}</p>
                )}
              </div>
            </div>
          </div>
        </form>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-100 disabled:opacity-50"
          >
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            form="product-batch-form"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {mode === 'edit' ? t('common.saveChanges') : t('productModal.createBatch')}
          </button>
        </div>
      </div>
    </div>
  );
}