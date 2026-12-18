import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Boxes,
  CheckCircle2,
  CircleDollarSign,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import DeliveryModal from '../components/DeliveryModal';
import { useSettings } from '../context/SettingsContext';
import { enrichDeliveriesWithSplit, summarizeDeliveries } from '../lib/deliveryHelpers';
import { formatBRL, formatDate, formatInteger } from '../lib/format';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export default function DeliveriesPage() {
  const { t } = useTranslation();
  const { settings } = useSettings();

  const [deliveries, setDeliveries] = useState([]);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDelivery, setEditingDelivery] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const [deletingDelivery, setDeletingDelivery] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const fetchData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setDeliveries([]);
      setSales([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError('');

    try {
      const [deliveriesRes, salesRes] = await Promise.all([
        supabase
          .from('deliveries')
          .select('id, delivery_date, fee_brl, notes, created_at, updated_at')
          .order('delivery_date', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('sales')
          .select(
            'id, sale_date, customer_name, total_received_brl, tracking_code, delivery_id, created_at, sale_items (id, product_id, quantity, unit_base_cost_brl, products (id, name, category, origin))',
          )
          .order('sale_date', { ascending: false })
          .order('created_at', { ascending: false }),
      ]);

      if (deliveriesRes.error) throw deliveriesRes.error;
      if (salesRes.error) throw salesRes.error;

      setDeliveries(deliveriesRes.data || []);
      setSales(salesRes.data || []);
    } catch (err) {
      setLoadError(err?.message || t('deliveries.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const enrichedDeliveries = useMemo(
    () => enrichDeliveriesWithSplit(deliveries, sales),
    [deliveries, sales],
  );

  const summary = useMemo(
    () => summarizeDeliveries(enrichedDeliveries),
    [enrichedDeliveries],
  );

  const unlinkedSalesCount = useMemo(
    () => sales.filter((s) => !s.delivery_id).length,
    [sales],
  );

  function openCreateModal() {
    setEditingDelivery(null);
    setSaveError('');
    setStatusMessage('');
    setModalOpen(true);
  }

  function openEditModal(delivery) {
    setEditingDelivery(delivery);
    setSaveError('');
    setStatusMessage('');
    setModalOpen(true);
  }

  async function handleSaveDelivery(rpcParams) {
    if (!supabase) return;

    setSaving(true);
    setSaveError('');

    try {
      const { error } = await supabase.rpc('save_delivery_with_sales', rpcParams);
      if (error) throw error;

      const linkedCount = rpcParams.p_sale_ids.length;
      setModalOpen(false);
      setEditingDelivery(null);
      setStatusMessage(
        rpcParams.p_delivery_id
          ? t('deliveries.updatedSuccess', { count: linkedCount })
          : t('deliveries.createdSuccess', { count: linkedCount }),
      );
      await fetchData();
    } catch (err) {
      setSaveError(err?.message || t('deliveries.saveError'));
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!supabase || !deletingDelivery) return;

    setDeleting(true);
    setDeleteError('');

    try {
      const { error } = await supabase
        .from('deliveries')
        .delete()
        .eq('id', deletingDelivery.id);

      if (error) throw error;

      const unlinkedCount = deletingDelivery.linkedSalesCount || 0;
      setDeletingDelivery(null);
      setStatusMessage(
        unlinkedCount > 0
          ? t('deliveries.deletedUnlinkedSuccess', { count: unlinkedCount })
          : t('deliveries.deletedSuccess'),
      );
      await fetchData();
    } catch (err) {
      setDeleteError(err?.message || t('deliveries.deleteError'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {t('deliveries.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t('deliveries.subtitle')}</p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setStatusMessage('');
              fetchData();
            }}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            {t('common.refresh')}
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t('deliveries.newTrip')}
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <section aria-label={t('deliveries.summaryAria')} className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {t('deliveries.summary.totalTrips')}
            </p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Truck className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {formatInteger(summary.totalTrips)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {t('deliveries.summary.defaultFee', {
              amount: formatBRL(settings?.default_delivery_fee_brl ?? 30),
            })}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {t('deliveries.summary.totalSpend')}
            </p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <CircleDollarSign className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {formatBRL(summary.totalSpendBrl)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{t('deliveries.summary.combinedFees')}</p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {t('deliveries.summary.linkedSales')}
            </p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {formatInteger(summary.totalLinkedSales)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {t('deliveries.summary.unlinkedSales', { count: unlinkedSalesCount })}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {t('deliveries.summary.avgCostPerUnit')}
            </p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <Boxes className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {formatBRL(summary.avgCostPerUnitBrl)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {t('deliveries.summary.shippedUnits', { count: summary.totalUnitsShipped })}
          </p>
        </div>
      </section>

      {loadError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" aria-hidden="true" />
          <span>{loadError}</span>
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage('')}
            aria-label={t('common.dismissNotification')}
            className="rounded-md p-1 text-emerald-700 hover:bg-emerald-100"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Delivery Trips List */}
      {loading ? (
        <div className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-500 shadow-xs">
          <Loader2 className="h-5 w-5 animate-spin text-slate-600" aria-hidden="true" />
          <span>{t('deliveries.loading')}</span>
        </div>
      ) : enrichedDeliveries.length === 0 ? (
        <section className="rounded-xl border border-slate-200/90 bg-white px-6 py-16 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
            <Truck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900">
            {t('deliveries.emptyTitle')}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            {t('deliveries.emptyDescription')}
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t('deliveries.recordFirst')}
          </button>
        </section>
      ) : (
        <div className="space-y-4">
          {enrichedDeliveries.map((delivery) => (
            <article
              key={delivery.id}
              className="rounded-xl border border-slate-200/90 bg-white shadow-xs overflow-hidden"
            >
              {/* Trip Header */}
              <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-emerald-400">
                    <Truck className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-slate-900 tabular-nums">
                        {formatDate(delivery.delivery_date)}
                      </h2>
                      <span className="inline-flex items-center rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-800 ring-1 ring-inset ring-slate-200 tabular-nums">
                        {t('deliveries.feeBadge', { amount: formatBRL(delivery.feeBrl) })}
                      </span>
                    </div>
                    {delivery.notes && (
                      <p className="mt-0.5 text-xs text-slate-500">{delivery.notes}</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 sm:gap-5">
                  <div className="flex items-center gap-4 text-xs tabular-nums">
                    <div>
                      <p className="text-slate-400">{t('deliveries.salesLabel')}</p>
                      <p className="font-semibold text-slate-900">
                        {formatInteger(delivery.linkedSalesCount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">{t('deliveries.totalUnitsLabel')}</p>
                      <p className="font-semibold text-slate-900">
                        {formatInteger(delivery.totalUnits)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">{t('deliveries.costPerUnitLabel')}</p>
                      <p className="font-semibold text-emerald-700">
                        {formatBRL(delivery.costPerUnitBrl)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 border-l border-slate-200 pl-3">
                    <button
                      type="button"
                      onClick={() => openEditModal(delivery)}
                      aria-label={t('deliveries.editAria', { date: delivery.delivery_date })}
                      title={t('deliveries.editTitle')}
                      className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white hover:text-slate-900"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError('');
                        setStatusMessage('');
                        setDeletingDelivery(delivery);
                      }}
                      aria-label={t('deliveries.deleteAria', { date: delivery.delivery_date })}
                      title={t('deliveries.deleteTitle')}
                      className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Linked Sales Breakdown */}
              {delivery.linkedSales.length === 0 ? (
                <div className="px-5 py-5 text-xs text-slate-500">
                  {t('deliveries.noLinkedSales')}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
                    <thead className="bg-white text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <tr>
                        <th scope="col" className="px-5 py-2.5">{t('deliveries.columns.saleDate')}</th>
                        <th scope="col" className="px-4 py-2.5">{t('deliveries.columns.customer')}</th>
                        <th scope="col" className="px-4 py-2.5">{t('deliveries.columns.items')}</th>
                        <th scope="col" className="px-4 py-2.5 text-right">{t('deliveries.columns.unitsInSale')}</th>
                        <th scope="col" className="px-5 py-2.5 text-right">{t('deliveries.columns.courierShare')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {delivery.linkedSales.map((sale) => {
                        const items = sale.sale_items || [];
                        const isBundle = items.length > 1;

                        return (
                          <tr key={sale.id} className="hover:bg-slate-50/70">
                            <td className="px-5 py-3 whitespace-nowrap font-medium text-slate-700 tabular-nums">
                              {formatDate(sale.sale_date)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-slate-900 font-medium">
                              {sale.customer_name || (
                                <span className="font-normal text-slate-400">
                                  {t('common.unspecified')}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-slate-600">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {isBundle && (
                                  <span className="rounded-full bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                                    {t('common.bundle')}
                                  </span>
                                )}
                                <span>
                                  {items
                                    .map((i) => `${i.products?.name || t('common.product')} ×${i.quantity}`)
                                    .join(', ')}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-right font-semibold text-slate-700 tabular-nums">
                              {formatInteger(sale.unitsInSale)}
                            </td>
                            <td className="px-5 py-3 whitespace-nowrap text-right font-semibold text-slate-900 tabular-nums">
                              {formatBRL(sale.courierShareBrl)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <DeliveryModal
        open={modalOpen}
        delivery={editingDelivery}
        sales={sales}
        settings={settings}
        saving={saving}
        submitError={saveError}
        onSave={handleSaveDelivery}
        onClose={() => !saving && setModalOpen(false)}
      />

      <ConfirmModal
        open={Boolean(deletingDelivery)}
        title={t('deliveries.deleteModal.title')}
        description={
          deletingDelivery
            ? t('deliveries.deleteModal.description', {
                date: formatDate(deletingDelivery.delivery_date),
                fee: formatBRL(deletingDelivery.feeBrl),
                count: deletingDelivery.linkedSalesCount,
              })
            : ''
        }
        confirmLabel={t('deliveries.deleteModal.confirm')}
        loading={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
        onClose={() => !deleting && setDeletingDelivery(null)}
      />
    </div>
  );
}