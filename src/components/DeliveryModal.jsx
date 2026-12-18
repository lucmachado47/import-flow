import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Calculator,
  CheckSquare,
  Loader2,
  Search,
  Square,
  Truck,
  X,
} from 'lucide-react';
import { DEFAULT_SETTINGS, getSaleUnits } from '../lib/calculations';
import {
  getSelectableSalesForDelivery,
  previewDeliverySplit,
  validateDeliveryPayload,
} from '../lib/deliveryHelpers';
import { formatBRL, formatDate, formatInteger, getTodayISODate } from '../lib/format';

function createInitialForm(delivery, sales, settings) {
  if (delivery) {
    const linkedSaleIds = sales
      .filter((s) => s.delivery_id === delivery.id)
      .map((s) => s.id);

    return {
      delivery_date: delivery.delivery_date ?? getTodayISODate(),
      fee_brl: String(delivery.fee_brl ?? 0),
      notes: delivery.notes ?? '',
      sale_ids: linkedSaleIds,
    };
  }

  const defaultFee = Number(
    settings?.default_delivery_fee_brl ?? DEFAULT_SETTINGS.default_delivery_fee_brl,
  );

  return {
    delivery_date: getTodayISODate(),
    fee_brl: defaultFee.toFixed(2),
    notes: '',
    sale_ids: [],
  };
}

function formatSaleItemsSummary(sale, t) {
  const items = sale?.sale_items || [];
  if (items.length === 0) return t('common.noItems');
  return items
    .map((item) => `${item.products?.name || t('common.product')} ×${item.quantity}`)
    .join(', ');
}

