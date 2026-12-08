import { CheckCircle2, MapPin, Navigation, Radio, Truck } from 'lucide-react';
import { INDUSTRIAL_ZONES } from '../data/sampleData.js';
import { formatSlaDuration } from '../utils/timeFormatting.js';
import LiveTelemetryTracker from './LiveTelemetryTracker.jsx';

const STATUS_BADGE = {
  Available:
    'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
  'On the Way':
    'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300',
  Returning:
    'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
  'In Transit':
    'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export default function ActiveFleetTab({
  vehicles,
  orders,
  dispatchResult,
  selectedVehicleId,
  onSelectVehicle,
  isFastForward,
  onToggleFastForward,
  onLaunchDemoFleet,
  onSetVehicleStatus,
  onSetVehicleDestination,
  onTrackVehicleLive,
  onToggleOrderDelivered,
  onMarkVehicleDelivered,
  tickPhase,
}) {
  // Map orderId -> assigned vehicleId from latest optimization snapshot or manual assignment
  const assignedVehicleLookup = new Map();
  if (dispatchResult && Array.isArray(dispatchResult.assignments)) {
    for (const a of dispatchResult.assignments) {
      for (const o of a.orders) {
        assignedVehicleLookup.set(o.id, a.vehicle.id);
      }
    }
  }

  const activeCustomerOrders = orders.filter((o) => !o.isDelayed);

  return (
    <div className="space-y-6">
      {/* 1. Blinkit-Style Live Highway Route & Telemetry Tracker */}
      <LiveTelemetryTracker
        vehicles={vehicles}
        selectedVehicleId={selectedVehicleId}
        onSelectVehicle={onSelectVehicle}
        isFastForward={isFastForward}
        onToggleFastForward={onToggleFastForward}
        onLaunchDemoFleet={onLaunchDemoFleet}
        onMarkVehicleDelivered={onMarkVehicleDelivered}
        onSetVehicleStatus={onSetVehicleStatus}
        tickPhase={tickPhase}
      />

      {/* 2. Fleet Control + Customer Delivery Checkboxes */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Fleet Status & Route Assignment Board */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Active Fleet Dispatch Control
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Switch status to On the Way or Returning to animate live telemetry
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {vehicles.map((vehicle) => {
              const isLive = vehicle.status === 'On the Way' || vehicle.status === 'Returning';
              const isSelected = selectedVehicleId === vehicle.id;
              const progressPct = Math.round(Number(vehicle.routeProgress ?? 0));
              const destination = vehicle.activeDestination || 'Pune Chakan MIDC';

              return (
                <div
                  key={vehicle.id}
                  className={`p-4 transition ${
                    isSelected
                      ? 'bg-indigo-50/50 dark:bg-indigo-950/25'
                      : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-0.5 rounded-lg p-2 ${
                          isLive
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        <Truck className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            {vehicle.id}
                          </span>
                          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                            {vehicle.name}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              STATUS_BADGE[vehicle.status] || STATUS_BADGE.Available
                            }`}
                          >
                            {vehicle.status}
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          Max: <strong>{vehicle.maxCapacityKg.toLocaleString()} kg</strong> · ₹
                          {vehicle.fuelCostPerKm}/km
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onTrackVehicleLive(vehicle.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                        isLive
                          ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                          : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      <Radio className="h-3.5 w-3.5" />
                      Track Live
                    </button>
                  </div>

                  {/* Destination + Status Selector */}
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor={`fleet-dest-${vehicle.id}`}
                        className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                      >
                        Route Destination
                      </label>
                      <select
                        id={`fleet-dest-${vehicle.id}`}
                        value={destination}
                        onChange={(e) => onSetVehicleDestination(vehicle.id, e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                      >
                        {INDUSTRIAL_ZONES.map((z) => (
                          <option key={z} value={z}>
                            {z}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`fleet-status-${vehicle.id}`}
                        className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                      >
                        Telemetry Status
                      </label>
                      <select
                        id={`fleet-status-${vehicle.id}`}
                        value={vehicle.status}
                        onChange={(e) => onSetVehicleStatus(vehicle.id, e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                      >
                        <option value="Available">Available (Completed / At Depot)</option>
                        <option value="On the Way">On the Way (Outbound)</option>
                        <option value="Returning">Returning (Back to Depot)</option>
                        <option value="In Transit">In Transit (Offline)</option>
                      </select>
                    </div>
                  </div>

                  {isLive && (
                    <div className="mt-3">
                      <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        <span>
                          {vehicle.status === 'Returning'
                            ? `Returning from ${destination} → Pune Hub`
                            : `En route to ${destination}`}
                        </span>
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          {progressPct}%
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            vehicle.status === 'Returning' ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Customer Delivery Checkboxes */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Customer Deliveries &amp; Drop-Off Confirmation
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Checking Delivered transitions an outbound truck to Returning (or Available if returning)
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {activeCustomerOrders.filter((o) => o.isDelivered).length} / {activeCustomerOrders.length} Delivered
            </span>
          </div>

          {activeCustomerOrders.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No active customer orders in the queue.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {activeCustomerOrders.map((order) => {
                const linkedTruckId =
                  assignedVehicleLookup.get(order.id) ||
                  (order.assignedVehicleId && order.assignedVehicleId !== 'auto'
                    ? order.assignedVehicleId
                    : null);
                const linkedTruck = linkedTruckId
                  ? vehicles.find((v) => v.id === linkedTruckId)
                  : null;
                const isDelivered = Boolean(order.isDelivered);

                return (
                  <label
                    key={order.id}
                    className={`flex cursor-pointer items-start justify-between gap-3 p-4 transition ${
                      isDelivered
                        ? 'bg-emerald-50/50 dark:bg-emerald-950/20'
                        : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={isDelivered}
                        onChange={() => onToggleOrderDelivered(order.id, linkedTruckId)}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 dark:border-slate-700 dark:bg-slate-800 cursor-pointer"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-bold ${
                              isDelivered
                                ? 'line-through text-slate-500 dark:text-slate-400'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {order.id}
                          </span>
                          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                            {order.clientName}
                          </span>
                          {isDelivered && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" />
                              Delivered
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-indigo-500" />
                            {order.destinationZone}
                          </span>
                          <span>{order.weightKg.toLocaleString()} kg</span>
                          <span>SLA: {formatSlaDuration(order.slaHours ?? order.deadlineHours)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      {linkedTruck ? (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          <Navigation className="h-3 w-3 text-indigo-500" />
                          {linkedTruck.id} ({linkedTruck.status})
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400 dark:text-slate-500">Unassigned</span>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
