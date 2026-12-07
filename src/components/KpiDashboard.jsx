import { AlertTriangle, CheckCircle2, Gauge, Route, Truck } from 'lucide-react';
import { isHighDelayRisk } from '../utils/dispatchOptimizer.js';

export default function KpiDashboard({ orders, vehicles, dispatchResult }) {
  const availableCount = vehicles.filter((v) => v.status === 'Available').length;
  const totalOrderWeight = orders.reduce((sum, o) => sum + o.weightKg, 0);
  const totalAvailableCapacity = vehicles
    .filter((v) => v.status === 'Available')
    .reduce((sum, v) => sum + v.maxCapacityKg, 0);

  const highRiskPendingCount = orders.filter((o) => isHighDelayRisk(o)).length;

  const utilizationPct = dispatchResult ? dispatchResult.kpis.fleetUtilizationPct : null;
  const tripsSaved = dispatchResult ? dispatchResult.kpis.estimatedTripsSaved : null;
  const assignedCount = dispatchResult ? dispatchResult.kpis.totalAssignedOrders : 0;
  const overflowCount = dispatchResult ? dispatchResult.kpis.overflowCount : 0;

  const utilizationTone =
    utilizationPct === null
      ? 'text-slate-700'
      : utilizationPct >= 85
      ? 'text-amber-600'
      : utilizationPct >= 60
      ? 'text-emerald-600'
      : 'text-amber-600';

  return (
    <section aria-label="Live Dispatch KPIs" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Fleet Capacity Utilization
          </span>
          <span className="rounded-lg bg-slate-100 p-2 text-slate-700">
            <Gauge className="h-4 w-4" />
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className={`text-3xl font-bold tracking-tight ${utilizationTone}`}>
            {utilizationPct !== null ? `${utilizationPct}%` : '—'}
          </span>
          <span className="text-xs text-slate-500">
            {dispatchResult
              ? `${dispatchResult.kpis.activeTrucksUsed}/${availableCount} available trucks used`
              : `${totalOrderWeight.toLocaleString()} kg / ${totalAvailableCapacity.toLocaleString()} kg cap`}
          </span>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              utilizationPct === null
                ? 'bg-slate-300'
                : utilizationPct >= 85
                ? 'bg-amber-500'
                : utilizationPct >= 60
                ? 'bg-emerald-500'
                : 'bg-amber-400'
            }`}
            style={{ width: `${Math.min(100, utilizationPct ?? 0)}%` }}
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Estimated Trips Saved
          </span>
          <span className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
            <Route className="h-4 w-4" />
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-3xl font-bold tracking-tight text-slate-900">
            {tripsSaved !== null ? tripsSaved : '—'}
          </span>
          <span className="text-xs text-slate-500">
            {tripsSaved !== null ? 'consolidated multi-order runs' : 'Run optimizer to compute'}
          </span>
        </div>
        <p className="mt-3 text-xs text-slate-600">
          Corridor grouping combines same-belt loads onto fewer dispatches.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            High-Risk SLA Orders
          </span>
          <span
            className={`rounded-lg p-2 ${
              highRiskPendingCount > 0 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span
            className={`text-3xl font-bold tracking-tight ${
              highRiskPendingCount > 0 ? 'text-rose-600' : 'text-emerald-600'
            }`}
          >
            {highRiskPendingCount}
          </span>
          <span className="text-xs text-slate-500">deadline &le; 6 hrs</span>
        </div>
        <p className="mt-3 text-xs text-slate-600">
          {highRiskPendingCount > 0
            ? 'Prioritized first for immediate wave assignment.'
            : 'No critical SLA bottlenecks in current queue.'}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Dispatch Coverage
          </span>
          <span className="rounded-lg bg-indigo-50 p-2 text-indigo-700">
            {overflowCount > 0 ? <Truck className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-3xl font-bold tracking-tight text-slate-900">
            {dispatchResult ? `${assignedCount}/${orders.length}` : `${orders.length}`}
          </span>
          <span className="text-xs text-slate-500">
            {dispatchResult ? 'orders assigned' : 'pending orders'}
          </span>
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs">
          {dispatchResult ? (
            overflowCount > 0 ? (
              <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 font-semibold text-rose-800">
                {overflowCount} overflow {overflowCount === 1 ? 'order' : 'orders'} flagged
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800">
                100% queue covered
              </span>
            )
          ) : (
            <span className="text-slate-600">{availableCount} vehicles ready for dispatch</span>
          )}
        </div>
      </div>
    </section>
  );
}