export default function DeliveryModal({
  open,
  delivery = null,
  sales = [],
  settings,
  saving = false,
  submitError = '',
  onSave,
  onClose,
}) {
  const { t } = useTranslation();
  const mode = delivery ? 'edit' : 'add';
  const [form, setForm] = useState(() => createInitialForm(delivery, sales, settings));
  const [fieldErrors, setFieldErrors] = useState({});
  const [saleSearch, setSaleSearch] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm(createInitialForm(delivery, sales, settings));
    setFieldErrors({});
    setSaleSearch('');
  }, [open, delivery, sales, settings]);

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

  const selectableSales = useMemo(
    () => getSelectableSalesForDelivery(sales, delivery?.id ?? null),
    [sales, delivery?.id],
  );

  const visibleSelectableSales = useMemo(() => {
    const q = saleSearch.trim().toLowerCase();
    if (!q) return selectableSales;
    return selectableSales.filter((sale) => {
      const customer = String(sale.customer_name || '').toLowerCase();
      const tracking = String(sale.tracking_code || '').toLowerCase();
      const itemsText = formatSaleItemsSummary(sale, t).toLowerCase();
      return customer.includes(q) || tracking.includes(q) || itemsText.includes(q);
    });
  }, [selectableSales, saleSearch, t]);

  const selectedSaleIdsSet = useMemo(() => new Set(form.sale_ids), [form.sale_ids]);

  const selectedSales = useMemo(
    () => selectableSales.filter((sale) => selectedSaleIdsSet.has(sale.id)),
    [selectableSales, selectedSaleIdsSet],
  );

  const splitPreview = useMemo(
    () => previewDeliverySplit(form.fee_brl, selectedSales),
    [form.fee_brl, selectedSales],
  );

  if (!open) return null;

  function handleFieldChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function toggleSale(saleId) {
    setForm((prev) => {
      const exists = prev.sale_ids.includes(saleId);
      return {
        ...prev,
        sale_ids: exists
          ? prev.sale_ids.filter((id) => id !== saleId)
          : [...prev.sale_ids, saleId],
      };
    });
  }

  function handleSelectAllVisible() {
    setForm((prev) => {
      const merged = new Set(prev.sale_ids);
      for (const sale of visibleSelectableSales) {
        merged.add(sale.id);
      }
      return { ...prev, sale_ids: Array.from(merged) };
    });
  }

  function handleClearSelection() {
    setForm((prev) => ({ ...prev, sale_ids: [] }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const result = validateDeliveryPayload(form, {
      editingDeliveryId: delivery?.id ?? null,
      t,
    });

    if (!result.isValid) {
      setFieldErrors(result.errors);
      return;
    }

    setFieldErrors({});
    await onSave?.(result.rpcParams);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delivery-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
        onClick={() => !saving && onClose?.()}
      />

      <div className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Truck className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="delivery-modal-title" className="text-lg font-semibold text-slate-900">
                {mode === 'edit' ? t('deliveryModal.editTitle') : t('deliveryModal.addTitle')}
              </h2>
              <p className="text-xs text-slate-500">{t('deliveryModal.subtitle')}</p>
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
        <form
          id="delivery-form"
          onSubmit={handleSubmit}
          className="overflow-y-auto px-6 py-5 space-y-5"
          noValidate
        >
          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Date & Fee */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="delivery-date"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                {t('deliveryModal.dateLabel')} <span className="text-rose-500">*</span>
              </label>
              <input
                id="delivery-date"
                type="date"
                value={form.delivery_date}
                onChange={(e) => handleFieldChange('delivery_date', e.target.value)}
                disabled={saving}
                className={`block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs focus:outline-none focus:ring-2 ${
                  fieldErrors.delivery_date
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15'
                    : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
                }`}
              />
              {fieldErrors.delivery_date && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.delivery_date}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="delivery-fee"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                {t('deliveryModal.feeLabel')} <span className="text-rose-500">*</span>
              </label>
              <input
                id="delivery-fee"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={form.fee_brl}
                onChange={(e) => handleFieldChange('fee_brl', e.target.value)}
                disabled={saving}
                placeholder="30.00"
                className={`block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 tabular-nums shadow-xs focus:outline-none focus:ring-2 ${
                  fieldErrors.fee_brl
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15'
                    : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
                }`}
              />
              {fieldErrors.fee_brl ? (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.fee_brl}</p>
              ) : (
                mode === 'add' && (
                  <p className="mt-1 text-xs text-slate-500">
                    {t('deliveryModal.feeDefaultHint', {
                      amount: formatBRL(settings?.default_delivery_fee_brl ?? 30),
                    })}
                  </p>
                )
              )}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="delivery-notes" className="block text-sm font-medium text-slate-700 mb-1.5">
              {t('deliveryModal.notesLabel')}{' '}
              <span className="text-xs font-normal text-slate-400">{t('common.optional')}</span>
            </label>
            <input
              id="delivery-notes"
              type="text"
              value={form.notes}
              onChange={(e) => handleFieldChange('notes', e.target.value)}
              disabled={saving}
              placeholder={t('deliveryModal.notesPlaceholder')}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>

          {/* Link Sales Checklist */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {t('deliveryModal.linkSalesTitle')}
                </h3>
                <p className="text-xs text-slate-500">{t('deliveryModal.linkSalesSubtitle')}</p>
              </div>
              {selectableSales.length > 0 && (
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={handleSelectAllVisible}
                    disabled={saving}
                    className="font-medium text-indigo-700 hover:text-indigo-900"
                  >
                    {t('deliveryModal.selectAll')}
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={handleClearSelection}
                    disabled={saving || form.sale_ids.length === 0}
                    className="font-medium text-slate-500 hover:text-slate-800 disabled:opacity-40"
                  >
                    {t('common.clear')}
                  </button>
                </div>
              )}
            </div>

            {selectableSales.length > 4 && (
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={saleSearch}
                  onChange={(e) => setSaleSearch(e.target.value)}
                  placeholder={t('deliveryModal.filterPlaceholder')}
                  className="block w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                />
              </div>
            )}

            {selectableSales.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white px-4 py-6 text-center text-xs text-slate-500">
                {t('deliveryModal.noUnlinkedSales')}
              </div>
            ) : visibleSelectableSales.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white px-4 py-5 text-center text-xs text-slate-500">
                {t('deliveryModal.noSearchMatches', { query: saleSearch })}
              </div>
            ) : (
              <div className="max-h-60 overflow-y-auto space-y-2 pr-0.5">
                {visibleSelectableSales.map((sale) => {
                  const checked = selectedSaleIdsSet.has(sale.id);
                  const units = getSaleUnits(sale);
                  const share = checked ? splitPreview.sharesBySaleId[sale.id] ?? 0 : null;
                  const alreadyLinkedHere = mode === 'edit' && sale.delivery_id === delivery?.id;

                  return (
                    <label
                      key={sale.id}
                      className={[
                        'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition',
                        checked
                          ? 'border-slate-900 bg-white shadow-2xs ring-1 ring-slate-900/10'
                          : 'border-slate-200 bg-white/80 hover:border-slate-300 hover:bg-white',
                      ].join(' ')}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={saving}
                        onChange={() => toggleSale(sale.id)}
                        className="sr-only"
                      />
                      <span className="mt-0.5 shrink-0 text-slate-700">
                        {checked ? (
                          <CheckSquare className="h-4 w-4 text-slate-900" aria-hidden="true" />
                        ) : (
                          <Square className="h-4 w-4 text-slate-400" aria-hidden="true" />
                        )}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="text-xs font-semibold text-slate-900 truncate">
                              {sale.customer_name || t('common.unspecifiedCustomer')}
                            </span>
                            <span className="text-[11px] text-slate-400 tabular-nums">
                              · {formatDate(sale.sale_date)}
                            </span>
                            {alreadyLinkedHere && (
                              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                                {t('common.linked')}
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-semibold text-slate-900 tabular-nums">
                            {formatBRL(sale.total_received_brl)}
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                          <span className="truncate">{formatSaleItemsSummary(sale, t)}</span>
                          <div className="flex items-center gap-2 shrink-0 tabular-nums">
                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                              {t('common.unit', { count: units })}
                            </span>
                            {checked && share !== null && (
                              <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                                {t('deliveryModal.shareBadge', { amount: formatBRL(share) })}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Live Cost Split Preview */}
          <div className="rounded-xl border border-slate-200 bg-slate-900 p-4 text-white space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calculator className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  {t('deliveryModal.previewTitle')}
                </span>
              </div>
              <span className="text-xs text-slate-400 tabular-nums">
                {t('deliveryModal.previewFee', { amount: formatBRL(splitPreview.feeBrl) })}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-lg bg-white/5 px-3 py-2.5">
                <p className="text-slate-400">{t('deliveryModal.linkedSales')}</p>
                <p className="mt-1 text-sm font-semibold tabular-nums">
                  {formatInteger(splitPreview.selectedSalesCount)}
                </p>
              </div>
              <div className="rounded-lg bg-white/5 px-3 py-2.5">
                <p className="text-slate-400">{t('deliveryModal.totalUnitsInTrip')}</p>
                <p className="mt-1 text-sm font-semibold tabular-nums">
                  {formatInteger(splitPreview.totalUnits)}
                </p>
              </div>
              <div className="rounded-lg bg-emerald-500/15 ring-1 ring-emerald-400/30 px-3 py-2.5">
                <p className="text-emerald-200">{t('deliveryModal.costPerUnit')}</p>
                <p className="mt-1 text-base font-bold text-emerald-300 tabular-nums">
                  {formatBRL(splitPreview.costPerUnitBrl)}
                </p>
              </div>
            </div>

            {splitPreview.breakdown.length > 0 && (
              <div className="border-t border-white/10 pt-3 space-y-1.5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  {t('deliveryModal.perSaleShare')}
                </p>
                <ul className="space-y-1 text-xs">
                  {splitPreview.breakdown.map((row) => (
                    <li
                      key={row.saleId}
                      className="flex items-center justify-between gap-3 rounded-md bg-white/5 px-2.5 py-1.5 tabular-nums"
                    >
                      <span className="truncate text-slate-200">
                        {row.customerName || t('common.unspecified')} ({formatDate(row.saleDate)}) ·{' '}
                        {t('common.unitsShort', { count: formatInteger(row.unitsInSale) })}
                      </span>
                      <span className="font-semibold text-emerald-300 shrink-0">
                        {formatBRL(row.courierShareBrl)}
                      </span>
                    </li>
                  ))}
                </ul>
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
            form="delivery-form"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {mode === 'edit' ? t('common.saveChanges') : t('deliveryModal.createDelivery')}
          </button>
        </div>
      </div>
    </div>
  );
}