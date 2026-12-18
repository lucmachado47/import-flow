import { Globe, Package } from 'lucide-react';

const ORIGIN_BADGES = [
  { code: 'BR', currencies: 'BRL only', style: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  { code: 'JP', currencies: 'JPY / BRL', style: 'bg-indigo-50 text-indigo-700 ring-indigo-200' },
  { code: 'CN', currencies: 'USD / CNY / BRL', style: 'bg-amber-50 text-amber-700 ring-amber-200' },
];

export default function ProductsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Products &amp; Purchase Batches
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track domestic and international inventory batches with snapshotted FX rates and landed unit costs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {ORIGIN_BADGES.map((origin) => (
            <span
              key={origin.code}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${origin.style}`}
            >
              <Globe className="h-3 w-3" aria-hidden="true" />
              {origin.code}: {origin.currencies}
            </span>
          ))}
        </div>
      </div>

      <section className="rounded-xl border border-slate-200/90 bg-white p-8 shadow-xs text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
          <Package className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-slate-900">
          Purchase batch ledger coming in Milestone 2
        </h2>
        <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-500">
          Create and manage BR, JP, and CN product batches with automatic unit base cost calculation, suggested selling price simulation, and stock tracking.
        </p>
      </section>
    </div>
  );
}
