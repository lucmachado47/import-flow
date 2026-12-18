import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  CheckCircle2,
  CircleDollarSign,
  Loader2,
  Pencil,
  Percent,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Truck,
  X,
} from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import EditSaleModal from '../components/EditSaleModal';
import SaleModal from '../components/SaleModal';
import TrackingActions from '../components/TrackingActions';
import { formatBRL, formatDate, formatInteger, formatPercent } from '../lib/format';
import {
  enrichSalesWithMetrics,
  filterEnrichedSales,
  summarizeEnrichedSales,
} from '../lib/saleHelpers';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const COURIER_FILTERS = [
  { key: 'ALL', labelKey: 'sales.filters.all' },
  { key: 'WITH_COURIER', labelKey: 'sales.filters.withCourier' },
  { key: 'NO_COURIER', labelKey: 'sales.filters.noCourier' },
];

export default function SalesPage() {
  const { t } = useTranslation();
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [courierFilter, setCourierFilter] = useState('ALL');
  const [statusMessage, setStatusMessage] = useState('');

  const [newSaleOpen, setNewSaleOpen] = useState(false);
  const [creatingSale, setCreatingSale] = useState(false);
  const [createError, setCreateError] = useState('');

  const [editingSale, setEditingSale] = useState(null);
  const [updatingSale, setUpdatingSale] = useState(false);
  const [updateError, setUpdateError] = useState('');

  const [deletingSale, setDeletingSale] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const fetchData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setSales([]);
      setProducts([]);
      setDeliveries([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError('');

    try {
      const [salesRes, productsRes, deliveriesRes] = await Promise.all([
        supabase
          .from('sales')
          .select(
            'id, sale_date, customer_name, total_received_brl, tracking_code, delivery_id, created_at, updated_at, sale_items (id, product_id, quantity, unit_base_cost_brl, products (id, name, category, origin))',
          )
          .order('sale_date', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('products')
          .select('id, name, category, origin, quantity_purchased, quantity_available, unit_base_cost_brl')
          .order('name', { ascending: true }),
        supabase
          .from('deliveries')
          .select('id, delivery_date, fee_brl, notes, created_at')
          .order('delivery_date', { ascending: false })
          .order('created_at', { ascending: false }),
      ]);

      if (salesRes.error) throw salesRes.error;
      if (productsRes.error) throw productsRes.error;
      if (deliveriesRes.error) throw deliveriesRes.error;

      setSales(salesRes.data || []);
      setProducts(productsRes.data || []);
      setDeliveries(deliveriesRes.data || []);
    } catch (err) {
      setLoadError(err?.message || t('sales.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Compute courier shares and profit metrics across the FULL unfiltered dataset FIRST
  const enrichedSales = useMemo(
    () => enrichSalesWithMetrics(sales, deliveries),
    [sales, deliveries],
  );

  const summary = useMemo(() => summarizeEnrichedSales(enrichedSales), [enrichedSales]);

  const filterCounts = useMemo(() => {
    let withCourier = 0;
    let noCourier = 0;
    for (const sale of enrichedSales) {
      if (sale.delivery_id) withCourier += 1;
      else noCourier += 1;
    }
    return {
      ALL: enrichedSales.length,
      WITH_COURIER: withCourier,
      NO_COURIER: noCourier,
    };
  }, [enrichedSales]);

  const filteredSales = useMemo(
    () => filterEnrichedSales(enrichedSales, { searchQuery, courierFilter }),
    [enrichedSales, searchQuery, courierFilter],
  );

  async function handleCreateSale(rpcParams) {
    if (!supabase) return;

    setCreatingSale(true);
    setCreateError('');

    try {
      const { error } = await supabase.rpc('create_sale_with_items', rpcParams);
      if (error) throw error;

      setNewSaleOpen(false);
      setStatusMessage(
        rpcParams.p_items.length > 1
          ? t('sales.createdBundleSuccess', { count: rpcParams.p_items.length })
          : t('sales.createdSingleSuccess'),
      );
      await fetchData();
    } catch (err) {
      setCreateError(err?.message || t('sales.createError'));
    } finally {
      setCreatingSale(false);
    }
  }

  async function handleUpdateSale(saleId, payload) {
    if (!supabase) return;

    setUpdatingSale(true);
    setUpdateError('');

    try {
      const { error } = await supabase
        .from('sales')
        .update(payload)
        .eq('id', saleId)
        .select()
        .single();

      if (error) throw error;

      setEditingSale(null);
      setStatusMessage(t('sales.updatedSuccess'));
      await fetchData();
    } catch (err) {
      setUpdateError(err?.message || t('sales.updateError'));
    } finally {
      setUpdatingSale(false);
    }
  }

  async function handleConfirmDelete() {
    if (!supabase || !deletingSale) return;

    setDeleting(true);
    setDeleteError('');

    try {
      const { error } = await supabase.from('sales').delete().eq('id', deletingSale.id);
      if (error) throw error;

      const restoredUnits = deletingSale.metrics?.unitsCount ?? 0;
      setDeletingSale(null);
      setStatusMessage(t('sales.deletedSuccess', { count: restoredUnits }));
      await fetchData();
    } catch (err) {
      setDeleteError(err?.message || t('sales.deleteError'));
    } finally {
      setDeleting(false);
    }
  }

  function buildDeleteDescription(sale) {
    if (!sale) return '';
    const items = sale.sale_items || [];
    const summaryList = items
      .map((item) => `${item.products?.name || t('common.product')} (×${item.quantity})`)
      .join(', ');
    const customerPart = sale.customer_name
      ? t('sales.deleteModal.forCustomer', { customer: sale.customer_name })
      : '';
    const itemsPart = summaryList ? ` — ${summaryList}` : '';
    return t('sales.deleteModal.description', {
      date: formatDate(sale.sale_date),
      customerPart,
      itemsPart,
    });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {t('sales.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t('sales.subtitle')}</p>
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
            onClick={() => {
              setCreateError('');
              setStatusMessage('');
              setNewSaleOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t('sales.newSale')}
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <section aria-label={t('sales.summaryAria')} className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {t('sales.summary.sales')}
            </p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {formatInteger(summary.salesCount)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {t('sales.summary.totalUnitsSold', { count: formatInteger(summary.totalUnits) })}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {t('sales.summary.totalRevenue')}
            </p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
              <CircleDollarSign className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {formatBRL(summary.totalRevenueBrl)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{t('sales.summary.grossAmountBrl')}</p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {t('sales.summary.netProfit')}
            </p>
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                summary.netProfitBrl >= 0
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-rose-50 text-rose-700'
              }`}
            >
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p
            className={`mt-3 text-2xl font-semibold tracking-tight tabular-nums ${
              summary.netProfitBrl >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatBRL(summary.netProfitBrl, { signed: summary.netProfitBrl !== 0 })}
          </p>
          <p className="mt-1 text-xs text-slate-500">{t('sales.summary.afterBaseAndCourier')}</p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {t('sales.summary.avgProfitPct')}
            </p>
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                summary.averageProfitPct >= 0
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-rose-50 text-rose-700'
              }`}
            >
              <Percent className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p
            className={`mt-3 text-2xl font-semibold tracking-tight tabular-nums ${
              summary.averageProfitPct >= 0 ? 'text-slate-900' : 'text-rose-700'
            }`}
          >
            {formatPercent(summary.averageProfitPct, { signed: summary.averageProfitPct < 0 })}
          </p>
          <p className="mt-1 text-xs text-slate-500">{t('sales.summary.meanMargin')}</p>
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

      {/* Search, Filter & Ledger Table */}
      <section className="rounded-xl border border-slate-200/90 bg-white shadow-xs overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('sales.searchPlaceholder')}
              className="block w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label={t('sales.filterByCourierAria')}
          >
            {COURIER_FILTERS.map(({ key, labelKey }) => {
              const active = courierFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCourierFilter(key)}
                  className={[
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                    active
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900',
                  ].join(' ')}
                >
                  <span>{t(labelKey)}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
                    }`}
                  >
                    {filterCounts[key]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2.5 py-16 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-slate-600" aria-hidden="true" />
            <span>{t('sales.loading')}</span>
          </div>
        ) : enrichedSales.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              <ShoppingBag className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">{t('sales.emptyTitle')}</h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
              {t('sales.emptyDescription')}
            </p>
            <button
              type="button"
              onClick={() => {
                setCreateError('');
                setNewSaleOpen(true);
              }}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t('sales.recordFirstSale')}
            </button>
          </div>
        ) : filteredSales.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-semibold text-slate-800">{t('sales.noMatchesTitle')}</p>
            <p className="mt-1 text-xs text-slate-500">{t('sales.noMatchesDescription')}</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCourierFilter('ALL');
              }}
              className="mt-4 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {t('common.clearFilters')}
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50/90 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3.5">{t('sales.columns.date')}</th>
                  <th scope="col" className="px-4 py-3.5">{t('sales.columns.customer')}</th>
                  <th scope="col" className="px-4 py-3.5">{t('sales.columns.items')}</th>
                  <th scope="col" className="px-3 py-3.5 text-right">{t('sales.columns.units')}</th>
                  <th scope="col" className="px-4 py-3.5 text-right">{t('sales.columns.revenue')}</th>
                  <th scope="col" className="px-4 py-3.5 text-right">{t('sales.columns.itemsCost')}</th>
                  <th scope="col" className="px-4 py-3.5 text-right">{t('sales.columns.courierShare')}</th>
                  <th scope="col" className="px-4 py-3.5 text-right">{t('sales.columns.totalCost')}</th>
                  <th scope="col" className="px-4 py-3.5 text-right">{t('sales.columns.profit')}</th>
                  <th scope="col" className="px-4 py-3.5">{t('sales.columns.tracking')}</th>
                  <th scope="col" className="px-5 py-3.5 text-right">{t('sales.columns.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredSales.map((sale) => {
                  const items = sale.sale_items || [];
                  const isBundle = items.length > 1;
                  const { metrics } = sale;

                  return (
                    <tr key={sale.id} className="hover:bg-slate-50/70 transition-colors align-top">
                      {/* Date */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-xs font-medium text-slate-700 tabular-nums">
                        {formatDate(sale.sale_date)}
                      </td>

                      {/* Customer */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {sale.customer_name ? (
                          <span className="font-medium text-slate-900">{sale.customer_name}</span>
                        ) : (
                          <span className="text-xs text-slate-400">{t('common.unspecified')}</span>
                        )}
                      </td>

                      {/* Items */}
                      <td className="px-4 py-3.5 min-w-[200px]">
                        <div className="space-y-1">
                          {isBundle && (
                            <span className="inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700 ring-1 ring-inset ring-indigo-200">
                              {t('sales.bundleItems', { count: items.length })}
                            </span>
                          )}
                          <ul className="space-y-0.5 text-xs">
                            {items.map((item) => (
                              <li key={item.id} className="flex items-baseline gap-1.5 text-slate-800">
                                <span className="font-medium">
                                  {item.products?.name || t('common.product')}
                                </span>
                                <span className="text-slate-500 tabular-nums">×{item.quantity}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </td>

                      {/* Units */}
                      <td className="px-3 py-3.5 whitespace-nowrap text-right text-xs font-semibold text-slate-700 tabular-nums">
                        {formatInteger(metrics.unitsCount)}
                      </td>

                      {/* Revenue */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-right font-semibold text-slate-900 tabular-nums">
                        {formatBRL(metrics.totalReceivedBrl)}
                      </td>

                      {/* Items Cost */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-right text-xs text-slate-600 tabular-nums">
                        {formatBRL(metrics.itemsCostBrl)}
                      </td>

                      {/* Courier Share */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-right tabular-nums">
                        {metrics.hasCourier ? (
                          <div className="flex flex-col items-end">
                            <span className="text-xs font-medium text-slate-800">
                              {formatBRL(metrics.courierShareBrl)}
                            </span>
                            {sale.delivery && (
                              <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-400">
                                <Truck className="h-3 w-3" aria-hidden="true" />
                                {formatDate(sale.delivery.delivery_date)}
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-col items-end gap-0.5">
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500 ring-1 ring-inset ring-slate-200">
                              {t('common.noCourier')}
                            </span>
                            <span className="text-[11px] text-slate-400">{formatBRL(0)}</span>
                          </div>
                        )}
                      </td>

                      {/* Total Cost */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-right text-xs font-medium text-slate-700 tabular-nums">
                        {formatBRL(metrics.totalCostBrl)}
                      </td>

                      {/* Profit BRL & % */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-right tabular-nums">
                        <div className="flex flex-col items-end gap-1">
                          <span
                            className={`font-semibold ${
                              metrics.profitBrl >= 0 ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {formatBRL(metrics.profitBrl, { signed: true })}
                          </span>
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              metrics.profitBrl >= 0
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {formatPercent(metrics.profitPct, { signed: true })}
                          </span>
                        </div>
                      </td>

                      {/* Tracking */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <TrackingActions trackingCode={sale.tracking_code} compact />
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setUpdateError('');
                              setStatusMessage('');
                              setEditingSale(sale);
                            }}
                            aria-label={t('sales.editAria', { date: sale.sale_date })}
                            title={t('sales.editTitle')}
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError('');
                              setStatusMessage('');
                              setDeletingSale(sale);
                            }}
                            aria-label={t('sales.deleteAria', { date: sale.sale_date })}
                            title={t('sales.deleteTitle')}
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <SaleModal
        open={newSaleOpen}
        products={products}
        deliveries={deliveries}
        existingSales={sales}
        saving={creatingSale}
        submitError={createError}
        onSave={handleCreateSale}
        onClose={() => !creatingSale && setNewSaleOpen(false)}
      />

      <EditSaleModal
        open={Boolean(editingSale)}
        sale={editingSale}
        deliveries={deliveries}
        saving={updatingSale}
        submitError={updateError}
        onSave={handleUpdateSale}
        onClose={() => !updatingSale && setEditingSale(null)}
      />

      <ConfirmModal
        open={Boolean(deletingSale)}
        title={t('sales.deleteModal.title')}
        description={buildDeleteDescription(deletingSale)}
        confirmLabel={t('sales.deleteModal.confirm')}
        loading={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
        onClose={() => !deleting && setDeletingSale(null)}
      />
    </div>
  );
}