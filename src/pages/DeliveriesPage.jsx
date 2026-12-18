import { Truck } from 'lucide-react';
import { DEFAULT_SETTINGS } from '../lib/calculations';
import { formatBRL } from '../lib/format';

export default function DeliveriesPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Courier Deliveries
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Group multiple sales into a single post-office courier trip and split delivery fees proportionally by item units.
          </p>
        </div>
        <span className="inline-flex w-fit items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 tabular-nums">
          Default trip fee: {formatBRL(DEFAULT_SETTINGS.default_delivery_fee_brl)}
        </span>
      </div>

      <section className="rounded-xl border border-slate-200/90 bg-white p-8 shadow-xs text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
          <Truck className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-slate-900">
          Courier trip cost splitting coming in Milestone 4
        </h2>
        <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-500">
          Link one or more sales across any customers to a single courier trip and preview the exact per-sale fee allocation before saving.
        </p>
      </section>
    </div>
  );
}
