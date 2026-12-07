import { useMemo, useState } from 'react';
import { AlertCircle, Clock, PackagePlus, Trash2 } from 'lucide-react';
import { INDUSTRIAL_ZONES } from '../data/sampleData.js';
import { isHighDelayRisk } from '../utils/dispatchOptimizer.js';

const PRIORITY_STYLES = {
  Urgent: 'bg-rose-100 text-rose-800 border-rose-200',
  Standard: 'bg-amber-100 text-amber-800 border-amber-200',
  Flexible: 'bg-emerald-100 text-emerald-800 border-emerald-200',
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

export default function OrderManagement({ orders, vehicles, onAddOrder, onUpdatePriority, onRemoveOrder }) {
  const availableVehicles = useMemo(
    () => vehicles.filter((v) => v.status === 'Available'),
    [vehicles]
  );

  const maxAvailableCapacity = useMemo(() => {
    if (availableVehicles.length === 0) return 0;
    return Math.max(...availableVehicles.map((v) => v.maxCapacityKg));
  }, [availableVehicles]);

  const [form, setForm] = useState({
    id: getNextOrderId(orders),
    clientName: '',
    destinationZone: '',
    weightKg: '',
    priority: 'Standard',
    deadlineHours: '12',
  });
  const [errors, setErrors] = useState([]);

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors.length > 0) setErrors([]);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = [];

    const trimmedId = form.id.trim().toUpperCase();
    const trimmedClient = form.clientName.trim();
    const trimmedZone = form.destinationZone.trim();
    const parsedWeight = Number(form.weightKg);
    const parsedDeadline = Number(form.deadlineHours);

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
    } else if (availableVehicles.length === 0) {
      validationErrors.push(
        'No fleet vehicles are currently Available. Mark a vehicle Available or add a new truck before dispatching.'
      );
    } else if (parsedWeight > maxAvailableCapacity) {
      validationErrors.push(
        `Order weight (${parsedWeight.toLocaleString()} kg) exceeds the largest available truck (${maxAvailableCapacity.toLocaleString()} kg). Split the load or add a heavier truck.`
      );
    }

    if (!Number.isFinite(parsedDeadline) || parsedDeadline <= 0) {
      validationErrors.push('Deadline Window must be at least 1 hour.');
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
      deadlineHours: Math.round(parsedDeadline),
    };

    onAddOrder(newOrder);
    setForm({
      id: getNextOrderId([...orders, newOrder]),
      clientName: '',
      destinationZone: '',
      weightKg: '',
      priority: 'Standard',
      deadlineHours: '12',
    });
    setErrors([]);
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Pending Industrial Orders</h2>
          <p className="text-xs text-slate-500">
            {orders.length} {orders.length === 1 ? 'order' : 'orders'} queued · Largest available truck:{' '}
            <span className="font-semibold text-slate-700">
              {maxAvailableCapacity > 0 ? `${maxAvailableCapacity.toLocaleString()} kg` : 'None available'}
            </span>
          </p>
        </div>
      </div>

      {/* Add New Order Form */}
      <form onSubmit={handleSubmit} className="border-b border-slate-200 bg-slate-50/70 p-4 sm:p-5" noValidate>
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
          <PackagePlus className="h-4 w-4 text-indigo-600" />
          Add New Dispatch Order
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label htmlFor="order-id" className="mb-1 block text-xs font-medium text-slate-700">
              Order ID
            </label>
            <input
              id="order-id"
              type="text"
              value={form.id}
              onChange={(e) => handleFieldChange('id', e.target.value)}
              placeholder="ORD-107"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="order-client" className="mb-1 block text-xs font-medium text-slate-700">
              Client Name
            </label>
            <input
              id="order-client"
              type="text"
              value={form.clientName}
              onChange={(e) => handleFieldChange('clientName', e.target.value)}
              placeholder="e.g. Kalyani Forge Ltd"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="order-zone" className="mb-1 block text-xs font-medium text-slate-700">
              Destination Zone
            </label>
            <input
              id="order-zone"
              type="text"
              list="industrial-zones-list"
              value={form.destinationZone}
              onChange={(e) => handleFieldChange('destinationZone', e.target.value)}
              placeholder="e.g. Pune Chakan MIDC"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
            <datalist id="industrial-zones-list">
              {INDUSTRIAL_ZONES.map((z) => (
                <option key={z} value={z} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="order-weight" className="mb-1 block text-xs font-medium text-slate-700">
              Weight (kg)
            </label>
            <input
              id="order-weight"
              type="number"
              min="1"
              step="1"
              value={form.weightKg}
              onChange={(e) => handleFieldChange('weightKg', e.target.value)}
              placeholder="1500"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="order-priority" className="mb-1 block text-xs font-medium text-slate-700">
                Priority
              </label>
              <select
                id="order-priority"
                value={form.priority}
                onChange={(e) => handleFieldChange('priority', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              >
                <option value="Urgent">Urgent</option>
                <option value="Standard">Standard</option>
                <option value="Flexible">Flexible</option>
              </select>
            </div>

            <div>
              <label htmlFor="order-deadline" className="mb-1 block text-xs font-medium text-slate-700">
                SLA (hrs)
              </label>
              <input
                id="order-deadline"
                type="number"
                min="1"
                step="1"
                value={form.deadlineHours}
                onChange={(e) => handleFieldChange('deadlineHours', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {errors.length > 0 && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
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

        <div className="mt-3 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 focus:ring-2 focus:ring-slate-900/30 focus:outline-none cursor-pointer"
          >
            <PackagePlus className="h-3.5 w-3.5" />
            Add Order to Queue
          </button>
        </div>
      </form>

      {/* Orders List */}
      {orders.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">
          No pending orders in queue. Add an order above or click <strong>Load Demo Scenario</strong>.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Destination Zone</th>
                <th className="px-4 py-3">Weight</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Deadline</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((order) => {
                const highRisk = isHighDelayRisk(order);
                return (
                  <tr key={order.id} className="transition hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{order.id}</div>
                      <div className="text-xs text-slate-500">{order.clientName}</div>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-700">{order.destinationZone}</td>
                    <td className="px-4 py-3 tabular-nums font-semibold text-slate-900">
                      {order.weightKg.toLocaleString()} kg
                    </td>
                    <td className="px-4 py-3">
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
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <Clock className={`h-3.5 w-3.5 ${highRisk ? 'text-rose-600' : 'text-slate-400'}`} />
                        <span className={`font-medium ${highRisk ? 'text-rose-700' : 'text-slate-700'}`}>
                          {order.deadlineHours}h
                        </span>
                        {highRisk && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-800">
                            SLA Risk
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onRemoveOrder(order.id)}
                        aria-label={`Remove order ${order.id}`}
                        className="inline-flex items-center rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
