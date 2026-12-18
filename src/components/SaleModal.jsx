import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Calculator,
  Loader2,
  Package,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { formatBRL, formatDate, formatInteger, formatPercent, getTodayISODate } from '../lib/format';
import {
  getProductUnitCost,
  previewNewSaleMetrics,
  validateNewSalePayload,
} from '../lib/saleHelpers';

function createInitialSaleForm() {
  return {
    sale_date: getTodayISODate(),
    customer_name: '',
    total_received_brl: '',
    tracking_code: '',
    delivery_id: '',
    items: [{ product_id: '', quantity: '1' }],
  };
}

export default function SaleModal({
  open,
  products = [],
  deliveries = [],
  existingSales = [],
  saving = false,
  submitError = '',
  onSave,
  onClose,
}) {
  const { t } = useTranslation();
  const [form, setForm] = useState(createInitialSaleForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [itemErrors, setItemErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    setForm(createInitialSaleForm());
    setFieldErrors({});
    setItemErrors({});
  }, [open]);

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

  const inStockProducts = useMemo(
    () => products.filter((p) => Number(p.quantity_available) > 0),
    [products],
  );

  const productsById = useMemo(() => {
    const map = new Map();
    for (const product of products) {
      map.set(product.id, product);
    }
    return map;
  }, [products]);

  const preview = useMemo(
    () => previewNewSaleMetrics(form, productsById, deliveries, existingSales),
    [form, productsById, deliveries, existingSales],
  );

  if (!open) return null;

  const selectedProductIds = new Set(form.items.map((item) => item.product_id).filter(Boolean));
  const canAddMoreLines = inStockProducts.length > form.items.length;
  const isBundle = form.items.length > 1;

  function handleFieldChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function handleItemChange(index, field, value) {
    setForm((prev) => {
      const nextItems = prev.items.map((row, idx) =>
        idx === index ? { ...row, [field]: value } : row,
      );
      return { ...prev, items: nextItems };
    });
    setItemErrors((prev) => {
      if (!prev[index]?.[field]) return prev;
      const next = { ...prev };
      const rowErr = { ...next[index] };
      delete rowErr[field];
      if (Object.keys(rowErr).length === 0) {
        delete next[index];
      } else {
        next[index] = rowErr;
      }
      return next;
    });
  }

  function handleAddItemRow() {
    if (!canAddMoreLines) return;
    setForm((prev) => ({
      ...prev,
      items: [...prev.items, { product_id: '', quantity: '1' }],
    }));
  }

  function handleRemoveItemRow(index) {
    if (form.items.length <= 1) return;
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, idx) => idx !== index),
    }));
    setItemErrors({});
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const result = validateNewSalePayload(form, productsById, { t });
    if (!result.isValid) {
      setFieldErrors(result.errors);
      setItemErrors(result.itemErrors);
      return;
    }

    setFieldErrors({});
    setItemErrors({});
    await onSave?.(result.rpcParams);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-sale-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
        onClick={() => !saving && onClose?.()}
      />

      <div className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div>
              <div className="flex items-center gap-2">
                <h2 id="new-sale-modal-title" className="text-lg font-semibold text-slate-900">
                  {t('saleModal.title')}
                </h2>
                {isBundle && (
                  <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                    {t('saleModal.bundleBadge', { count: form.items.length })}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500">{t('saleModal.subtitle')}</p>
            </div>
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

        {/* Body */}
        <form id="new-sale-form" onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-5" noValidate>
          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          {inStockProducts.length === 0 && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
            >
              <Package className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" aria-hidden="true" />
              <span>{t('saleModal.noStockAlert')}</span>
            </div>
          )}

          {/* Sale Metadata */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="sale-date" className="block text-sm font-medium text-slate-700 mb-1.5">
                {t('saleModal.saleDateLabel')} <span className="text-rose-500">*</span>
              </label>
              <input
                id="sale-date"
                type="date"
                value={form.sale_date}
                onChange={(e) => handleFieldChange('sale_date', e.target.value)}
                disabled={saving}
                className={`block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs focus:outline-none focus:ring-2 ${
                  fieldErrors.sale_date
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15'
                    : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
                }`}
              />
              {fieldErrors.sale_date && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.sale_date}</p>
              )}
            </div>

            <div>
              <label htmlFor="sale-received" className="block text-sm font-medium text-slate-700 mb-1.5">
                {t('saleModal.totalReceivedLabel')} <span className="text-rose-500">*</span>
              </label>
              <input
                id="sale-received"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={form.total_received_brl}
                onChange={(e) => handleFieldChange('total_received_brl', e.target.value)}
                disabled={saving}
                placeholder="0.00"
                className={`block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 tabular-nums shadow-xs focus:outline-none focus:ring-2 ${
                  fieldErrors.total_received_brl
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15'
                    : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
                }`}
              />
              {fieldErrors.total_received_brl && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.total_received_brl}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="sale-customer" className="block text-sm font-medium text-slate-700 mb-1.5">
                {t('saleModal.customerLabel')}{' '}
                <span className="text-xs font-normal text-slate-400">{t('common.optional')}</span>
              </label>
              <input
                id="sale-customer"
                type="text"
                value={form.customer_name}
                onChange={(e) => handleFieldChange('customer_name', e.target.value)}
                disabled={saving}
                placeholder={t('saleModal.customerPlaceholder')}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>

            <div>
              <label htmlFor="sale-tracking" className="block text-sm font-medium text-slate-700 mb-1.5">
                {t('saleModal.trackingLabel')}{' '}
                <span className="text-xs font-normal text-slate-400">{t('common.optional')}</span>
              </label>
              <input
                id="sale-tracking"
                type="text"
                value={form.tracking_code}
                onChange={(e) => handleFieldChange('tracking_code', e.target.value)}
                disabled={saving}
                placeholder={t('saleModal.trackingPlaceholder')}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 shadow-xs focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
          </div>

          <div>
            <label htmlFor="sale-delivery" className="block text-sm font-medium text-slate-700 mb-1.5">
              {t('saleModal.deliveryLabel')}{' '}
              <span className="text-xs font-normal text-slate-400">{t('common.optional')}</span>
            </label>
            <select
              id="sale-delivery"
              value={form.delivery_id}
              onChange={(e) => handleFieldChange('delivery_id', e.target.value)}
              disabled={saving}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            >
              <option value="">{t('saleModal.noCourierLinkLater')}</option>
              {deliveries.map((delivery) => (
                <option key={delivery.id} value={delivery.id}>
                  {formatDate(delivery.delivery_date)} — {formatBRL(delivery.fee_brl)}
                  {delivery.notes ? ` (${delivery.notes})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Bundle Product Rows */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {t('saleModal.productsSectionTitle')}
                </h3>
                <p className="text-xs text-slate-500">{t('saleModal.productsSectionSubtitle')}</p>
              </div>
              <button
                type="button"
                onClick={handleAddItemRow}
                disabled={saving || !canAddMoreLines}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {t('saleModal.addProduct')}
              </button>
            </div>

            {fieldErrors.items && <p className="text-xs text-rose-600">{fieldErrors.items}</p>}

            <div className="space-y-3">
              {form.items.map((row, index) => {
                const selectedProduct = row.product_id ? productsById.get(row.product_id) : null;
                const rowError = itemErrors[index] || {};
                const unitCost = selectedProduct ? getProductUnitCost(selectedProduct) : 0;
                const qtyNum = Math.max(0, Number(row.quantity) || 0);
                const lineSubtotal = unitCost * qtyNum;

                const availableOptions = inStockProducts.filter(
                  (p) => p.id === row.product_id || !selectedProductIds.has(p.id),
                );

                return (
                  <div
                    key={index}
                    className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2.5"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-start">
                      <div className="sm:col-span-8">
                        <label
                          htmlFor={`sale-item-product-${index}`}
                          className="block text-xs font-medium text-slate-600 mb-1"
                        >
                          {t('saleModal.productBatchLabel', { index: index + 1 })}
                        </label>
                        <select
                          id={`sale-item-product-${index}`}
                          value={row.product_id}
                          onChange={(e) => handleItemChange(index, 'product_id', e.target.value)}
                          disabled={saving || inStockProducts.length === 0}
                          className={`block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs focus:outline-none focus:ring-2 ${
                            rowError.product_id
                              ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15'
                              : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
                          }`}
                        >
                          <option value="">{t('saleModal.selectBatchOption')}</option>
                          {availableOptions.map((product) => (
                            <option key={product.id} value={product.id}>
                              {product.name}
                              {product.category ? ` (${product.category})` : ''} · {product.origin}{' '}
                              ·{' '}
                              {t('saleModal.batchOptionSuffix', {
                                left: product.quantity_available,
                                cost: formatBRL(getProductUnitCost(product)),
                              })}
                            </option>
                          ))}
                        </select>
                        {rowError.product_id && (
                          <p className="mt-1 text-xs text-rose-600">{rowError.product_id}</p>
                        )}
                      </div>

                      <div className="sm:col-span-3">
                        <label
                          htmlFor={`sale-item-qty-${index}`}
                          className="block text-xs font-medium text-slate-600 mb-1"
                        >
                          {t('saleModal.quantityLabel')}
                        </label>
                        <input
                          id={`sale-item-qty-${index}`}
                          type="number"
                          min="1"
                          max={selectedProduct ? selectedProduct.quantity_available : undefined}
                          step="1"
                          inputMode="numeric"
                          value={row.quantity}
                          onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                          disabled={saving || !row.product_id}
                          className={`block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 tabular-nums shadow-xs focus:outline-none focus:ring-2 ${
                            rowError.quantity
                              ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15'
                              : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
                          }`}
                        />
                        {rowError.quantity && (
                          <p className="mt-1 text-xs text-rose-600">{rowError.quantity}</p>
                        )}
                      </div>

                      <div className="sm:col-span-1 flex sm:justify-end sm:pt-6">
                        {form.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItemRow(index)}
                            disabled={saving}
                            aria-label={t('saleModal.removeLineAria', { index: index + 1 })}
                            title={t('saleModal.removeLineTitle')}
                            className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    {selectedProduct && (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs text-slate-500 tabular-nums">
                        <span>
                          {t('saleModal.unitSnapshotCost')}{' '}
                          <strong className="font-semibold text-slate-700">
                            {formatBRL(unitCost)}
                          </strong>{' '}
                          ·{' '}
                          {t('saleModal.availableCount', {
                            count: formatInteger(selectedProduct.quantity_available),
                          })}
                        </span>
                        <span>
                          {t('saleModal.lineCost')}{' '}
                          <strong className="font-semibold text-slate-900">
                            {formatBRL(lineSubtotal)}
                          </strong>
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Sale Preview */}
          <div className="rounded-xl border border-slate-200 bg-slate-900 p-4 text-white space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calculator className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  {t('saleModal.previewTitle')}
                </span>
              </div>
              <span className="text-xs text-slate-400 tabular-nums">
                {t('saleModal.totalUnits', { count: preview.totalUnits })}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-lg bg-white/5 px-3 py-2.5">
                <p className="text-slate-400">{t('saleModal.itemsBaseCost')}</p>
                <p className="mt-1 text-sm font-semibold tabular-nums">
                  {formatBRL(preview.itemsCostBrl)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                  {form.delivery_id
                    ? t('saleModal.estCourier', {
                        amount: formatBRL(preview.estimatedCourierShareBrl),
                      })
                    : t('saleModal.noCourierZero')}
                </p>
              </div>

              <div className="rounded-lg bg-white/5 px-3 py-2.5">
                <p className="text-slate-400">{t('saleModal.totalCostBrl')}</p>
                <p className="mt-1 text-sm font-semibold tabular-nums">
                  {formatBRL(preview.totalCostBrl)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                  {t('saleModal.revenuePreview', { amount: formatBRL(preview.totalReceivedBrl) })}
                </p>
              </div>

              <div
                className={`rounded-lg px-3 py-2.5 ring-1 ${
                  preview.estimatedProfitBrl >= 0
                    ? 'bg-emerald-500/15 ring-emerald-400/30'
                    : 'bg-rose-500/15 ring-rose-400/30'
                }`}
              >
                <p className={preview.estimatedProfitBrl >= 0 ? 'text-emerald-200' : 'text-rose-200'}>
                  {t('saleModal.estimatedProfit')}
                </p>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span
                    className={`text-sm font-bold tabular-nums ${
                      preview.estimatedProfitBrl >= 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {formatBRL(preview.estimatedProfitBrl, { signed: true })}
                  </span>
                  <span
                    className={`inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums ${
                      preview.estimatedProfitBrl >= 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {preview.estimatedProfitBrl >= 0 ? (
                      <TrendingUp className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <TrendingDown className="h-3 w-3" aria-hidden="true" />
                    )}
                    {formatPercent(preview.estimatedProfitPct, { signed: true })}
                  </span>
                </div>
              </div>
            </div>

            {preview.stockImpacts.length > 0 && (
              <div className="border-t border-white/10 pt-3">
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-2">
                  {t('saleModal.stockImpact')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {preview.stockImpacts.map((impact) => (
                    <span
                      key={impact.productId}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs tabular-nums ${
                        impact.exceedsStock
                          ? 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/40'
                          : 'bg-white/10 text-slate-200'
                      }`}
                    >
                      <span className="truncate max-w-[160px]">{impact.name}</span>
                      <span className="font-semibold">
                        {impact.before} →{' '}
                        {impact.exceedsStock ? t('saleModal.insufficient') : impact.after}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </form>

        {/* Footer */}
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
            form="new-sale-form"
            disabled={saving || inStockProducts.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {t('saleModal.submit')}
          </button>
        </div>
      </div>
    </div>
  );
}