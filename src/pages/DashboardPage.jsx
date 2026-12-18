import { ArrowUpRight, Boxes, CircleDollarSign, Percent, TrendingUp, Wallet } from 'lucide-react';
import { formatBRL, formatPercent } from '../lib/format';

const KPI_CARDS = [
  {
    label: 'Total Invested',
    value: formatBRL(0),
    helper: 'Purchased batch capital',
    icon: Wallet,
    accent: 'text-slate-700 bg-slate-100',
  },
  {
    label: 'Total Revenue',
    value: formatBRL(0),
    helper: 'Gross sales received',
    icon: CircleDollarSign,
    accent: 'text-indigo-700 bg-indigo-50',
  },
  {
    label: 'Net Profit',
    value: formatBRL(0),
    helper: 'After item cost & courier split',
    icon: TrendingUp,
    accent: 'text-emerald-700 bg-emerald-50',
  },
  {
    label: 'Average Profit',
    value: formatPercent(0),
    helper: 'Mean margin across sales',
    icon: Percent,
    accent: 'text-emerald-700 bg-emerald-50',
  },
  {
    label: 'Inventory Value',
    value: formatBRL(0),
    helper: 'Remaining stock at base cost',
    icon: Boxes,
    accent: 'text-amber-700 bg-amber-50',
  },
];

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            Overview of import investments, revenue, courier-adjusted profit, and active stock.
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600">
          <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          Accounting in BRL (R$)
        </span>
      </div>

      <section aria-label="Key performance indicators" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {KPI_CARDS.map(({ label, value, helper, icon: Icon, accent }) => (
          <div
            key={label}
            className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</p>
              <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${accent}`}>
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {value}
            </p>
            <p className="mt-1 text-xs text-slate-500">{helper}</p>
          </div>
        ))}
      </section>

      <section className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Recent Sales</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live profit metrics, courier badges, and Correios tracking actions will appear here.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
            Milestone 4
          </span>
        </div>

        <div className="py-10 text-center">
          <p className="text-sm font-medium text-slate-700">No sales recorded yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Once purchase batches, sales, and courier deliveries are connected, live ledger KPIs will populate automatically.
          </p>
        </div>
      </section>
    </div>
  );
}
