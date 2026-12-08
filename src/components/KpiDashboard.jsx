import { AlertTriangle, Gauge, IndianRupee, Route } from 'lucide-react';

export default function KpiDashboard({ dispatchResult }) {
  if (!dispatchResult) return null;

  const {
    fleetUtilizationPct,
    estimatedTripsSaved,
    highRiskCount,
    weeklySavingsInr,
    dailySavingsInr,
    activeTrucksUsed,
    availableFleetCount,
    totalAssignedOrders,
    totalOrders,
  } = dispatchResult.kpis;

  const utilizationTone =
    fleetUtilizationPct >= 85
      ? 'text-amber-600 dark:text-amber-400'
      : fleetUtilizationPct >= 60
      ? 'text-emerald-600 dark:text-emerald-400'
      : 'text-amber-600 dark:text-amber-400';

  return (
    <section aria-label="Live Dispatch KPIs" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {/* 1. Fleet Capacity Utilization % */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Fleet Capacity Utilization
          </span>
          <span className="rounded-lg bg-slate-100 p-2 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <Gauge className="h-4 w-4" />
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className={`text-3xl font-bold tracking-tight ${utilizationTone}`}>
            {fleetUtilizationPct}%
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {activeTrucksUsed}/{availableFleetCount} available trucks · {totalAssignedOrders}/{totalOrders} orders
          </span>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              fleetUtilizationPct >= 85
                ? 'bg-amber-500'
                : fleetUtilizationPct >= 60
                ? 'bg-emerald-500'
                : 'bg-amber-400'
            }`}
            style={{ width: `${Math.min(100, fleetUtilizationPct)}%` }}
          />
        </div>
      </div>

      {/* 2. Estimated Trips Saved */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Estimated Trips Saved
          </span>
          <span className="rounded-lg bg-emerald-50 p-2 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
            <Route className="h-4 w-4" />
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {estimatedTripsSaved}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            consolidated multi-order runs
          </span>
        </div>
        <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
          Corridor grouping combines same-belt loads onto fewer dispatches.
        </p>
      </div>

      {/* 3. High-Risk SLA Orders */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            High-Risk SLA Orders
          </span>
          <span
            className={`rounded-lg p-2 ${
              highRiskCount > 0
                ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span
            className={`text-3xl font-bold tracking-tight ${
              highRiskCount > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {highRiskCount}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">deadline &le; 6 hrs</span>
        </div>
        <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
          {highRiskCount > 0
            ? 'Prioritized first for immediate wave assignment.'
            : 'No critical SLA bottlenecks in current queue.'}
        </p>
      </div>

      {/* 4. Weekly Savings */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Est. Weekly Savings
          </span>
          <span className="rounded-lg bg-indigo-50 p-2 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
            <IndianRupee className="h-4 w-4" />
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            ₹{(weeklySavingsInr || 0).toLocaleString()}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">/ 5-day week</span>
        </div>
        <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
          ₹{(dailySavingsInr || 0).toLocaleString()}/day saved (50 km est. trip × vehicle ₹/km).
        </p>
      </div>
    </section>
  );
}
