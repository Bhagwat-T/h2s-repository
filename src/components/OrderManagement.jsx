import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Clock,
  Lock,
  MapPin,
  PackagePlus,
  PauseCircle,
  PlayCircle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { INDUSTRIAL_ZONES } from '../data/sampleData.js';
import { getOrderSlaHours, getZoneTransitMeta, isHighDelayRisk } from '../utils/dispatchOptimizer.js';
import { formatSlaDuration } from '../utils/timeFormatting.js';

const PRIORITY_STYLES = {
  Urgent:
    'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-800',
  Standard:
    'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800',
  Flexible:
    'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-800',
};

function getNextOrderId(orders) {
  let maxNum = 100;
  for (const o of orders) {
    const match = String(o.id).match(/(\d+)$/);
    if (match) {
      maxNum = Math.max(maxNum, Number(match[1]));
    }
  }
  return `ORD-${maxNum + 1}`;
}

export default function OrderManagement({
  orders,
  vehicles,
  onAddOrder,
  onUpdatePriority,
  onUpdateAssignedVehicle,
  onAdjustSlaHours,
  onToggleDelayOrder,
  onRemoveOrder,
}) {
  const availableVehicles = useMemo(
    () => vehicles.filter((v) => v.status === 'Available'),
    [vehicles]
  );

  const maxAvailableCapacity = useMemo(() => {
    if (availableVehicles.length === 0) return 0;
    return Math.max(...availableVehicles.map((v) => v.maxCapacityKg));
  }, [availableVehicles]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState({
    id: getNextOrderId(orders),
    clientName: '',
    destinationZone: '',
    weightKg: '',
    priority: 'Standard',
    slaDays: '0',
    slaHoursPart: '12',
    distanceKm: '',
    assignedVehicleId: 'auto',
  });
  const [errors, setErrors] = useState([]);

  const openModal = () => {
    setForm({
      id: getNextOrderId(orders),
      clientName: '',
      destinationZone: '',
      weightKg: '',
      priority: 'Standard',
      slaDays: '0',
      slaHoursPart: '12',
      distanceKm: '',
      assignedVehicleId: 'auto',
    });
    setErrors([]);
    setIsModalOpen(true);
  };

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors.length > 0) setErrors([]);
  };

  const zonePreviewMeta = form.destinationZone.trim()
    ? getZoneTransitMeta(form.destinationZone)
    : null;

  const previewTotalSlaHours =
    Math.max(0, Number(form.slaDays) || 0) * 24 + Math.max(0, Number(form.slaHoursPart) || 0);

  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = [];

    const trimmedId = form.id.trim().toUpperCase();
    const trimmedClient = form.clientName.trim();
    const trimmedZone = form.destinationZone.trim();
    const parsedWeight = Number(form.weightKg);
    const parsedDays = Number(form.slaDays === '' ? 0 : form.slaDays);
    const parsedHoursPart = Number(form.slaHoursPart === '' ? 0 : form.slaHoursPart);
    const totalSlaHours = parsedDays * 24 + parsedHoursPart;
    const parsedDistance = form.distanceKm.trim() === '' ? null : Number(form.distanceKm);

    if (!trimmedId) {
      validationErrors.push('Order ID is required.');
    } else if (orders.some((o) => o.id.toUpperCase() === trimmedId)) {
      validationErrors.push(`Order ID "${trimmedId}" already exists in the queue.`);
    }

    if (!trimmedClient) {
      validationErrors.push('Client Name is required.');
    }

    if (!trimmedZone) {
      validationErrors.push('Destination Zone is required.');
    }

    if (!Number.isFinite(parsedWeight) || parsedWeight <= 0) {
      validationErrors.push('Load Weight must be a positive number greater than 0 kg.');
    } else if (availableVehicles.length === 0 && form.assignedVehicleId === 'auto') {
      validationErrors.push(
        'No fleet vehicles are currently Available. Mark a vehicle Available or add a new truck before dispatching.'
      );
    } else if (maxAvailableCapacity > 0 && parsedWeight > maxAvailableCapacity) {
      validationErrors.push(
        `Order weight (${parsedWeight.toLocaleString()} kg) exceeds the largest available truck (${maxAvailableCapacity.toLocaleString()} kg). Split the load or add a heavier truck.`
      );
    }

    if (
      !Number.isFinite(parsedDays) ||
      !Number.isFinite(parsedHoursPart) ||
      parsedDays < 0 ||
      parsedHoursPart < 0 ||
      totalSlaHours < 1
    ) {
      validationErrors.push('Delivery SLA deadline must be at least 1 hour (Days ≥ 0, Hours ≥ 0).');
    }

    if (parsedDistance !== null && (!Number.isFinite(parsedDistance) || parsedDistance <= 0)) {
      validationErrors.push('Route Distance (km) must be greater than 0 if specified.');
    }

    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    const newOrder = {
      id: trimmedId,
      clientName: trimmedClient,
      destinationZone: trimmedZone,
      weightKg: Math.round(parsedWeight),
      priority: form.priority,
      slaHours: Math.round(totalSlaHours),
      ...(parsedDistance ? { distanceKm: Math.round(parsedDistance) } : {}),
      assignedVehicleId: form.assignedVehicleId || 'auto',
      isDelayed: false,
    };

    onAddOrder(newOrder);
    setIsModalOpen(false);
    setErrors([]);
  };

  const activeOrders = orders.filter((o) => !o.isDelayed);
  const delayedCount = orders.length - activeOrders.length;
  const totalPendingKg = activeOrders.reduce((s, o) => s + o.weightKg, 0);

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      {/* Panel Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Pending Industrial Orders
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {activeOrders.length} active ({totalPendingKg.toLocaleString()} kg)
            {delayedCount > 0 ? ` · ${delayedCount} delayed` : ''} · Largest available truck:{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {maxAvailableCapacity > 0 ? `${maxAvailableCapacity.toLocaleString()} kg` : 'None available'}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={openModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 cursor-pointer"
        >
          <PackagePlus className="h-3.5 w-3.5" />
          + Add Order
        </button>
      </div>

      {/* Orders List */}
      {orders.length === 0 ? (
        <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          No pending orders in queue. Click <strong>+ Add Order</strong> or <strong>Load Demo Scenario</strong>.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {orders.map((order) => {
            const slaHours = getOrderSlaHours(order);
            const highRisk = !order.isDelayed && isHighDelayRisk(order);
            const assignedVehId = order.assignedVehicleId || 'auto';
            const isManual = assignedVehId !== 'auto';
            const isDelayed = Boolean(order.isDelayed);

            return (
              <div
                key={order.id}
                className={`p-4 transition ${
                  isDelayed
                    ? 'bg-slate-50/90 opacity-75 dark:bg-slate-950/60'
                    : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900 dark:text-slate-100">{order.id}</span>
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                        {order.clientName}
                      </span>
                      {isDelayed ? (
                        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          Delayed / Held
                        </span>
                      ) : (
                        highRisk && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-800 dark:bg-rose-950/80 dark:text-rose-200">
                            SLA Risk
                          </span>
                        )
                      )}
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                        <MapPin className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400" />
                        {order.destinationZone}
                        {order.distanceKm ? ` (${order.distanceKm} km)` : ''}
                      </span>
                      <span className="font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {order.weightKg.toLocaleString()} kg
                      </span>
                    </div>
                  </div>

                  {/* Delay / Resume + Remove */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleDelayOrder(order.id)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                        isDelayed
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-amber-50 hover:text-amber-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-amber-950/40 dark:hover:text-amber-300'
                      }`}
                    >
                      {isDelayed ? (
                        <>
                          <PlayCircle className="h-3.5 w-3.5" />
                          Resume
                        </>
                      ) : (
                        <>
                          <PauseCircle className="h-3.5 w-3.5" />
                          Delay
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onRemoveOrder(order.id)}
                      aria-label={`Remove order ${order.id}`}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Multi-Day + Hours SLA Quick Stepper Controls */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
                  <div className="flex items-center gap-1.5 text-xs">
                    <Clock
                      className={`h-3.5 w-3.5 ${
                        highRisk ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    />
                    <span className="font-semibold text-slate-500 dark:text-slate-400">SLA Window:</span>
                    <span
                      className={`font-bold tabular-nums ${
                        highRisk
                          ? 'text-rose-700 dark:text-rose-300'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {formatSlaDuration(slaHours)}
                    </span>
                    {slaHours >= 24 && (
                      <span className="text-[11px] text-slate-400 dark:text-slate-500">
                        ({slaHours}h)
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {[
                      { label: '-1d', delta: -24 },
                      { label: '-1h', delta: -1 },
                      { label: '+1h', delta: 1 },
                      { label: '+1d', delta: 24 },
                    ].map(({ label, delta }) => (
                      <button
                        key={label}
                        type="button"
                        disabled={delta < 0 && slaHours <= 1}
                        onClick={() => onAdjustSlaHours(order.id, delta)}
                        aria-label={`Adjust ${order.id} SLA by ${label}`}
                        className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Inline Controls: Priority + Manual/Auto Vehicle Assignment */}
                <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 dark:border-slate-800/80">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Priority
                    </span>
                    <select
                      aria-label={`Priority for ${order.id}`}
                      value={order.priority}
                      onChange={(e) => onUpdatePriority(order.id, e.target.value)}
                      className={`rounded-full border px-2.5 py-1 text-xs font-semibold focus:outline-none cursor-pointer ${
                        PRIORITY_STYLES[order.priority] || PRIORITY_STYLES.Standard
                      }`}
                    >
                      <option value="Urgent">Urgent</option>
                      <option value="Standard">Standard</option>
                      <option value="Flexible">Flexible</option>
                    </select>
                  </div>

                  <div className="flex flex-1 items-center gap-2 sm:min-w-[230px]">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {isManual ? (
                        <Lock className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                      ) : (
                        <Sparkles className="h-3 w-3 text-indigo-600 dark:text-indigo-400" />
                      )}
                      Truck
                    </span>
                    <select
                      aria-label={`Assigned vehicle for ${order.id}`}
                      value={assignedVehId}
                      onChange={(e) => onUpdateAssignedVehicle(order.id, e.target.value)}
                      className={`w-full max-w-xs rounded-lg border px-2.5 py-1.5 text-xs font-semibold focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none cursor-pointer ${
                        isManual
                          ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200'
                          : 'border-slate-300 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <option value="auto">Auto (Optimizer Choice)</option>
                      {vehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.id} — {v.name} ({v.maxCapacityKg.toLocaleString()} kg
                          {v.status !== 'Available' ? ', In Transit' : ''})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* + Add Order Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add Pending Dispatch Order"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs dark:bg-black/70"
        >
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <PackagePlus className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Add New Dispatch Order
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close Add Order modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-5" noValidate>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="modal-order-id"
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Order ID
                  </label>
                  <input
                    id="modal-order-id"
                    type="text"
                    value={form.id}
                    onChange={(e) => handleFieldChange('id', e.target.value)}
                    placeholder="ORD-107"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="modal-order-client"
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Client Name
                  </label>
                  <input
                    id="modal-order-client"
                    type="text"
                    value={form.clientName}
                    onChange={(e) => handleFieldChange('clientName', e.target.value)}
                    placeholder="e.g. Kalyani Forge Ltd"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="modal-order-zone"
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Destination Zone
                  </label>
                  <input
                    id="modal-order-zone"
                    type="text"
                    list="industrial-zones-list"
                    value={form.destinationZone}
                    onChange={(e) => handleFieldChange('destinationZone', e.target.value)}
                    placeholder="e.g. Nagpur Hingna MIDC"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                  <datalist id="industrial-zones-list">
                    {INDUSTRIAL_ZONES.map((z) => (
                      <option key={z} value={z} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label
                    htmlFor="modal-order-distance"
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Route Distance (km, optional)
                  </label>
                  <input
                    id="modal-order-distance"
                    type="number"
                    min="1"
                    step="1"
                    value={form.distanceKm}
                    onChange={(e) => handleFieldChange('distanceKm', e.target.value)}
                    placeholder={
                      zonePreviewMeta
                        ? `Auto (~${zonePreviewMeta.distanceKm} km)`
                        : 'Auto (~120 km default)'
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="modal-order-weight"
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Load Weight (kg)
                  </label>
                  <input
                    id="modal-order-weight"
                    type="number"
                    min="1"
                    step="1"
                    value={form.weightKg}
                    onChange={(e) => handleFieldChange('weightKg', e.target.value)}
                    placeholder="1500"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="modal-order-priority"
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Priority Level
                  </label>
                  <select
                    id="modal-order-priority"
                    value={form.priority}
                    onChange={(e) => handleFieldChange('priority', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <option value="Urgent">Urgent</option>
                    <option value="Standard">Standard</option>
                    <option value="Flexible">Flexible</option>
                  </select>
                </div>

                {/* Multi-Day + Hours Delivery SLA Inputs */}
                <div className="sm:col-span-2">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Delivery SLA Deadline (Days + Hours)
                    </span>
                    <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      Total: {previewTotalSlaHours >= 1 ? `${formatSlaDuration(previewTotalSlaHours)} (${previewTotalSlaHours}h)` : 'Invalid'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="modal-order-days"
                        className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400"
                      >
                        Days
                      </label>
                      <input
                        id="modal-order-days"
                        type="number"
                        min="0"
                        step="1"
                        value={form.slaDays}
                        onChange={(e) => handleFieldChange('slaDays', e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="modal-order-hours"
                        className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400"
                      >
                        Hours
                      </label>
                      <input
                        id="modal-order-hours"
                        type="number"
                        min="0"
                        step="1"
                        value={form.slaHoursPart}
                        onChange={(e) => handleFieldChange('slaHoursPart', e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="modal-order-vehicle"
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Vehicle Assignment
                  </label>
                  <select
                    id="modal-order-vehicle"
                    value={form.assignedVehicleId}
                    onChange={(e) => handleFieldChange('assignedVehicleId', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <option value="auto">Auto (Optimizer Choice)</option>
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.id} — {v.name} ({v.maxCapacityKg.toLocaleString()} kg
                        {v.status !== 'Available' ? ', In Transit' : ''})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {errors.length > 0 && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                    <ul className="list-disc space-y-0.5 pl-4">
                      {errors.map((err, idx) => (
                        <li key={idx} className="font-medium">
                          {err}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                >
                  <PackagePlus className="h-3.5 w-3.5" />
                  Add Order to Queue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
