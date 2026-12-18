import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Info, Loader2, X } from 'lucide-react';
import { formatBRL, formatDate } from '../lib/format';
import { validateEditSalePayload } from '../lib/saleHelpers';

function buildInitialState(sale) {
  return {
    sale_date: sale?.sale_date ?? '',
    customer_name: sale?.customer_name ?? '',
    total_received_brl:
      sale?.total_received_brl !== null && sale?.total_received_brl !== undefined
        ? String(sale.total_received_brl)
        : '',
    tracking_code: sale?.tracking_code ?? '',
    delivery_id: sale?.delivery_id ?? '',
  };
}

export default function EditSaleModal({
  open,
  sale = null,
  deliveries = [],
  saving = false,
  submitError = '',
  onSave,
  onClose,
}) {
  const { t } = useTranslation();
  const [form, setForm] = useState(() => buildInitialState(sale));
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (!open || !sale) return;
    setForm(buildInitialState(sale));
    setFieldErrors({});
  }, [open, sale]);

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

  if (!open || !sale) return null;

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const result = validateEditSalePayload(form, { t });
    if (!result.isValid) {
      setFieldErrors(result.errors);
      return;
    }

    setFieldErrors({});
    await onSave?.(sale.id, result.payload);
  }

  const items = sale.sale_items || [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-sale-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
        onClick={() => !saving && onClose?.()}
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="edit-sale-modal-title" className="text-lg font-semibold text-slate-900">
              {t('editSaleModal.title')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{t('editSaleModal.subtitle')}</p>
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

        <form id="edit-sale-form" onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-4" noValidate>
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
              <label htmlFor="edit-sale-date" className="block text-sm font-medium text-slate-700 mb-1.5">
                {t('editSaleModal.saleDateLabel')} <span className="text-rose-500">*</span>
              </label>
              <input
                id="edit-sale-date"
                type="date"
                value={form.sale_date}
                onChange={(e) => handleChange('sale_date', e.target.value)}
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
              <label htmlFor="edit-sale-received" className="block text-sm font-medium text-slate-700 mb-1.5">
                {t('editSaleModal.totalReceivedLabel')} <span className="text-rose-500">*</span>
              </label>
              <input
                id="edit-sale-received"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={form.total_received_brl}
                onChange={(e) => handleChange('total_received_brl', e.target.value)}
                disabled={saving}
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
              <label htmlFor="edit-sale-customer" className="block text-sm font-medium text-slate-700 mb-1.5">
                {t('editSaleModal.customerLabel')}{' '}
                <span className="text-xs font-normal text-slate-400">{t('common.optional')}</span>
              </label>
              <input
                id="edit-sale-customer"
                type="text"
                value={form.customer_name}
                onChange={(e) => handleChange('customer_name', e.target.value)}
                disabled={saving}
                placeholder={t('editSaleModal.customerPlaceholder')}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>

            <div>
              <label htmlFor="edit-sale-tracking" className="block text-sm font-medium text-slate-700 mb-1.5">
                {t('editSaleModal.trackingLabel')}{' '}
                <span className="text-xs font-normal text-slate-400">{t('common.optional')}</span>
              </label>
              <input
                id="edit-sale-tracking"
                type="text"
                value={form.tracking_code}
                onChange={(e) => handleChange('tracking_code', e.target.value)}
                disabled={saving}
                placeholder={t('saleModal.trackingPlaceholder')}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 shadow-xs focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-sale-delivery" className="block text-sm font-medium text-slate-700 mb-1.5">
              {t('editSaleModal.deliveryLabel')}
            </label>
            <select
              id="edit-sale-delivery"
              value={form.delivery_id}
              onChange={(e) => handleChange('delivery_id', e.target.value)}
              disabled={saving}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            >
              <option value="">{t('editSaleModal.noCourierShare')}</option>
              {deliveries.map((delivery) => (
                <option key={delivery.id} value={delivery.id}>
                  {formatDate(delivery.delivery_date)} — {formatBRL(delivery.fee_brl)}
                  {delivery.notes ? ` (${delivery.notes})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Read-only items lock notice */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
            <div className="flex items-start gap-2 text-xs text-slate-600">
              <Info className="h-4 w-4 shrink-0 text-slate-500 mt-0.5" aria-hidden="true" />
              <p>{t('editSaleModal.itemsLockNotice')}</p>
            </div>
            {items.length > 0 && (
              <ul className="divide-y divide-slate-200/70 rounded-lg border border-slate-200 bg-white text-xs">
                {items.map((item) => (
                  <li key={item.id} className="flex items-center justify-between px-3 py-2 gap-2">
                    <span className="font-medium text-slate-800 truncate">
                      {item.products?.name || t('common.product')} × {item.quantity}
                    </span>
                    <span className="text-slate-500 tabular-nums shrink-0">
                      {t('editSaleModal.perUnit', { amount: formatBRL(item.unit_base_cost_brl) })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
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
            form="edit-sale-form"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {t('common.saveChanges')}
          </button>
        </div>
      </div>
    </div>
  );
}