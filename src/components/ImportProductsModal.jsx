import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { downloadProductsTemplate, parseProductsExcelFile } from '../lib/excel';
import {
  formatBRL,
  formatCurrency,
  formatDate,
  formatFX,
  formatInteger,
} from '../lib/format';

const ORIGIN_BADGE_STYLES = {
  BR: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  JP: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  CN: 'bg-amber-50 text-amber-700 ring-amber-200',
};

const ROW_FILTERS = ['ALL', 'VALID', 'INVALID'];

export default function ImportProductsModal({
  open,
  settings,
  importing = false,
  importError = '',
  onConfirmImport,
  onClose,
}) {
  const fileInputRef = useRef(null);

  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState('');
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [templateError, setTemplateError] = useState('');
  const [result, setResult] = useState(null);
  const [rowFilter, setRowFilter] = useState('ALL');
  const [isDragging, setIsDragging] = useState(false);

  const busy = parsing || importing;

  useEffect(() => {
    if (!open) {
      setParsing(false);
      setParseError('');
      setTemplateError('');
      setResult(null);
      setRowFilter('ALL');
      setIsDragging(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return undefined;
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape' && !busy) {
        onClose?.();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, busy, onClose]);

  const filteredRows = useMemo(() => {
    if (!result?.rows) return [];
    if (rowFilter === 'VALID') return result.validRows;
    if (rowFilter === 'INVALID') return result.invalidRows;
    return result.rows;
  }, [result, rowFilter]);

  if (!open) return null;

  async function processFile(file) {
    if (!file) return;

    const lowerName = String(file.name || '').toLowerCase();
    if (!lowerName.endsWith('.xlsx') && !lowerName.endsWith('.xls')) {
      setParseError('Unsupported file type. Please upload an Excel (.xlsx or .xls) workbook.');
      setResult(null);
      return;
    }

    setParsing(true);
    setParseError('');
    setRowFilter('ALL');

    try {
      const parsed = await parseProductsExcelFile(file, settings);
      setResult(parsed);
      if (parsed.summary.total === 0) {
        setParseError(
          `Worksheet "${parsed.sheetName}" has no data rows. Download the template and add at least one product row.`,
        );
      }
    } catch (err) {
      setResult(null);
      setParseError(err?.message || 'Unable to parse the selected Excel workbook.');
    } finally {
      setParsing(false);
    }
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (file) {
      processFile(file);
    }
  }

  function handleDrop(event) {
    event.preventDefault();
    setIsDragging(false);
    if (busy) return;
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      processFile(file);
    }
  }

  async function handleDownloadTemplate() {
    setDownloadingTemplate(true);
    setTemplateError('');
    try {
      await downloadProductsTemplate();
    } catch (err) {
      setTemplateError(err?.message || 'Unable to generate Excel template.');
    } finally {
      setDownloadingTemplate(false);
    }
  }

  function handleClearFile() {
    if (busy) return;
    setResult(null);
    setParseError('');
    setRowFilter('ALL');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleConfirmClick() {
    if (!result || result.validRows.length === 0 || busy) return;
    const payloads = result.validRows.map((row) => row.payload);
    onConfirmImport?.(payloads, {
      fileName: result.fileName,
      validCount: result.summary.valid,
      invalidCount: result.summary.invalid,
    });
  }

  const combinedError = importError || parseError || templateError;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-products-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
        onClick={() => !busy && onClose?.()}
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-slate-200">
        {/* Sticky Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
              <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="import-products-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                Import Products from Excel (.xlsx)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Upload a workbook, review row-level validation and unit base costs, then confirm to insert valid batches.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close import modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Upload & Template Bar */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!busy) setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-xl border-2 border-dashed p-5 transition ${
              isDragging
                ? 'border-indigo-500 bg-indigo-50/50'
                : 'border-slate-200 bg-slate-50/70'
            }`}
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-slate-700 shadow-xs ring-1 ring-slate-200">
                  {parsing ? (
                    <Loader2 className="h-5 w-5 animate-spin text-indigo-600" aria-hidden="true" />
                  ) : (
                    <Upload className="h-5 w-5" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">
                    {result ? result.fileName : 'Select or drop an Excel workbook (.xlsx / .xls)'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {result
                      ? `Worksheet "${result.sheetName}" parsed. Only valid rows will be inserted after confirmation.`
                      : 'Blank available stock defaults to purchased quantity; blank FX rates & JP/CN commissions fall back to Settings.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  disabled={downloadingTemplate || busy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
                >
                  {downloadingTemplate ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Download className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  )}
                  Download Template
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                  onChange={handleFileChange}
                  disabled={busy}
                  className="sr-only"
                  id="import-products-file-input"
                />
                <label
                  htmlFor="import-products-file-input"
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 ${
                    busy ? 'pointer-events-none opacity-60' : ''
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  {result ? 'Choose Another File' : 'Select Excel File'}
                </label>

                {result && (
                  <button
                    type="button"
                    onClick={handleClearFile}
                    disabled={busy}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          {combinedError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs leading-relaxed text-rose-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" aria-hidden="true" />
              <span>{combinedError}</span>
            </div>
          )}

          {/* Validation Summary & Preview Table */}
          {result && result.summary.total > 0 && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Total Rows
                  </p>
                  <p className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                    {formatInteger(result.summary.total)}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-4 py-3">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-700">
                    Valid Rows
                  </p>
                  <p className="mt-1 text-xl font-semibold text-emerald-800 tabular-nums">
                    {formatInteger(result.summary.valid)}
                  </p>
                </div>

                <div className="rounded-xl border border-rose-200 bg-rose-50/50 px-4 py-3">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-rose-700">
                    Invalid Rows
                  </p>
                  <p className="mt-1 text-xl font-semibold text-rose-800 tabular-nums">
                    {formatInteger(result.summary.invalid)}
                  </p>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50/50 px-4 py-3">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-amber-700">
                    With Warnings
                  </p>
                  <p className="mt-1 text-xl font-semibold text-amber-800 tabular-nums">
                    {formatInteger(result.summary.withWarnings)}
                  </p>
                </div>
              </div>

              {result.summary.invalid > 0 && result.summary.valid > 0 && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
                  <AlertTriangle
                    className="h-4 w-4 shrink-0 text-amber-600 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    <strong>{result.summary.invalid}</strong> row
                    {result.summary.invalid === 1 ? ' has' : 's have'} validation errors and will be
                    skipped. Confirming will import the{' '}
                    <strong>{result.summary.valid}</strong> valid row
                    {result.summary.valid === 1 ? '' : 's'} into Products.
                  </span>
                </div>
              )}

              {/* Row Filter Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Validation Preview
                </h3>
                <div className="flex items-center gap-1.5" role="group" aria-label="Filter preview rows">
                  {ROW_FILTERS.map((filter) => {
                    const active = rowFilter === filter;
                    const count =
                      filter === 'ALL'
                        ? result.summary.total
                        : filter === 'VALID'
                          ? result.summary.valid
                          : result.summary.invalid;

                    return (
                      <button
                        key={filter}
                        type="button"
                        onClick={() => setRowFilter(filter)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
                        }`}
                      >
                        <span>
                          {filter === 'ALL' ? 'All' : filter === 'VALID' ? 'Valid' : 'Invalid'}
                        </span>
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                            active ? 'bg-white/20 text-white' : 'bg-white text-slate-500'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Preview Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th scope="col" className="px-3 py-2.5">Row</th>
                      <th scope="col" className="px-3 py-2.5">Status</th>
                      <th scope="col" className="px-3 py-2.5">Product</th>
                      <th scope="col" className="px-3 py-2.5">Origin / FX</th>
                      <th scope="col" className="px-3 py-2.5 text-right">Stock</th>
                      <th scope="col" className="px-3 py-2.5 text-right">Batch Value</th>
                      <th scope="col" className="px-3 py-2.5 text-right">Unit Base Cost</th>
                      <th scope="col" className="px-3 py-2.5">Date</th>
                      <th scope="col" className="px-3 py-2.5">Validation Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredRows.map((row) => {
                      const p = row.preview;
                      const originStyle =
                        ORIGIN_BADGE_STYLES[p.origin] ||
                        'bg-slate-100 text-slate-600 ring-slate-200';

                      return (
                        <tr
                          key={row.rowNumber}
                          className={row.isValid ? 'hover:bg-slate-50/70' : 'bg-rose-50/40'}
                        >
                          <td className="px-3 py-2.5 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                            #{row.rowNumber}
                          </td>

                          <td className="px-3 py-2.5 whitespace-nowrap">
                            {!row.isValid ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                                <AlertCircle className="h-3 w-3" aria-hidden="true" />
                                Invalid
                              </span>
                            ) : row.warnings.length > 0 ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                Warning
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                Valid
                              </span>
                            )}
                          </td>

                          <td className="px-3 py-2.5 min-w-[150px]">
                            <p className="font-medium text-slate-900">{p.name || '—'}</p>
                            {p.category && (
                              <p className="text-[11px] text-slate-500">{p.category}</p>
                            )}
                          </td>

                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${originStyle}`}
                              >
                                {p.origin || '?'}
                              </span>
                              <span className="font-medium text-slate-700">
                                {p.purchase_currency || '—'}
                              </span>
                            </div>
                            {p.purchase_currency && p.purchase_currency !== 'BRL' && row.isValid && (
                              <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                                1 {p.purchase_currency} = R$ {formatFX(p.exchange_rate_used)}
                              </p>
                            )}
                          </td>

                          <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums text-slate-700">
                            {p.quantity_available ?? '—'} / {p.quantity_purchased ?? '—'}
                          </td>

                          <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums">
                            {typeof p.total_product_value === 'number' ? (
                              <div>
                                <p className="font-medium text-slate-800">
                                  {formatCurrency(
                                    p.total_product_value,
                                    p.purchase_currency || 'BRL',
                                  )}
                                </p>
                                {p.origin !== 'BR' &&
                                  p.intl_shipping_brl + p.import_tax_brl + p.commission_brl > 0 && (
                                    <p className="text-[11px] text-slate-400">
                                      +{formatBRL(
                                        p.intl_shipping_brl + p.import_tax_brl + p.commission_brl,
                                      )}{' '}
                                      extras
                                    </p>
                                  )}
                              </div>
                            ) : (
                              <span className="text-slate-400">{String(p.total_product_value || '—')}</span>
                            )}
                          </td>

                          <td className="px-3 py-2.5 text-right whitespace-nowrap font-semibold text-slate-900 tabular-nums">
                            {p.unit_base_cost_brl !== null ? formatBRL(p.unit_base_cost_brl) : '—'}
                          </td>

                          <td className="px-3 py-2.5 whitespace-nowrap text-slate-600 tabular-nums">
                            {/^\d{4}-\d{2}-\d{2}$/.test(p.purchased_at)
                              ? formatDate(p.purchased_at)
                              : p.purchased_at || '—'}
                          </td>

                          <td className="px-3 py-2.5 min-w-[200px]">
                            {row.errors.length === 0 && row.warnings.length === 0 ? (
                              <span className="text-emerald-700">Ready to import</span>
                            ) : (
                              <ul className="space-y-1">
                                {row.errors.map((errMsg, idx) => (
                                  <li key={`err-${idx}`} className="text-rose-700">
                                    • {errMsg}
                                  </li>
                                ))}
                                {row.warnings.map((warnMsg, idx) => (
                                  <li key={`warn-${idx}`} className="text-amber-700">
                                    • {warnMsg}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="flex flex-col gap-2 border-t border-slate-200 bg-slate-50/80 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-500">
            {result
              ? result.summary.valid > 0
                ? `Ready to insert ${result.summary.valid} valid product batch${result.summary.valid === 1 ? '' : 'es'} into the database.`
                : 'Fix the validation errors above and upload the workbook again to import.'
              : 'Expected headers: name, category, origin, purchase_currency, quantity_purchased, total_product_value, ...'}
          </p>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmClick}
              disabled={busy || !result || result.summary.valid === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {importing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {importing
                ? 'Importing…'
                : result && result.summary.valid > 0
                  ? `Confirm Import (${result.summary.valid})`
                  : 'Confirm Import'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}