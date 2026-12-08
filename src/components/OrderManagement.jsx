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
  Urgent: 'bg-red-500/10 text-[#EF4444] border-red-500/20',
  Standard: 'bg-amber-500/10 text-[#F59E0B] border-amber-500/20',
  Flexible: 'bg-emerald-500/10 text-[#10B981] border-emerald-500/20',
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
    <div className="rounded-xl border border-[#E2E8F0] bg-white shadow-xs dark:border-[#1E293B] dark:bg-[#111827]">
      {/* Panel Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-6 py-5 dark:border-[#1E293B]">
        <div>
          <h2 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
            Pending Industrial Orders
          </h2>
          <p className="mt-0.5 text-xs tabular-nums text-[#475569] dark:text-[#94A3B8]">
            {activeOrders.length} active ({totalPendingKg.toLocaleString()} kg)
            {delayedCount > 0 ? ` · ${delayedCount} delayed` : ''} · Largest available truck:{' '}
            <span className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              {maxAvailableCapacity > 0 ? `${maxAvailableCapacity.toLocaleString()} kg` : 'None available'}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={openModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] cursor-pointer"
        >
          <PackagePlus className="h-3.5 w-3.5" />
          + Add Order
        </button>
      </div>

      {/* Orders List */}
      {orders.length === 0 ? (
        <div className="p-10 text-center text-sm text-[#475569] dark:text-[#94A3B8]">
          No pending orders in queue. Click <strong>+ Add Order</strong> or <strong>Load Demo Scenario</strong>.
        </div>
      ) : (
        <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
          {orders.map((order) => {
            const slaHours = getOrderSlaHours(order);
            const highRisk = !order.isDelayed && isHighDelayRisk(order);
            const assignedVehId = order.assignedVehicleId || 'auto';
            const isManual = assignedVehId !== 'auto';
            const isDelayed = Boolean(order.isDelayed);

            return (
              <div
                key={order.id}
                className={`p-5 transition ${
                  isDelayed
                    ? 'bg-[#F8FAFC]/70 opacity-75 dark:bg-[#0B0F17]/60'
                    : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">{order.id}</span>
                      <span className="text-sm font-medium text-[#475569] dark:text-[#94A3B8]">
                        {order.clientName}
                      </span>
                      {isDelayed ? (
                        <span className="rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#F59E0B]">
                          Delayed / Held
                        </span>
                      ) : (
                        highRisk && (
                          <span className="rounded-full bg-red-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#EF4444]">
                            SLA Risk
                          </span>
                        )
                      )}
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569] dark:text-[#94A3B8]">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                        <MapPin className="h-3.5 w-3.5 text-[#3B82F6]" />
                        {order.destinationZone}
                        {order.distanceKm ? (
                          <span className="tabular-nums text-[#475569] dark:text-[#94A3B8]">
                            ({order.distanceKm} km)
                          </span>
                        ) : null}
                      </span>
                      <span className="font-bold tabular-nums text-[#0F172A] dark:text-[#F8FAFC]">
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
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-[#10B981] hover:bg-emerald-500/15'
                          : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-amber-500/30 hover:bg-amber-500/10 hover:text-[#F59E0B] dark:border-[#1E293B] dark:bg-[#0B0F17] dark:text-[#94A3B8] dark:hover:text-[#F59E0B]'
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
                      className="rounded-lg p-1.5 text-[#94A3B8] transition hover:bg-red-500/10 hover:text-[#EF4444] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Multi-Day + Hours SLA Quick Stepper Controls */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 dark:border-[#1E293B] dark:bg-[#0B0F17]">
                  <div className="flex items-center gap-1.5 text-xs">
                    <Clock
                      className={`h-3.5 w-3.5 ${
                        highRisk ? 'text-[#EF4444]' : 'text-[#475569] dark:text-[#94A3B8]'
                      }`}
                    />
                    <span className="font-medium text-[#475569] dark:text-[#94A3B8]">SLA Window:</span>
                    <span
                      className={`font-bold tabular-nums ${
                        highRisk ? 'text-[#EF4444]' : 'text-[#0F172A] dark:text-[#F8FAFC]'
                      }`}
                    >
                      {formatSlaDuration(slaHours)}
                    </span>
                    {slaHours >= 24 && (
                      <span className="tabular-nums text-[11px] text-[#94A3B8]">({slaHours}h)</span>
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
                        className="rounded-md border border-[#E2E8F0] bg-white px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#0F172A] transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Inline Controls: Priority + Manual/Auto Vehicle Assignment */}
                <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[#E2E8F0] pt-3 dark:border-[#1E293B]">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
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
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
                      {isManual ? (
                        <Lock className="h-3 w-3 text-[#F59E0B]" />
                      ) : (
                        <Sparkles className="h-3 w-3 text-[#3B82F6]" />
                      )}
                      Truck
                    </span>
                    <select
                      aria-label={`Assigned vehicle for ${order.id}`}
                      value={assignedVehId}
                      onChange={(e) => onUpdateAssignedVehicle(order.id, e.target.value)}
                      className={`w-full max-w-xs rounded-lg border px-2.5 py-1.5 text-xs font-semibold focus:border-[#3B82F6] focus:ring-2 focus:ring-blue-500/20 focus:outline-none cursor-pointer ${
                        isManual
                          ? 'border-amber-500/30 bg-amber-500/10 text-[#B45309] dark:text-[#FBBF24]'
                          : 'border-[#E2E8F0] bg-white text-[#0F172A] dark:border-[#1E293B] dark:bg-[#0B0F17] dark:text-[#F8FAFC]'
                      }`}
                    >
                      <option value="auto">Auto (Optimizer Choice)</option>
                      {vehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.id} — {v.name} ({v.maxCapacityKg.toLocaleString()} kg
                          {v.status !== 'Available' ? `, ${v.status}` : ''})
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-xl dark:border-[#1E293B] dark:bg-[#111827]">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4 dark:border-[#1E293B]">
              <div className="flex items-center gap-2">
                <PackagePlus className="h-5 w-5 text-[#3B82F6]" />
                <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  Add New Dispatch Order
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close Add Order modal"
                className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-slate-100 hover:text-[#0F172A] dark:hover:bg-slate-800 dark:hover:text-[#F8FAFC] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6" noValidate>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="modal-order-id"
                    className="mb-1 block text-xs font-medium text-[#475569] dark:text-[#94A3B8]"
                  >
                    Order ID
                  </label>
                  <input
                    id="modal-order-id"
                    type="text"
                    value={form.id}
                    onChange={(e) => handleFieldChange('id', e.target.value)}
                    placeholder="ORD-107"
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-[#1E293B] dark:bg-[#0B0F17] dark:text-[#F8FAFC]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="modal-order-client"
                    className="mb-1 block text-xs font-medium text-[#475569] dark:text-[#94A3B8]"
                  >
                    Client Name
                  </label>
                  <input
                    id="modal-order-client"
                    type="text"
                    value={form.clientName}
                    onChange={(e) => handleFieldChange('clientName', e.target.value)}
                    placeholder="e.g. Kalyani Forge Ltd"
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-[#1E293B] dark:bg-[#0B0F17] dark:text-[#F8FAFC]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="modal-order-zone"
                    className="mb-1 block text-xs font-medium text-[#475569] dark:text-[#94A3B8]"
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
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-[#1E293B] dark:bg-[#0B0F17] dark:text-[#F8FAFC]"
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
                    className="mb-1 block text-xs font-medium text-[#475569] dark:text-[#94A3B8]"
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
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm tabular-nums text-[#0F172A] focus:border-[#3B82F6] focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-[#1E293B] dark:bg-[#0B0F17] dark:text-[#F8FAFC]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="modal-order-weight"
                    className="mb-1 block text-xs font-medium text-[#475569] dark:text-[#94A3B8]"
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
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm tabular-nums text-[#0F172A] focus:border-[#3B82F6] focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-[#1E293B] dark:bg-[#0B0F17] dark:text-[#F8FAFC]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="modal-order-priority"
                    className="mb-1 block text-xs font-medium text-[#475569] dark:text-[#94A3B8]"
                  >
                    Priority Level
                  </label>
                  <select
                    id="modal-order-priority"
                    value={form.priority}
                    onChange={(e) => handleFieldChange('priority', e.target.value)}
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-[#1E293B] dark:bg-[#0B0F17] dark:text-[#F8FAFC]"
                  >
                    <option value="Urgent">Urgent</option>
                    <option value="Standard">Standard</option>
                    <option value="Flexible">Flexible</option>
                  </select>
                </div>

                {/* Multi-Day + Hours Delivery SLA Inputs */}
                <div className="sm:col-span-2">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                      Delivery SLA Deadline (Days + Hours)
                    </span>
                    <span className="text-xs font-semibold tabular-nums text-[#3B82F6]">
                      Total:{' '}
                      {previewTotalSlaHours >= 1
                        ? `${formatSlaDuration(previewTotalSlaHours)} (${previewTotalSlaHours}h)`
                        : 'Invalid'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="modal-order-days"
                        className="mb-1 block text-[11px] text-[#94A3B8]"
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
                        className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm tabular-nums text-[#0F172A] focus:border-[#3B82F6] focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-[#1E293B] dark:bg-[#0B0F17] dark:text-[#F8FAFC]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="modal-order-hours"
                        className="mb-1 block text-[11px] text-[#94A3B8]"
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
                        className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm tabular-nums text-[#0F172A] focus:border-[#3B82F6] focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-[#1E293B] dark:bg-[#0B0F17] dark:text-[#F8FAFC]"
                      />
                    </div>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="modal-order-vehicle"
                    className="mb-1 block text-xs font-medium text-[#475569] dark:text-[#94A3B8]"
                  >
                    Vehicle Assignment
                  </label>
                  <select
                    id="modal-order-vehicle"
                    value={form.assignedVehicleId}
                    onChange={(e) => handleFieldChange('assignedVehicleId', e.target.value)}
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-[#1E293B] dark:bg-[#0B0F17] dark:text-[#F8FAFC]"
                  >
                    <option value="auto">Auto (Optimizer Choice)</option>
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.id} — {v.name} ({v.maxCapacityKg.toLocaleString()} kg
                        {v.status !== 'Available' ? `, ${v.status}` : ''})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {errors.length > 0 && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-xs text-[#EF4444]"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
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

              <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] pt-4 dark:border-[#1E293B]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#475569] hover:bg-slate-50 dark:border-[#1E293B] dark:bg-[#0B0F17] dark:text-[#94A3B8] dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] cursor-pointer"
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
