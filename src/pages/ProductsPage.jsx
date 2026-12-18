import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Boxes,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Layers,
  Loader2,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import ImportProductsModal from '../components/ImportProductsModal';
import ProductModal from '../components/ProductModal';
import { useSettings } from '../context/SettingsContext';
import {
  calculateBatchCosts,
  calculateSuggestedPriceSimulation,
  calculateUnitBaseCost,
} from '../lib/calculations';
import { downloadProductsTemplate } from '../lib/excel';
import {
  formatBRL,
  formatCurrency,
  formatDate,
  formatFX,
  formatInteger,
  formatPercent,
} from '../lib/format';
import { isForeignKeyDeleteError } from '../lib/productHelpers';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const ORIGIN_FILTERS = ['ALL', 'BR', 'JP', 'CN'];

const ORIGIN_BADGE_STYLES = {
  BR: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  JP: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  CN: 'bg-amber-50 text-amber-700 ring-amber-200',
};

function getStockBadge(available, purchased, t) {
  const avail = Number(available) || 0;
  const total = Number(purchased) || 0;

  if (avail <= 0) {
    return {
      label: t('products.stockStatus.soldOut'),
      className: 'bg-slate-100 text-slate-600 ring-slate-200',
    };
  }

  if (avail <= 2 || (total > 0 && avail / total <= 0.2)) {
    return {
      label: t('products.stockStatus.lowStock'),
      className: 'bg-amber-50 text-amber-700 ring-amber-200',
    };
  }

  return {
    label: t('products.stockStatus.inStock'),
    className: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  };
}

function getEffectiveUnitCost(product) {
  if (
    product?.unit_base_cost_brl !== null &&
    product?.unit_base_cost_brl !== undefined &&
    Number.isFinite(Number(product.unit_base_cost_brl))
  ) {
    return Number(product.unit_base_cost_brl);
  }
  return calculateUnitBaseCost(product);
}

