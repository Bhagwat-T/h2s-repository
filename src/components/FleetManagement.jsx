import { useState } from 'react';
import { AlertCircle, PlusCircle, Trash2, Truck } from 'lucide-react';

function getNextVehicleId(vehicles) {
  let maxNum = 0;
  for (const v of vehicles) {
    const match = String(v.id).match(/(\d+)$/);
    if (match) {
      maxNum = Math.max(maxNum, Number(match[1]));
    }
  }
  return `TRK-${String(maxNum + 1).padStart(2, '0')}`;
}

export default function FleetManagement({
  vehicles,
  dispatchResult,
  onAddVehicle,
  onToggleStatus,
  onRemoveVehicle,
}) {
  const [form, setForm] = useState({
    id: getNextVehicleId(vehicles),
    name: '',
    maxCapacityKg: '',
    fuelCostPerKm: '',
    status: 'Available',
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
    const trimmedName = form.name.trim();
    const parsedCap = Number(form.maxCapacityKg);
    const parsedFuel = Number(form.fuelCostPerKm);

    if (!trimmedId) {
      validationErrors.push('Vehicle ID is required.');
    } else if (vehicles.some((v) => v.id.toUpperCase() === trimmedId)) {
      validationErrors.push(`Vehicle ID "${trimmedId}" already exists.`);
    }

    if (!trimmedName) {
      validationErrors.push('Vehicle Type / Name is required.');
    }

    if (!Number.isFinite(parsedCap) || parsedCap <= 0) {
      validationErrors.push('Max Capacity must be greater than 0 kg.');
    }

    if (!Number.isFinite(parsedFuel) || parsedFuel <= 0) {
      validationErrors.push('Fuel Cost/km must be greater than ₹0.');
    }

    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    const newVehicle = {
      id: trimmedId,
      name: trimmedName,
      maxCapacityKg: Math.round(parsedCap),
      fuelCostPerKm: Math.round(parsedFuel),
      status: form.status,
    };

    onAddVehicle(newVehicle);
    setForm({
      id: getNextVehicleId([...vehicles, newVehicle]),
      name: '',
      maxCapacityKg: '',
      fuelCostPerKm: '',
      status: 'Available',
    });
    setErrors([]);
  };

  const assignmentByVehicle = new Map();
  if (dispatchResult) {
    for (const a of dispatchResult.assignments) {
      assignmentByVehicle.set(a.vehicle.id, a);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Fleet Vehicles</h2>
          <p className="text-xs text-slate-500">
            {vehicles.filter((v) => v.status === 'Available').length} of {vehicles.length} trucks available
          </p>
        </div>
      </div>

      {/* Add Vehicle Form */}
      <form onSubmit={handleSubmit} className="border-b border-slate-200 bg-slate-50/70 p-4 sm:p-5" noValidate>
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
          <PlusCircle className="h-4 w-4 text-indigo-600" />
          Add Fleet Vehicle
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="veh-id" className="mb-1 block text-xs font-medium text-slate-700">
              Vehicle ID
            </label>
            <input
              id="veh-id"
              type="text"
              value={form.id}
              onChange={(e) => handleFieldChange('id', e.target.value)}
              placeholder="TRK-04"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="veh-name" className="mb-1 block text-xs font-medium text-slate-700">
              Vehicle Type
            </label>
            <input
              id="veh-name"
              type="text"
              value={form.name}
              onChange={(e) => handleFieldChange('name', e.target.value)}
              placeholder="e.g. Pickup Van"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="veh-cap" className="mb-1 block text-xs font-medium text-slate-700">
              Max Capacity (kg)
            </label>
            <input
              id="veh-cap"
              type="number"
              min="1"
              step="1"
              value={form.maxCapacityKg}
              onChange={(e) => handleFieldChange('maxCapacityKg', e.target.value)}
              placeholder="2500"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="veh-fuel" className="mb-1 block text-xs font-medium text-slate-700">
              Fuel Cost (₹/km)
            </label>
            <input
              id="veh-fuel"
              type="number"
              min="1"
              step="1"
              value={form.fuelCostPerKm}
              onChange={(e) => handleFieldChange('fuelCostPerKm', e.target.value)}
              placeholder="28"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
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
            <PlusCircle className="h-3.5 w-3.5" />
            Add Vehicle
          </button>
        </div>
      </form>

      {/* Fleet List with Live Capacity Bars */}
      <div className="divide-y divide-slate-100">
        {vehicles.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            No fleet vehicles configured. Add a vehicle above or load the demo scenario.
          </div>
        ) : (
          vehicles.map((vehicle) => {
            const assignment = assignmentByVehicle.get(vehicle.id);
            const utilPct = assignment ? assignment.utilizationPct : 0;
            const barColor =
              utilPct >= 85
                ? 'bg-amber-500'
                : utilPct >= 60
                ? 'bg-emerald-500'
                : utilPct > 0
                ? 'bg-amber-400'
                : 'bg-slate-200';

            return (
              <div key={vehicle.id} className="p-4 transition hover:bg-slate-50/70">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 rounded-lg p-2 ${
                        vehicle.status === 'Available'
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <Truck className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900">{vehicle.id}</span>
                        <span className="text-sm font-medium text-slate-700">{vehicle.name}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span>
                          Max: <strong className="text-slate-700">{vehicle.maxCapacityKg.toLocaleString()} kg</strong>
                        </span>
                        <span>
                          Fuel: <strong className="text-slate-700">₹{vehicle.fuelCostPerKm}/km</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleStatus(vehicle.id)}
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                        vehicle.status === 'Available'
                          ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                          : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                      }`}
                    >
                      {vehicle.status}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveVehicle(vehicle.id)}
                      aria-label={`Remove vehicle ${vehicle.id}`}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Per-vehicle capacity progress bar */}
                <div className="mt-3">
                  <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-500">
                    <span>
                      {assignment
                        ? `Loaded: ${assignment.usedWeightKg.toLocaleString()} / ${vehicle.maxCapacityKg.toLocaleString()} kg (${assignment.orders.length} ${assignment.orders.length === 1 ? 'order' : 'orders'})`
                        : vehicle.status === 'Available'
                        ? 'Standby — 0 kg loaded'
                        : 'Currently In Transit'}
                    </span>
                    <span className="font-semibold text-slate-700">{utilPct}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                      style={{ width: `${Math.min(100, utilPct)}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
