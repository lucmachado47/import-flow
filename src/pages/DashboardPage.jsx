import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  CircleDollarSign,
  FileSpreadsheet,
  Loader2,
  Package,
  Percent,
  RefreshCw,
  Settings,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import TrackingActions from '../components/TrackingActions';
import { calculateDashboardKPIs } from '../lib/calculations';
import { exportLedgerWorkbook } from '../lib/excel';
import { formatBRL, formatDate, formatInteger, formatPercent } from '../lib/format';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const RECENT_SALES_LIMIT = 10;

export default function DashboardPage() {
  const { t } = useTranslation();
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState('');
  const [exportError, setExportError] = useState('');

  const fetchDashboardData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setProducts([]);
      setSales([]);
      setDeliveries([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError('');

    try {
      const [productsRes, salesRes, deliveriesRes] = await Promise.all([
        supabase
          .from('products')
          .select('*')
          .order('purchased_at', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('sales')
          .select(
            'id, sale_date, customer_name, total_received_brl, tracking_code, delivery_id, created_at, sale_items (id, product_id, quantity, unit_base_cost_brl, products (id, name, category, origin))',
          )
          .order('sale_date', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('deliveries')
          .select('id, delivery_date, fee_brl, notes, created_at')
          .order('delivery_date', { ascending: false })
          .order('created_at', { ascending: false }),
      ]);

      if (productsRes.error) throw productsRes.error;
      if (salesRes.error) throw salesRes.error;
      if (deliveriesRes.error) throw deliveriesRes.error;

      setProducts(productsRes.data || []);
      setSales(salesRes.data || []);
      setDeliveries(deliveriesRes.data || []);
    } catch (err) {
      setLoadError(err?.message || t('dashboard.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const kpis = useMemo(
    () => calculateDashboardKPIs({ products, sales, deliveries }),
    [products, sales, deliveries],
  );

  const recentSales = useMemo(
    () => kpis.enrichedSales.slice(0, RECENT_SALES_LIMIT),
    [kpis.enrichedSales],
  );

  const netProfitPositive = kpis.netProfitBrl >= 0;
  const avgProfitPositive = kpis.averageProfitPct >= 0;

  async function handleExportExcel() {
    if (loading || exporting) return;
    setExporting(true);
    setExportError('');
    setExportStatus('');

    try {
      const { filename, counts } = await exportLedgerWorkbook({
        products,
        sales,
        deliveries,
      });
      setExportStatus(
        t('dashboard.exportSuccess', {
          filename,
          products: counts.products,
          sales: counts.sales,
          deliveries: counts.deliveries,
        }),
      );
    } catch (err) {
      setExportError(err?.message || t('dashboard.exportError'));
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {t('dashboard.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t('dashboard.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchDashboardData}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            {t('common.refresh')}
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={loading || exporting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-800 shadow-xs transition hover:bg-emerald-100/80 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-700" aria-hidden="true" />
            ) : (
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            )}
            {exporting ? t('dashboard.exporting') : t('dashboard.exportExcel')}
          </button>
          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:text-slate-900"
          >
            <Package className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            {t('nav.products')}
          </Link>
          <Link
            to="/sales"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800"
          >
            <ShoppingBag className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            {t('dashboard.recordSale')}
          </Link>
        </div>
      </div>

      {(loadError || exportError) && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" aria-hidden="true" />
            <span>{loadError || exportError}</span>
          </div>
          {exportError && !loadError && (
            <button
              type="button"
              onClick={() => setExportError('')}
              aria-label={t('common.dismissError')}
              className="rounded-md p-1 text-rose-700 hover:bg-rose-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {exportStatus && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>{exportStatus}</span>
          </div>
          <button
            type="button"
            onClick={() => setExportStatus('')}
            aria-label={t('common.dismissNotification')}
            className="rounded-md p-1 text-emerald-700 hover:bg-emerald-100"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* 5 KPI Summary Cards */}
      <section
        aria-label={t('dashboard.kpiAria')}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5"
      >
        {/* 1. Total Invested */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {t('dashboard.kpis.totalInvested')}
            </p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Wallet className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {loading ? '—' : formatBRL(kpis.totalInvestedBrl)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {t('dashboard.kpis.purchaseBatches', {
              count: kpis.totalBatches,
            })}
          </p>
        </div>

        {/* 2. Total Revenue */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {t('dashboard.kpis.totalRevenue')}
            </p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
              <CircleDollarSign className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {loading ? '—' : formatBRL(kpis.totalRevenueBrl)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {t('dashboard.kpis.recordedSales', {
              count: kpis.totalSalesCount,
            })}
          </p>
        </div>

        {/* 3. Net Profit (BRL) */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {t('dashboard.kpis.netProfit')}
            </p>
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                netProfitPositive
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-rose-50 text-rose-700'
              }`}
            >
              {netProfitPositive ? (
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <TrendingDown className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
          </div>
          <p
            className={`mt-3 text-2xl font-semibold tracking-tight tabular-nums ${
              loading
                ? 'text-slate-900'
                : netProfitPositive
                  ? 'text-emerald-700'
                  : 'text-rose-700'
            }`}
          >
            {loading ? '—' : formatBRL(kpis.netProfitBrl, { signed: kpis.netProfitBrl !== 0 })}
          </p>
          <p className="mt-1 text-xs text-slate-500">{t('dashboard.kpis.netProfitSubtitle')}</p>
        </div>

        {/* 4. Average Profit (%) */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {t('dashboard.kpis.averageProfit')}
            </p>
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                avgProfitPositive
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-rose-50 text-rose-700'
              }`}
            >
              <Percent className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p
            className={`mt-3 text-2xl font-semibold tracking-tight tabular-nums ${
              loading
                ? 'text-slate-900'
                : avgProfitPositive
                  ? 'text-slate-900'
                  : 'text-rose-700'
            }`}
          >
            {loading
              ? '—'
              : formatPercent(kpis.averageProfitPct, { signed: kpis.averageProfitPct < 0 })}
          </p>
          <p className="mt-1 text-xs text-slate-500">{t('dashboard.kpis.averageProfitSubtitle')}</p>
        </div>

        {/* 5. Inventory Value */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {t('dashboard.kpis.inventoryValue')}
            </p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <Boxes className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {loading ? '—' : formatBRL(kpis.inventoryValueBrl)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {t('dashboard.kpis.unitsInStock', {
              count: kpis.totalUnitsInStock,
            })}
          </p>
        </div>
      </section>

      {/* Quick Navigation Links */}
      <section aria-label={t('dashboard.quickNavAria')} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Link
          to="/products"
          className="group flex items-center justify-between rounded-xl border border-slate-200/90 bg-white px-4 py-3 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:text-slate-900"
        >
          <span className="flex items-center gap-2">
            <Package className="h-4 w-4 text-slate-400 group-hover:text-slate-700" aria-hidden="true" />
            {t('dashboard.quickNav.productsStock')}
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:translate-x-0.5 transition" aria-hidden="true" />
        </Link>

        <Link
          to="/sales"
          className="group flex items-center justify-between rounded-xl border border-slate-200/90 bg-white px-4 py-3 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:text-slate-900"
        >
          <span className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-slate-400 group-hover:text-slate-700" aria-hidden="true" />
            {t('dashboard.quickNav.salesLedger')}
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:translate-x-0.5 transition" aria-hidden="true" />
        </Link>

        <Link
          to="/deliveries"
          className="group flex items-center justify-between rounded-xl border border-slate-200/90 bg-white px-4 py-3 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:text-slate-900"
        >
          <span className="flex items-center gap-2">
            <Truck className="h-4 w-4 text-slate-400 group-hover:text-slate-700" aria-hidden="true" />
            {t('dashboard.quickNav.courierTrips')}
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:translate-x-0.5 transition" aria-hidden="true" />
        </Link>

        <Link
          to="/settings"
          className="group flex items-center justify-between rounded-xl border border-slate-200/90 bg-white px-4 py-3 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:text-slate-900"
        >
          <span className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-slate-400 group-hover:text-slate-700" aria-hidden="true" />
            {t('dashboard.quickNav.lockedFxRates')}
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:translate-x-0.5 transition" aria-hidden="true" />
        </Link>
      </section>

      {/* Recent Sales */}
      <section className="rounded-xl border border-slate-200/90 bg-white shadow-xs overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {t('dashboard.recentSales.title')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {t('dashboard.recentSales.subtitle')}
            </p>
          </div>
          <Link
            to="/sales"
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900"
          >
            {t('dashboard.recentSales.viewAll')}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2.5 py-14 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-slate-600" aria-hidden="true" />
            <span>{t('dashboard.recentSales.loading')}</span>
          </div>
        ) : recentSales.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              <ShoppingBag className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-slate-900">
              {t('dashboard.recentSales.emptyTitle')}
            </h3>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
              {t('dashboard.recentSales.emptyDescription')}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <Link
                to="/products"
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
              >
                {t('dashboard.recentSales.goToProducts')}
              </Link>
              <Link
                to="/sales"
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-slate-800"
              >
                {t('dashboard.recentSales.recordFirstSale')}
              </Link>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50/90 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3">{t('dashboard.recentSales.columns.date')}</th>
                  <th scope="col" className="px-4 py-3">{t('dashboard.recentSales.columns.customer')}</th>
                  <th scope="col" className="px-4 py-3">{t('dashboard.recentSales.columns.items')}</th>
                  <th scope="col" className="px-4 py-3 text-right">{t('dashboard.recentSales.columns.revenue')}</th>
                  <th scope="col" className="px-4 py-3 text-right">{t('dashboard.recentSales.columns.courierShare')}</th>
                  <th scope="col" className="px-4 py-3 text-right">{t('dashboard.recentSales.columns.totalCost')}</th>
                  <th scope="col" className="px-4 py-3 text-right">{t('dashboard.recentSales.columns.profit')}</th>
                  <th scope="col" className="px-5 py-3">{t('dashboard.recentSales.columns.tracking')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {recentSales.map((sale) => {
                  const items = sale.sale_items || [];
                  const isBundle = items.length > 1;
                  const { metrics } = sale;

                  return (
                    <tr key={sale.id} className="hover:bg-slate-50/70 transition-colors align-top">
                      <td className="px-5 py-3.5 whitespace-nowrap text-xs font-medium text-slate-700 tabular-nums">
                        {formatDate(sale.sale_date)}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {sale.customer_name ? (
                          <span className="font-medium text-slate-900">{sale.customer_name}</span>
                        ) : (
                          <span className="text-xs text-slate-400">{t('common.unspecified')}</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 min-w-[190px]">
                        <div className="space-y-1">
                          {isBundle && (
                            <span className="inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700 ring-1 ring-inset ring-indigo-200">
                              {t('dashboard.recentSales.bundleItems', { count: items.length })}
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

                      <td className="px-4 py-3.5 whitespace-nowrap text-right font-semibold text-slate-900 tabular-nums">
                        {formatBRL(metrics.totalReceivedBrl)}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap text-right tabular-nums">
                        {metrics.hasCourier ? (
                          <span className="text-xs font-medium text-slate-800">
                            {formatBRL(metrics.courierShareBrl)}
                          </span>
                        ) : (
                          <div className="flex flex-col items-end gap-0.5">
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500 ring-1 ring-inset ring-slate-200">
                              {t('common.noCourier')}
                            </span>
                            <span className="text-[11px] text-slate-400">{formatBRL(0)}</span>
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap text-right text-xs font-medium text-slate-700 tabular-nums">
                        {formatBRL(metrics.totalCostBrl)}
                      </td>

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

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <TrackingActions trackingCode={sale.tracking_code} compact />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}