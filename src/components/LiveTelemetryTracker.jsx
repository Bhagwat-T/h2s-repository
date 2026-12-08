import {
  CheckCircle2,
  Compass,
  FastForward,
  Gauge,
  MapPin,
  Navigation,
  Play,
  Radio,
  RotateCcw,
  Timer,
  Truck,
} from 'lucide-react';
import {
  DEPOT_NODE,
  HIGHWAY_NODES,
  TELEMETRY_MILESTONES,
  computeVehicleTelemetry,
} from '../utils/routeTelemetry.js';

export default function LiveTelemetryTracker({
  vehicles,
  selectedVehicleId,
  onSelectVehicle,
  isFastForward,
  onToggleFastForward,
  onLaunchDemoFleet,
  onMarkVehicleDelivered,
  onSetVehicleStatus,
  tickPhase,
}) {
  const activeVehicles = vehicles.filter(
    (v) => v.status === 'On the Way' || v.status === 'Returning'
  );

  const trackedVehicle =
    activeVehicles.find((v) => v.id === selectedVehicleId) || activeVehicles[0] || null;

  const activeTelemetries = activeVehicles.map((v) => ({
    vehicle: v,
    telemetry: computeVehicleTelemetry(v, tickPhase),
  }));

  const selectedEntry =
    activeTelemetries.find((item) => item.vehicle.id === trackedVehicle?.id) || null;

  return (
    <section
      aria-label="Live Vehicle Route & Telemetry Tracker"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400">
            <Radio className={`h-5 w-5 ${activeVehicles.length > 0 ? 'animate-pulse' : ''}`} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Live Vehicle Route &amp; Telemetry Tracker
              </h2>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                {activeVehicles.length} Active on Highway
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Simulated GPS Telemetry Engine (Zero External APIs) · Click any live truck marker to inspect
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeVehicles.length === 0 && (
            <button
              type="button"
              onClick={onLaunchDemoFleet}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              Launch Live Fleet Demo
            </button>
          )}

          <button
            type="button"
            onClick={onToggleFastForward}
            aria-pressed={isFastForward}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
              isFastForward
                ? 'border-amber-400 bg-amber-500 text-slate-950 shadow-xs hover:bg-amber-400'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <FastForward className="h-3.5 w-3.5" />
            {isFastForward ? '10x Speed: ON' : 'Simulate 10x Speed'}
          </button>
        </div>
      </div>

      {/* Map + Live Blinkit Telemetry Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* SVG Highway Corridor Canvas */}
        <div className="relative border-b border-slate-200 bg-slate-100/80 p-3 lg:col-span-7 lg:border-r lg:border-b-0 dark:border-slate-800 dark:bg-slate-950">
          <svg
            viewBox="0 0 900 420"
            role="img"
            aria-label="Maharashtra Industrial Highway Corridor Telemetry Map"
            className="h-auto w-full select-none rounded-xl border border-slate-200/80 bg-gradient-to-br from-slate-50 via-white to-indigo-50/50 dark:border-slate-800 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950/30"
          >
            <defs>
              <pattern id="telemetry-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path
                  d="M 40 0 L 0 0 0 40"
                  fill="none"
                  className="stroke-slate-200/70 dark:stroke-slate-800/60"
                  strokeWidth="1"
                />
              </pattern>

              <filter id="route-glow-outbound" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              <filter id="route-glow-return" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Background Telemetry Grid */}
            <rect width="900" height="420" fill="url(#telemetry-grid)" />

            {/* Subtle Regional Corridor Labels */}
            <text
              x="24"
              y="32"
              className="fill-slate-400 text-[11px] font-bold uppercase tracking-widest dark:fill-slate-600"
            >
              MH Industrial Highway Grid · Pune Hub Telemetry
            </text>
            <text
              x="615"
              y="70"
              className="fill-slate-400/80 text-[10px] font-semibold uppercase tracking-wider dark:fill-slate-600"
            >
              Samruddhi Long-Haul →
            </text>
            <text
              x="125"
              y="175"
              className="fill-slate-400/80 text-[10px] font-semibold uppercase tracking-wider dark:fill-slate-600"
            >
              Mumbai–Pune Expy
            </text>

            {/* Static Base Highway Corridors */}
            {HIGHWAY_NODES.map((node) => (
              <path
                key={`base-${node.id}`}
                d={`M ${DEPOT_NODE.x} ${DEPOT_NODE.y} Q ${node.ctrlX} ${node.ctrlY} ${node.x} ${node.y}`}
                fill="none"
                className="stroke-slate-300 dark:stroke-slate-700/80"
                strokeWidth="3"
                strokeDasharray="6 6"
                strokeLinecap="round"
              />
            ))}

            {/* Active Glowing Routes */}
            {activeTelemetries.map(({ vehicle, telemetry }) => {
              const isSelected = selectedEntry?.vehicle.id === vehicle.id;
              const strokeClass = telemetry.isReturning
                ? 'stroke-amber-500 dark:stroke-amber-400'
                : 'stroke-emerald-500 dark:stroke-emerald-400';

              return (
                <g key={`route-${vehicle.id}`}>
                  {/* Outer glow */}
                  <path
                    d={telemetry.pathD}
                    fill="none"
                    className={
                      telemetry.isReturning
                        ? 'stroke-amber-400/40'
                        : 'stroke-emerald-400/40'
                    }
                    strokeWidth={isSelected ? '10' : '7'}
                    strokeLinecap="round"
                    filter={telemetry.isReturning ? 'url(#route-glow-return)' : 'url(#route-glow-outbound)'}
                  />
                  {/* Main glowing path */}
                  <path
                    d={telemetry.pathD}
                    fill="none"
                    className={strokeClass}
                    strokeWidth={isSelected ? '4.5' : '3.5'}
                    strokeLinecap="round"
                  />
                  {/* Animated moving flow dashes */}
                  <path
                    d={telemetry.pathD}
                    fill="none"
                    className="stroke-white/80 dark:stroke-slate-950/70"
                    strokeWidth="2"
                    strokeDasharray="8 12"
                    strokeLinecap="round"
                  >
                    <animate
                      attributeName="stroke-dashoffset"
                      from="40"
                      to="0"
                      dur={isFastForward ? '0.45s' : '1.4s'}
                      repeatCount="indefinite"
                    />
                  </path>
                </g>
              );
            })}

            {/* Destination Industrial Zone Nodes */}
            {HIGHWAY_NODES.map((node) => {
              const hasTruckHere = activeTelemetries.some((t) => t.telemetry.node.id === node.id);
              const labelOffsetY = node.y < 100 ? -14 : node.y > 340 ? 22 : -14;
              return (
                <g key={node.id} transform={`translate(${node.x}, ${node.y})`}>
                  <circle
                    r={hasTruckHere ? 9 : 7}
                    className={
                      hasTruckHere
                        ? 'fill-indigo-600 stroke-white dark:fill-indigo-400 dark:stroke-slate-950'
                        : 'fill-slate-400 stroke-white dark:fill-slate-600 dark:stroke-slate-900'
                    }
                    strokeWidth="2.5"
                  />
                  <rect
                    x={-Math.max(36, node.label.length * 3.8)}
                    y={labelOffsetY - 12}
                    width={Math.max(72, node.label.length * 7.6)}
                    height="18"
                    rx="6"
                    className="fill-white/90 stroke-slate-200 dark:fill-slate-900/90 dark:stroke-slate-700"
                    strokeWidth="1"
                  />
                  <text
                    x="0"
                    y={labelOffsetY}
                    textAnchor="middle"
                    className="fill-slate-800 text-[10px] font-bold dark:fill-slate-200"
                  >
                    {node.label}
                  </text>
                </g>
              );
            })}

            {/* Central Depot Node (Pune Hub) */}
            <g transform={`translate(${DEPOT_NODE.x}, ${DEPOT_NODE.y})`}>
              <circle r="18" className="fill-indigo-500/20 dark:fill-indigo-400/20">
                <animate attributeName="r" values="14;22;14" dur="2.2s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.6;0.1;0.6" dur="2.2s" repeatCount="indefinite" />
              </circle>
              <circle
                r="10"
                className="fill-indigo-600 stroke-white dark:fill-indigo-500 dark:stroke-slate-950"
                strokeWidth="3"
              />
              <rect
                x="-46"
                y="14"
                width="92"
                height="20"
                rx="7"
                className="fill-slate-900 dark:fill-indigo-600"
              />
              <text x="0" y="28" textAnchor="middle" className="fill-white text-[10px] font-extrabold">
                {DEPOT_NODE.shortLabel}
              </text>
            </g>

            {/* Animated Live Truck Markers */}
            {activeTelemetries.map(({ vehicle, telemetry }) => {
              const isSelected = selectedEntry?.vehicle.id === vehicle.id;
              return (
                <g
                  key={`marker-${vehicle.id}`}
                  transform={`translate(${telemetry.x}, ${telemetry.y})`}
                  onClick={() => onSelectVehicle(vehicle.id)}
                  className="cursor-pointer"
                >
                  {/* Selection Pulse Halo */}
                  {isSelected && (
                    <circle
                      r="20"
                      className={
                        telemetry.isReturning
                          ? 'fill-amber-400/25 stroke-amber-500'
                          : 'fill-emerald-400/25 stroke-emerald-500'
                      }
                      strokeWidth="1.5"
                    >
                      <animate attributeName="r" values="16;24;16" dur="1.5s" repeatCount="indefinite" />
                    </circle>
                  )}

                  {/* Truck Marker Badge */}
                  <circle
                    r="13"
                    className={
                      telemetry.isReturning
                        ? 'fill-amber-500 stroke-white dark:stroke-slate-950'
                        : 'fill-emerald-600 stroke-white dark:fill-emerald-500 dark:stroke-slate-950'
                    }
                    strokeWidth="2.5"
                  />
                  {/* Directional Heading Indicator */}
                  <g transform={`rotate(${telemetry.angleDeg})`}>
                    <polygon points="10,0 4,-4 4,4" className="fill-white" />
                    <rect x="-6" y="-4" width="9" height="8" rx="1.5" className="fill-white" />
                  </g>

                  {/* Callout Pill */}
                  <g transform="translate(0, -22)">
                    <rect
                      x="-32"
                      y="-11"
                      width="64"
                      height="17"
                      rx="5"
                      className={
                        isSelected
                          ? 'fill-slate-900 dark:fill-white'
                          : 'fill-slate-800/90 dark:fill-slate-900/95'
                      }
                    />
                    <text
                      x="0"
                      y="1"
                      textAnchor="middle"
                      className={`text-[9.5px] font-extrabold ${
                        isSelected ? 'fill-white dark:fill-slate-900' : 'fill-white'
                      }`}
                    >
                      {vehicle.id} · {telemetry.progressPct}%
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>

          {/* Map Legend */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-600 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                On the Way (Outbound)
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                Returning to Depot
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" />
                Pune Hub / Active Zone
              </span>
            </div>
            <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500">
              {isFastForward ? '10x Demo Ticker Active' : '1x Real-Time Telemetry'}
            </span>
          </div>
        </div>

        {/* Blinkit-Style Live Telemetry Detail Card */}
        <div className="flex flex-col justify-between p-5 lg:col-span-5">
          {selectedEntry ? (
            <div className="space-y-4">
              {/* Selected Vehicle Header */}
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-xs ${
                      selectedEntry.telemetry.isReturning ? 'bg-amber-500' : 'bg-emerald-600'
                    }`}
                  >
                    <Truck className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                        {selectedEntry.vehicle.id} — {selectedEntry.vehicle.name}
                      </h3>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                      <span>
                        {selectedEntry.telemetry.isReturning
                          ? `Returning from ${selectedEntry.telemetry.targetZone} → Pune Hub`
                          : `Pune Hub → ${selectedEntry.telemetry.targetZone}`}
                      </span>
                    </div>
                  </div>
                </div>

                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                    selectedEntry.telemetry.isReturning
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                  }`}
                >
                  {selectedEntry.vehicle.status}
                </span>
              </div>

              {/* Live Progress Bar & % Completed */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {selectedEntry.telemetry.progressPct}% — {selectedEntry.telemetry.stageDescription}
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      selectedEntry.telemetry.isReturning ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${selectedEntry.telemetry.progressPct}%` }}
                  />
                </div>
              </div>

              {/* 4 Telemetry Metrics Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/50">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <Compass className="h-3.5 w-3.5 text-indigo-500" />
                    Simulated GPS
                  </div>
                  <div className="mt-1 font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                    {selectedEntry.telemetry.gpsText}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/50">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <Gauge className="h-3.5 w-3.5 text-emerald-500" />
                    Live Speed
                  </div>
                  <div className="mt-1 text-sm font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
                    {selectedEntry.telemetry.liveSpeedKmph} km/h
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/50">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <Navigation className="h-3.5 w-3.5 text-amber-500" />
                    Remaining Dist.
                  </div>
                  <div className="mt-1 text-sm font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
                    {selectedEntry.telemetry.remainingDistanceKm} km{' '}
                    <span className="text-[11px] font-normal text-slate-500">
                      / {selectedEntry.telemetry.totalDistanceKm} km
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/50">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <Timer className="h-3.5 w-3.5 text-rose-500" />
                    Countdown ETA
                  </div>
                  <div className="mt-1 text-sm font-extrabold text-indigo-700 dark:text-indigo-300">
                    {selectedEntry.telemetry.etaCountdownLabel}
                  </div>
                </div>
              </div>

              {/* 4-Stage Milestone Stepper */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/30">
                <div className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  4-Stage Delivery Milestone Stepper
                </div>
                <ol className="space-y-2">
                  {TELEMETRY_MILESTONES.map((stepLabel, idx) => {
                    const currentIdx = selectedEntry.telemetry.activeMilestoneIndex;
                    const isDone = idx < currentIdx || (idx === 3 && selectedEntry.telemetry.progressPct >= 100);
                    const isCurrent = idx === currentIdx && !isDone;
                    return (
                      <li key={stepLabel} className="flex items-center gap-2.5 text-xs">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                            isDone
                              ? 'bg-emerald-600 text-white'
                              : isCurrent
                              ? 'bg-indigo-600 text-white ring-4 ring-indigo-500/20'
                              : 'bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400'
                          }`}
                        >
                          {isDone ? '✓' : idx + 1}
                        </span>
                        <span
                          className={
                            isDone || isCurrent
                              ? 'font-bold text-slate-900 dark:text-slate-100'
                              : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {stepLabel}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>

              {/* Quick Telemetry Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {selectedEntry.vehicle.status === 'On the Way' ? (
                  <button
                    type="button"
                    onClick={() => onMarkVehicleDelivered(selectedEntry.vehicle.id)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark Delivered &amp; Return
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSetVehicleStatus(selectedEntry.vehicle.id, 'Available')}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-indigo-700 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Complete Return → Available
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center py-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                <Truck className="h-6 w-6" />
              </div>
              <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-slate-100">
                All Fleet Vehicles Parked at Pune Hub
              </h3>
              <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                Switch any vehicle to <strong>On the Way</strong> below (or click{' '}
                <strong>Launch Live Fleet Demo</strong>) to watch live Blinkit-style highway telemetry.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
