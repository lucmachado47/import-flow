import { ShoppingBag } from 'lucide-react';

export default function SalesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Sales</h1>
        <p className="mt-1 text-sm text-slate-500">
          Record single-item orders or multi-product bundles with automatic stock deduction and profit tracking.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200/90 bg-white p-8 shadow-xs text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
          <ShoppingBag className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-slate-900">
          Sales &amp; bundle management coming in Milestone 3
        </h2>
        <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-500">
          Log customer orders with snapshotted item costs, atomic stock updates, Correios tracking quick actions, and courier-adjusted net margins.
        </p>
      </section>
    </div>
  );
}
