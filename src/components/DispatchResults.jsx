import { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileText,
  Lightbulb,
  Lock,
  MapPin,
  Navigation,
  Printer,
  Radio,
  ShieldAlert,
  Sparkles,
  Truck,
  X,
} from 'lucide-react';
import KpiDashboard from './KpiDashboard.jsx';
import { buildManifestCsv, buildManifestText, triggerFileDownload } from '../utils/manifestExport.js';
import { formatSlaDuration } from '../utils/timeFormatting.js';

const BADGE_CLASSES = {
  green:
    'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-800',
  amber:
    'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800',
  red: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-800',
};

const BAR_CLASSES = {
  green: 'bg-emerald-500',
  amber: 'bg-amber-500',
  red: 'bg-rose-500',
};

export default function DispatchResults({
  dispatchResult,
  hasPendingOrders,
  onRunOptimizer,
  onSwitchToSetup,
  onDispatchTruckLive,
  onDispatchAllLive,
}) {
  const [showManifestModal, setShowManifestModal] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!dispatchResult) {
    return (
      <section className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-xs dark:border-slate-700 dark:bg-slate-900">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
          <Sparkles className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-slate-100">
          No Optimization Snapshot Yet
        </h2>
        <p className="mx-auto mt-1 max-w-xl text-sm text-slate-600 dark:text-slate-400">
          Run the optimizer from <strong>Orders &amp; Fleet Setup</strong> (or right here) to generate live
          operational alerts, KPIs, truck load assignments, and exportable manifests. Updates sync automatically
          across open browser tabs.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {hasPendingOrders && (
            <button
              type="button"
              onClick={onRunOptimizer}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              Run Smart Dispatch Optimizer
            </button>
          )}
          {onSwitchToSetup && (
            <button
              type="button"
              onClick={onSwitchToSetup}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              Go to Orders &amp; Fleet Setup
            </button>
          )}
        </div>
      </section>
    );
  }

  const manifestText = buildManifestText(dispatchResult);
  const alerts = dispatchResult.alerts || [];

  const handleCopyManifest = async () => {
    try {
      await navigator.clipboard.writeText(manifestText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard permissions are restricted
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Operational Alerts Panel (Top of Tab 2) */}
      <section
        aria-label="Operational Alerts Panel"
        className={`rounded-xl border p-5 shadow-xs ${
          alerts.length === 0
            ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/30'
            : 'border-rose-200 bg-white dark:border-rose-900/70 dark:bg-slate-900'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {alerts.length === 0 ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-rose-600 dark:text-rose-400" />
            )}
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Operational Alerts Panel
            </h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                alerts.length === 0
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200'
                  : 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200'
              }`}
            >
              {alerts.length === 0 ? 'All Clear' : `${alerts.length} Active`}
            </span>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Snapshot: {new Date(dispatchResult.generatedAt).toLocaleString()}
          </span>
        </div>

        {alerts.length === 0 ? (
          <p className="mt-2 text-xs text-emerald-800 dark:text-emerald-300">
            All orders assigned within vehicle weight limits, zero overflow orders, and no high-risk SLA conflicts.
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {alerts.map((alert) => {
              const isRed = alert.severity === 'red';
              return (
                <div
                  key={alert.id}
                  className={`flex items-start gap-3 rounded-lg border px-3.5 py-3 text-xs ${
                    isRed
                      ? 'border-rose-200 bg-rose-50/80 text-rose-950 dark:border-rose-900/80 dark:bg-rose-950/40 dark:text-rose-100'
                      : 'border-amber-200 bg-amber-50/80 text-amber-950 dark:border-amber-900/80 dark:bg-amber-950/40 dark:text-amber-100'
                  }`}
                >
                  {isRed ? (
                    <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  )}
                  <div>
                    <div className="font-bold">{alert.title}</div>
                    <p className="mt-0.5 opacity-90">{alert.message}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. KPI Summary Cards */}
      <KpiDashboard dispatchResult={dispatchResult} />

      {/* 3. Dispatch Action Bar + Truck Dispatch Cards */}
      <section aria-label="Optimized Truck Dispatch Cards" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Optimized Truck Dispatch Plan
              </h2>
              <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-200">
                {dispatchResult.assignments.length} Active{' '}
                {dispatchResult.assignments.length === 1 ? 'Truck' : 'Trucks'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Corridor Consolidation:{' '}
              <strong>{dispatchResult.consolidateCorridors ? 'ON' : 'OFF (Exact Zone)'}</strong> · Manual Locks +
              First-Fit Decreasing
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onDispatchAllLive && dispatchResult.assignments.length > 0 && (
              <button
                type="button"
                onClick={onDispatchAllLive}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 cursor-pointer"
              >
                <Radio className="h-3.5 w-3.5" />
                Dispatch All Live
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowManifestModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              View Dispatch Manifest
            </button>
            <button
              type="button"
              onClick={() =>
                triggerFileDownload(
                  `logipulse-manifest-${new Date().toISOString().slice(0, 10)}.csv`,
                  buildManifestCsv(dispatchResult),
                  'text/csv;charset=utf-8'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Truck Cards */}
        {dispatchResult.assignments.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {dispatchResult.assignments.map((assignment) => (
              <article
                key={assignment.vehicle.id}
                className={`flex flex-col justify-between rounded-xl border bg-white p-5 shadow-xs dark:bg-slate-900 ${
                  assignment.isOverloaded
                    ? 'border-rose-400 dark:border-rose-700'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="rounded-xl bg-slate-900 p-2.5 text-white dark:bg-indigo-600">
                        <Truck className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                          {assignment.vehicle.id} — {assignment.vehicle.name}
                        </h3>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                            <MapPin className="h-3 w-3" />
                            {assignment.groupName}
                          </span>
                          <span>· ₹{assignment.vehicle.fuelCostPerKm}/km</span>
                          {assignment.vehicle.status !== 'Available' && (
                            <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                              In Transit Override
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                        BADGE_CLASSES[assignment.badge.tone]
                      }`}
                    >
                      {assignment.badge.label}
                    </span>
                  </div>

                  {/* Compact ETA & Transit Badge */}
                  {assignment.eta && (
                    <div
                      className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                        assignment.eta.isTransitDelayed
                          ? 'border-rose-200 bg-rose-50/70 text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200'
                          : 'border-emerald-200 bg-emerald-50/60 text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Clock className="h-3.5 w-3.5" />
                          Transit: {assignment.eta.estimatedTransitLabel}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Navigation className="h-3.5 w-3.5" />
                          ETA: {assignment.eta.etaLabel}
                        </span>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          assignment.eta.isTransitDelayed
                            ? 'bg-rose-600 text-white'
                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/70 dark:text-emerald-200'
                        }`}
                      >
                        {assignment.eta.slaStatusLabel}
                      </span>
                    </div>
                  )}

                  {/* Capacity Bar */}
                  <div className="mt-4 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Load: {assignment.usedWeightKg.toLocaleString()} /{' '}
                        {assignment.vehicle.maxCapacityKg.toLocaleString()} kg
                      </span>
                      <span
                        className={`font-bold ${
                          assignment.isOverloaded
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {assignment.utilizationPct}% utilized
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          BAR_CLASSES[assignment.badge.tone]
                        }`}
                        style={{ width: `${Math.min(100, assignment.utilizationPct)}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>
                        {assignment.remainingCapacityKg >= 0
                          ? `Spare headroom: ${assignment.remainingCapacityKg.toLocaleString()} kg`
                          : `Overloaded by ${Math.abs(assignment.remainingCapacityKg).toLocaleString()} kg`}
                      </span>
                      {assignment.tripsSaved > 0 && (
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          {assignment.tripsSaved} extra {assignment.tripsSaved === 1 ? 'trip' : 'trips'} saved
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Packed Orders with [Manual] vs [Auto] Badges */}
                  <div className="mt-4 space-y-2">
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Assigned Cargo ({assignment.orders.length})
                    </div>
                    {assignment.orders.map((order) => {
                      const isManual = order.assignmentMode === 'manual';
                      return (
                        <div
                          key={order.id}
                          className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                            order.highRisk
                              ? 'border-rose-200 bg-rose-50/70 dark:border-rose-900/70 dark:bg-rose-950/30'
                              : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/40'
                          }`}
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                  isManual
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                                    : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-300'
                                }`}
                              >
                                {isManual ? <Lock className="h-2.5 w-2.5" /> : <Sparkles className="h-2.5 w-2.5" />}
                                {isManual ? '[Manual]' : '[Auto]'}
                              </span>
                              <span className="font-bold text-slate-900 dark:text-slate-100">{order.id}</span>
                              <span className="text-slate-300 dark:text-slate-700">|</span>
                              <span className="font-medium text-slate-700 dark:text-slate-300">
                                {order.clientName}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              {order.destinationZone}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="font-bold tabular-nums text-slate-900 dark:text-slate-100">
                              {order.weightKg.toLocaleString()} kg
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                order.highRisk
                                  ? 'bg-rose-600 text-white'
                                  : order.priority === 'Urgent'
                                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-200'
                                  : order.priority === 'Standard'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-200'
                                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-200'
                              }`}
                            >
                              {order.highRisk
                                ? `HIGH RISK (${formatSlaDuration(order.slaHours ?? order.deadlineHours)})`
                                : `${order.priority} · ${formatSlaDuration(order.slaHours ?? order.deadlineHours)}`}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Human-Readable Reasoning */}
                <div className="mt-4 rounded-lg border border-indigo-100 bg-indigo-50/60 p-3 text-xs leading-relaxed text-slate-700 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-slate-300">
                  <div className="mb-1 flex items-center gap-1.5 font-bold text-indigo-900 dark:text-indigo-300">
                    <Lightbulb className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                    Optimizer Reasoning
                  </div>
                  {assignment.reasoning}
                </div>

                {onDispatchTruckLive && (
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      onClick={() => onDispatchTruckLive(assignment)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/60 cursor-pointer"
                    >
                      <Radio className="h-3.5 w-3.5" />
                      Send {assignment.vehicle.id} on Road
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            No vehicles could be dispatched. Ensure at least one fleet vehicle is marked <strong>Available</strong>{' '}
            and has sufficient capacity.
          </div>
        )}
      </section>

      {/* 4. Dedicated Estimated Transit & Arrival Schedule Section */}
      {dispatchResult.assignments.length > 0 && (
        <section
          aria-label="Estimated Transit & Arrival Schedule"
          className="rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Navigation className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Estimated Transit &amp; Arrival Schedule
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Highway transit estimate + 30 min handling buffer per consolidated stop vs. tightest order SLA
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3">Vehicle</th>
                  <th className="px-4 py-3">Assigned Corridor</th>
                  <th className="px-4 py-3">Distance &amp; Stops</th>
                  <th className="px-4 py-3">Est. Transit Duration</th>
                  <th className="px-4 py-3">Estimated Arrival (ETA)</th>
                  <th className="px-5 py-3">SLA Buffer / Risk Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {dispatchResult.assignments.map((a) => {
                  const eta = a.eta;
                  if (!eta) return null;
                  return (
                    <tr
                      key={a.vehicle.id}
                      className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-bold text-slate-900 dark:text-slate-100">{a.vehicle.id}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{a.vehicle.name}</div>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-700 dark:text-slate-300">
                        {a.groupName}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums text-slate-700 dark:text-slate-300">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {eta.totalDistanceKm} km
                        </span>{' '}
                        · {eta.stopCount} {eta.stopCount === 1 ? 'stop' : 'stops'}
                      </td>
                      <td className="px-4 py-3.5 font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {eta.estimatedTransitLabel}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-indigo-700 dark:text-indigo-300">
                        {eta.etaLabel}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                            eta.isTransitDelayed
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-200'
                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-200'
                          }`}
                        >
                          {eta.slaStatusLabel}
                        </span>
                        <div className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                          Tightest SLA: {eta.tightestSlaLabel}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Overflow / Unassigned Orders Detail List */}
      {dispatchResult.unassignedOrders.length > 0 && (
        <section className="rounded-xl border border-rose-300 bg-rose-50/70 p-5 shadow-xs dark:border-rose-900 dark:bg-rose-950/30">
          <div className="flex items-center gap-2 text-rose-900 dark:text-rose-200">
            <AlertOctagon className="h-5 w-5 text-rose-600 dark:text-rose-400" />
            <h3 className="text-base font-bold">
              Overflow / Unassigned Orders ({dispatchResult.unassignedOrders.length})
            </h3>
          </div>
          <p className="mt-1 text-xs text-rose-800 dark:text-rose-300">
            These orders could not be packed without exceeding truck weight limits or breaking corridor separation.
          </p>

          <div className="mt-4 space-y-3">
            {dispatchResult.unassignedOrders.map((order) => (
              <div
                key={order.id}
                className="rounded-lg border border-rose-200 bg-white p-4 shadow-2xs dark:border-rose-900/70 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-slate-900 dark:text-slate-100">{order.id}</span>
                    <span className="mx-1.5 text-slate-300 dark:text-slate-700">|</span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">{order.clientName}</span>
                    <span className="mx-1.5 text-slate-300 dark:text-slate-700">·</span>
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      {order.destinationZone}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                      {order.weightKg.toLocaleString()} kg
                    </span>
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-800 dark:bg-rose-950/80 dark:text-rose-200">
                      {order.priority} · {formatSlaDuration(order.slaHours ?? order.deadlineHours)} SLA
                    </span>
                  </div>
                </div>
                <div className="mt-2.5 flex items-start gap-2 rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span>
                    <strong>Recommended Action:</strong> {order.recommendation}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Exportable Dispatch Manifest Modal */}
      {showManifestModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Dispatch Manifest Summary"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs dark:bg-black/75"
        >
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Exportable Dispatch Manifest
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ready for warehouse floor printing, CSV export, or sharing
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowManifestModal(false)}
                aria-label="Close manifest modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <pre className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 dark:border-slate-800">
                {manifestText}
              </pre>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <button
                type="button"
                onClick={handleCopyManifest}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied!' : 'Copy Summary'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerFileDownload(
                    `logipulse-manifest-${new Date().toISOString().slice(0, 10)}.txt`,
                    manifestText,
                    'text/plain;charset=utf-8'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Download .TXT
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
