import { SlidersHorizontal } from 'lucide-react';
import { DEFAULT_SETTINGS } from '../lib/calculations';
import { formatBRL, formatFX } from '../lib/format';

const DEFAULT_RATE_ROWS = [
  { label: 'JPY → BRL', value: `R$ ${formatFX(DEFAULT_SETTINGS.jpy_to_brl, { minimumFractionDigits: 6, maximumFractionDigits: 6 })}` },
  { label: 'CNY → BRL', value: `R$ ${formatFX(DEFAULT_SETTINGS.cny_to_brl, { minimumFractionDigits: 4, maximumFractionDigits: 6 })}` },
  { label: 'USD → BRL', value: `R$ ${formatFX(DEFAULT_SETTINGS.usd_to_brl, { minimumFractionDigits: 4, maximumFractionDigits: 6 })}` },
  { label: 'Default Exporter Commission', value: formatBRL(DEFAULT_SETTINGS.default_commission_brl) },
  { label: 'Default Courier Delivery Fee', value: formatBRL(DEFAULT_SETTINGS.default_delivery_fee_brl) },
];

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Configure locked exchange rates and default operational fees used when creating new batches and deliveries.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200/90 bg-white shadow-xs overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">
              Default Exchange Rates &amp; Operational Fees
            </h2>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
            Editable in Milestone 2
          </span>
        </div>

        <dl className="divide-y divide-slate-100">
          {DEFAULT_RATE_ROWS.map((row) => (
            <div key={row.label} className="flex items-center justify-between px-6 py-3.5 text-sm">
              <dt className="font-medium text-slate-600">{row.label}</dt>
              <dd className="font-semibold text-slate-900 tabular-nums">{row.value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