export default function ProductsPage() {
  const { t } = useTranslation();
  const { settings } = useSettings();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [originFilter, setOriginFilter] = useState('ALL');
  const [statusMessage, setStatusMessage] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const [deletingProduct, setDeletingProduct] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importingExcel, setImportingExcel] = useState(false);
  const [importError, setImportError] = useState('');
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);

  const fetchProducts = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setProducts([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError('');

    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('purchased_at', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      setProducts(data || []);
    } catch (err) {
      setLoadError(err?.message || t('products.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const summary = useMemo(() => {
    let totalUnitsInStock = 0;
    let totalUnitsPurchased = 0;
    let inventoryValueBrl = 0;
    let inStockBatches = 0;

    for (const product of products) {
      const avail = Number(product.quantity_available) || 0;
      const purchased = Number(product.quantity_purchased) || 0;
      const unitCost = getEffectiveUnitCost(product);

      totalUnitsInStock += avail;
      totalUnitsPurchased += purchased;
      inventoryValueBrl += avail * unitCost;
      if (avail > 0) inStockBatches += 1;
    }

    return {
      totalBatches: products.length,
      inStockBatches,
      totalUnitsInStock,
      totalUnitsPurchased,
      inventoryValueBrl,
    };
  }, [products]);

  const originCounts = useMemo(() => {
    const counts = { ALL: products.length, BR: 0, JP: 0, CN: 0 };
    for (const product of products) {
      if (counts[product.origin] !== undefined) {
        counts[product.origin] += 1;
      }
    }
    return counts;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return products.filter((product) => {
      if (originFilter !== 'ALL' && product.origin !== originFilter) {
        return false;
      }

      if (!query) return true;

      const name = String(product.name || '').toLowerCase();
      const category = String(product.category || '').toLowerCase();
      return name.includes(query) || category.includes(query);
    });
  }, [products, originFilter, searchQuery]);

  function openAddModal() {
    setEditingProduct(null);
    setSaveError('');
    setStatusMessage('');
    setModalOpen(true);
  }

  function openEditModal(product) {
    setEditingProduct(product);
    setSaveError('');
    setStatusMessage('');
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    setEditingProduct(null);
    setSaveError('');
  }

  async function handleSaveProduct(payload) {
    if (!supabase) return;

    setSaving(true);
    setSaveError('');

    try {
      if (editingProduct) {
        const { error } = await supabase
          .from('products')
          .update(payload)
          .eq('id', editingProduct.id)
          .select()
          .single();

        if (error) throw error;

        setStatusMessage(t('products.updatedSuccess', { name: payload.name }));
      } else {
        const { error } = await supabase
          .from('products')
          .insert(payload)
          .select()
          .single();

        if (error) throw error;

        setStatusMessage(t('products.createdSuccess', { name: payload.name }));
      }

      setModalOpen(false);
      setEditingProduct(null);
      await fetchProducts();
    } catch (err) {
      setSaveError(err?.message || t('products.saveError'));
    } finally {
      setSaving(false);
    }
  }

  function openDeleteModal(product) {
    setDeletingProduct(product);
    setDeleteError('');
    setStatusMessage('');
  }

  function closeDeleteModal() {
    if (deleting) return;
    setDeletingProduct(null);
    setDeleteError('');
  }

  function openImportModal() {
    setImportError('');
    setStatusMessage('');
    setImportModalOpen(true);
  }

  function closeImportModal() {
    if (importingExcel) return;
    setImportModalOpen(false);
    setImportError('');
  }

  async function handleDownloadTemplate() {
    if (downloadingTemplate) return;
    setDownloadingTemplate(true);
    setLoadError('');
    try {
      const { filename } = await downloadProductsTemplate();
      setStatusMessage(t('products.templateDownloaded', { filename }));
    } catch (err) {
      setLoadError(err?.message || t('products.templateError'));
    } finally {
      setDownloadingTemplate(false);
    }
  }

  async function handleConfirmImport(payloads, meta = {}) {
    if (!supabase || !Array.isArray(payloads) || payloads.length === 0) return;

    setImportingExcel(true);
    setImportError('');

    try {
      const { error } = await supabase.from('products').insert(payloads).select();
      if (error) throw error;

      const count = payloads.length;
      const source = meta.fileName
        ? t('products.importSourceSuffix', { fileName: meta.fileName })
        : '';
      const skipped =
        meta.invalidCount > 0
          ? t('products.importSkippedSuffix', { count: meta.invalidCount })
          : '';

      setImportModalOpen(false);
      setStatusMessage(t('products.importSuccess', { count, source, skipped }));
      await fetchProducts();
    } catch (err) {
      setImportError(err?.message || t('products.importError'));
    } finally {
      setImportingExcel(false);
    }
  }

  async function handleConfirmDelete() {
    if (!supabase || !deletingProduct) return;

    setDeleting(true);
    setDeleteError('');

    try {
      const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', deletingProduct.id);

      if (error) throw error;

      const deletedName = deletingProduct.name;
      setDeletingProduct(null);
      setStatusMessage(t('products.deletedSuccess', { name: deletedName }));
      await fetchProducts();
    } catch (err) {
      if (isForeignKeyDeleteError(err)) {
        setDeleteError(t('products.deleteFkError'));
      } else {
        setDeleteError(err?.message || t('products.deleteError'));
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {t('products.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t('products.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setStatusMessage('');
              fetchProducts();
            }}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            {t('common.refresh')}
          </button>

          <button
            type="button"
            onClick={handleDownloadTemplate}
            disabled={downloadingTemplate}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60"
          >
            {downloadingTemplate ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-500" aria-hidden="true" />
            ) : (
              <Download className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            )}
            {t('products.downloadTemplate')}
          </button>

          <button
            type="button"
            onClick={openImportModal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs font-semibold text-indigo-800 shadow-xs transition hover:bg-indigo-100/80"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-indigo-700" aria-hidden="true" />
            {t('products.importExcel')}
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t('products.addBatch')}
          </button>
        </div>
      </div>

      {/* Summary Metric Cards */}
      <section aria-label={t('products.summaryAria')} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {t('products.summary.totalBatches')}
            </p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Layers className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {formatInteger(summary.totalBatches)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {t('products.summary.activeWithStock', { count: formatInteger(summary.inStockBatches) })}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {t('products.summary.unitsInStock')}
            </p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
              <Boxes className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {formatInteger(summary.totalUnitsInStock)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {t('products.summary.ofPurchasedUnits', {
              count: formatInteger(summary.totalUnitsPurchased),
            })}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {t('products.summary.inventoryValue')}
            </p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <Wallet className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {formatBRL(summary.inventoryValueBrl)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{t('products.summary.inventoryValueSubtitle')}</p>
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

      {/* Search & Origin Filter Toolbar */}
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
              placeholder={t('products.searchPlaceholder')}
              className="block w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label={t('products.filterByOriginAria')}
          >
            {ORIGIN_FILTERS.map((code) => {
              const active = originFilter === code;
              const label = code === 'ALL' ? t('common.all') : code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setOriginFilter(code)}
                  className={[
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                    active
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900',
                  ].join(' ')}
                >
                  <span>{label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
                    }`}
                  >
                    {originCounts[code]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Table / States */}
        {loading ? (
          <div className="flex items-center justify-center gap-2.5 py-16 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-slate-600" aria-hidden="true" />
            <span>{t('products.loading')}</span>
          </div>
        ) : products.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              <Package className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              {t('products.emptyTitle')}
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
              {t('products.emptyDescription')}
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t('products.addFirstBatch')}
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-semibold text-slate-800">{t('products.noMatchesTitle')}</p>
            <p className="mt-1 text-xs text-slate-500">{t('products.noMatchesDescription')}</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setOriginFilter('ALL');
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
                  <th scope="col" className="px-5 py-3.5">{t('products.columns.product')}</th>
                  <th scope="col" className="px-4 py-3.5">{t('products.columns.origin')}</th>
                  <th scope="col" className="px-4 py-3.5">{t('products.columns.purchased')}</th>
                  <th scope="col" className="px-4 py-3.5 text-right">{t('products.columns.batchCost')}</th>
                  <th scope="col" className="px-4 py-3.5 text-right">{t('products.columns.extraCosts')}</th>
                  <th scope="col" className="px-4 py-3.5 text-right">{t('products.columns.unitBaseCost')}</th>
                  <th scope="col" className="px-4 py-3.5 text-right">{t('products.columns.suggestedPrice')}</th>
                  <th scope="col" className="px-4 py-3.5 text-right">{t('products.columns.stock')}</th>
                  <th scope="col" className="px-5 py-3.5 text-right">{t('products.columns.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredProducts.map((product) => {
                  const unitCost = getEffectiveUnitCost(product);
                  const costs = calculateBatchCosts(product);
                  const sim = calculateSuggestedPriceSimulation(
                    unitCost,
                    product.suggested_price_brl,
                  );
                  const stockBadge = getStockBadge(
                    product.quantity_available,
                    product.quantity_purchased,
                    t,
                  );
                  const isDomestic = product.origin === 'BR';

                  return (
                    <tr key={product.id} className="hover:bg-slate-50/70 transition-colors">
                      {/* Product */}
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">{product.name}</p>
                        {product.category && (
                          <p className="mt-0.5 text-xs text-slate-500">{product.category}</p>
                        )}
                      </td>

                      {/* Origin */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                            ORIGIN_BADGE_STYLES[product.origin] ||
                            'bg-slate-100 text-slate-700 ring-slate-200'
                          }`}
                        >
                          {product.origin}
                        </span>
                      </td>

                      {/* Purchase Date */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600 tabular-nums">
                        {formatDate(product.purchased_at)}
                      </td>

                      {/* Original Batch Value & FX */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-right tabular-nums">
                        <p className="font-medium text-slate-900">
                          {formatCurrency(product.total_product_value, product.purchase_currency)}
                        </p>
                        {product.purchase_currency !== 'BRL' ? (
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            @ R$ {formatFX(product.exchange_rate_used, {
                              minimumFractionDigits: product.purchase_currency === 'JPY' ? 6 : 4,
                              maximumFractionDigits: 6,
                            })}
                          </p>
                        ) : (
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {t('products.brlDirect')}
                          </p>
                        )}
                      </td>

                      {/* Extra Costs */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-right tabular-nums">
                        {isDomestic ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <div>
                            <p className="font-medium text-slate-800">
                              {formatBRL(costs.extraCostsBrl)}
                            </p>
                            <p
                              className="mt-0.5 text-[11px] text-slate-500"
                              title={t('products.extraBreakdownTitle', {
                                ship: formatBRL(product.intl_shipping_brl),
                                tax: formatBRL(product.import_tax_brl),
                                comm: formatBRL(product.commission_brl),
                              })}
                            >
                              {t('products.extraBreakdown', {
                                ship: formatBRL(product.intl_shipping_brl),
                                tax: formatBRL(product.import_tax_brl),
                                comm: formatBRL(product.commission_brl),
                              })}
                            </p>
                          </div>
                        )}
                      </td>

                      {/* Unit Base Cost */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-right tabular-nums">
                        <span className="font-semibold text-slate-900">
                          {formatBRL(unitCost)}
                        </span>
                      </td>

                      {/* Suggested Price & Est. Profit */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-right tabular-nums">
                        {sim.hasSuggestedPrice ? (
                          <div>
                            <p className="font-medium text-slate-900">
                              {formatBRL(sim.suggestedPriceBrl)}
                            </p>
                            <span
                              className={`mt-0.5 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                sim.estimatedProfitBrl >= 0
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {formatPercent(sim.estimatedProfitPct, { signed: true })}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Stock */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-right tabular-nums">
                        <div className="flex flex-col items-end gap-1">
                          <span className="text-xs font-semibold text-slate-900">
                            {formatInteger(product.quantity_available)} /{' '}
                            {formatInteger(product.quantity_purchased)}
                          </span>
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${stockBadge.className}`}
                          >
                            {stockBadge.label}
                          </span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            aria-label={t('products.editAria', { name: product.name })}
                            title={t('products.editTitle')}
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openDeleteModal(product)}
                            aria-label={t('products.deleteAria', { name: product.name })}
                            title={t('products.deleteTitle')}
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

      <ProductModal
        open={modalOpen}
        product={editingProduct}
        settings={settings}
        saving={saving}
        submitError={saveError}
        onSave={handleSaveProduct}
        onClose={closeModal}
      />

      <ImportProductsModal
        open={importModalOpen}
        settings={settings}
        importing={importingExcel}
        importError={importError}
        onConfirmImport={handleConfirmImport}
        onClose={closeImportModal}
      />

      <ConfirmModal
        open={Boolean(deletingProduct)}
        title={t('products.deleteModal.title')}
        description={
          deletingProduct
            ? t('products.deleteModal.description', {
                name: deletingProduct.name,
                origin: deletingProduct.origin,
              })
            : ''
        }
        confirmLabel={t('products.deleteModal.confirm')}
        loading={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
        onClose={closeDeleteModal}
      />
    </div>
  );
}