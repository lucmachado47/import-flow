import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Coins,
  Info,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  SlidersHorizontal,
} from 'lucide-react';
import { useSettings, validateSettingsValues } from '../context/SettingsContext';
import { formatBRL, formatDate, formatFX } from '../lib/format';

function buildFormFromSettings(settings) {
  return {
    jpy_to_brl: String(settings.jpy_to_brl ?? ''),
    cny_to_brl: String(settings.cny_to_brl ?? ''),
    usd_to_brl: String(settings.usd_to_brl ?? ''),
    default_commission_brl: String(settings.default_commission_brl ?? ''),
    default_delivery_fee_brl: String(settings.default_delivery_fee_brl ?? ''),
  };
}

export default function SettingsPage() {
  const { settings, loading, saving, error, refreshSettings, updateSettings } = useSettings();

  const [form, setForm] = useState(() => buildFormFromSettings(settings));
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    setForm(buildFormFromSettings(settings));
  }, [settings]);

  const isDirty =
    Number(form.jpy_to_brl) !== Number(settings.jpy_to_brl) ||
    Number(form.cny_to_brl) !== Number(settings.cny_to_brl) ||
    Number(form.usd_to_brl) !== Number(settings.usd_to_brl) ||
    Number(form.default_commission_brl) !== Number(settings.default_commission_brl) ||
    Number(form.default_delivery_fee_brl) !== Number(settings.default_delivery_fee_brl);

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setSubmitError('');
    setSaveSuccess(false);
  }

  function handleReset() {
    setForm(buildFormFromSettings(settings));
    setFieldErrors({});
    setSubmitError('');
    setSaveSuccess(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError('');
    setSaveSuccess(false);

    const { errors, isValid } = validateSettingsValues(form);
    if (!isValid) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    const { error: saveErr } = await updateSettings(form);
    if (saveErr) {
      setSubmitError(saveErr.message || 'Unable to save settings. Please try again.');
      return;
    }

    setSaveSuccess(true);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Settings</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage locked exchange rates and default operational fees for future purchase batches and courier trips.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSaveSuccess(false);
            setSubmitError('');
            refreshSettings();
          }}
          disabled={loading || saving}
          className="inline-flex w-fit items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Refresh
        </button>
      </div>

      {/* Historical Snapshot Callout */}
      <div className="flex items-start gap-3 rounded-xl border border-indigo-200/80 bg-indigo-50/70 px-4 py-3.5 text-sm text-indigo-950">
        <Info className="h-5 w-5 shrink-0 text-indigo-600 mt-0.5" aria-hidden="true" />
        <div>
          <p className="font-semibold text-indigo-950">Locked exchange rates protect past records</p>
          <p className="mt-0.5 text-xs leading-relaxed text-indigo-800">
            Rates stay fixed until you update them here. Changes only apply to{' '}
            <span className="font-semibold">future purchase batches</span> and never recalculate or alter previously recorded batches or historical profit margins.
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}

      {saveSuccess && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" aria-hidden="true" />
          <span>Settings saved. Updated exchange rates and default fees will apply to future records.</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-500 shadow-xs">
          <Loader2 className="h-5 w-5 animate-spin text-slate-600" aria-hidden="true" />
          <span>Loading workspace settings…</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          {/* Locked Exchange Rates */}
          <section className="rounded-xl border border-slate-200/90 bg-white shadow-xs overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                  <Coins className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Locked Exchange Rates</h2>
                  <p className="text-xs text-slate-500">
                    Fixed conversion rates to Brazilian Real (BRL) snapshotted at batch creation.
                  </p>
                </div>
              </div>
              {settings.updated_at && (
                <span className="hidden sm:inline-flex text-xs text-slate-400">
                  Last saved {formatDate(settings.updated_at)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-5 p-6 md:grid-cols-3">
              {/* JPY -> BRL */}
              <div>
                <label
                  htmlFor="jpy_to_brl"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  JPY → BRL
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                    R$
                  </span>
                  <input
                    id="jpy_to_brl"
                    type="number"
                    step="0.000001"
                    min="0.000001"
                    inputMode="decimal"
                    value={form.jpy_to_brl}
                    onChange={(e) => handleChange('jpy_to_brl', e.target.value)}
                    disabled={saving}
                    className={`block w-full rounded-lg border bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 tabular-nums shadow-xs transition focus:outline-none focus:ring-2 ${
                      fieldErrors.jpy_to_brl
                        ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15'
                        : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
                    }`}
                  />
                </div>
                {fieldErrors.jpy_to_brl ? (
                  <p className="mt-1.5 text-xs text-rose-600">{fieldErrors.jpy_to_brl}</p>
                ) : (
                  <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                    1 JPY = R$ {formatFX(form.jpy_to_brl, { minimumFractionDigits: 6, maximumFractionDigits: 6 })}
                  </p>
                )}
              </div>

              {/* CNY -> BRL */}
              <div>
                <label
                  htmlFor="cny_to_brl"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  CNY → BRL
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                    R$
                  </span>
                  <input
                    id="cny_to_brl"
                    type="number"
                    step="0.000001"
                    min="0.000001"
                    inputMode="decimal"
                    value={form.cny_to_brl}
                    onChange={(e) => handleChange('cny_to_brl', e.target.value)}
                    disabled={saving}
                    className={`block w-full rounded-lg border bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 tabular-nums shadow-xs transition focus:outline-none focus:ring-2 ${
                      fieldErrors.cny_to_brl
                        ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15'
                        : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
                    }`}
                  />
                </div>
                {fieldErrors.cny_to_brl ? (
                  <p className="mt-1.5 text-xs text-rose-600">{fieldErrors.cny_to_brl}</p>
                ) : (
                  <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                    1 CNY = R$ {formatFX(form.cny_to_brl, { minimumFractionDigits: 4, maximumFractionDigits: 6 })}
                  </p>
                )}
              </div>

              {/* USD -> BRL */}
              <div>
                <label
                  htmlFor="usd_to_brl"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  USD → BRL
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                    R$
                  </span>
                  <input
                    id="usd_to_brl"
                    type="number"
                    step="0.000001"
                    min="0.000001"
                    inputMode="decimal"
                    value={form.usd_to_brl}
                    onChange={(e) => handleChange('usd_to_brl', e.target.value)}
                    disabled={saving}
                    className={`block w-full rounded-lg border bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 tabular-nums shadow-xs transition focus:outline-none focus:ring-2 ${
                      fieldErrors.usd_to_brl
                        ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15'
                        : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
                    }`}
                  />
                </div>
                {fieldErrors.usd_to_brl ? (
                  <p className="mt-1.5 text-xs text-rose-600">{fieldErrors.usd_to_brl}</p>
                ) : (
                  <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                    1 USD = R$ {formatFX(form.usd_to_brl, { minimumFractionDigits: 4, maximumFractionDigits: 6 })}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Default Operational Fees */}
          <section className="rounded-xl border border-slate-200/90 bg-white shadow-xs overflow-hidden">
            <div className="flex items-center gap-2.5 border-b border-slate-100 px-6 py-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Default Operational Fees (BRL)
                </h2>
                <p className="text-xs text-slate-500">
                  Pre-filled defaults when logging international purchase batches or courier trips.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 p-6 md:grid-cols-2">
              {/* Default Exporter Commission */}
              <div>
                <label
                  htmlFor="default_commission_brl"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Default Exporter Commission (BRL)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                    R$
                  </span>
                  <input
                    id="default_commission_brl"
                    type="number"
                    step="0.01"
                    min="0"
                    inputMode="decimal"
                    value={form.default_commission_brl}
                    onChange={(e) => handleChange('default_commission_brl', e.target.value)}
                    disabled={saving}
                    className={`block w-full rounded-lg border bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 tabular-nums shadow-xs transition focus:outline-none focus:ring-2 ${
                      fieldErrors.default_commission_brl
                        ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15'
                        : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
                    }`}
                  />
                </div>
                {fieldErrors.default_commission_brl ? (
                  <p className="mt-1.5 text-xs text-rose-600">{fieldErrors.default_commission_brl}</p>
                ) : (
                  <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                    Pre-filled on JP and CN batches ({formatBRL(form.default_commission_brl)}). Ignored for BR origin.
                  </p>
                )}
              </div>

              {/* Default Courier Delivery Fee */}
              <div>
                <label
                  htmlFor="default_delivery_fee_brl"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Default Courier Delivery Fee (BRL)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                    R$
                  </span>
                  <input
                    id="default_delivery_fee_brl"
                    type="number"
                    step="0.01"
                    min="0"
                    inputMode="decimal"
                    value={form.default_delivery_fee_brl}
                    onChange={(e) => handleChange('default_delivery_fee_brl', e.target.value)}
                    disabled={saving}
                    className={`block w-full rounded-lg border bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 tabular-nums shadow-xs transition focus:outline-none focus:ring-2 ${
                      fieldErrors.default_delivery_fee_brl
                        ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15'
                        : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
                    }`}
                  />
                </div>
                {fieldErrors.default_delivery_fee_brl ? (
                  <p className="mt-1.5 text-xs text-rose-600">
                    {fieldErrors.default_delivery_fee_brl}
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                    Pre-filled on new post-office courier trips ({formatBRL(form.default_delivery_fee_brl)}, editable per trip).
                  </p>
                )}
              </div>
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleReset}
              disabled={!isDirty || saving}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset Changes
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Saving…
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  Save Settings
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
