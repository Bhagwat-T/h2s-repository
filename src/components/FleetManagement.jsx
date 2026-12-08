import { useState } from 'react';
import { AlertCircle, PlusCircle, Trash2, Truck, X } from 'lucide-react';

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
  onAddVehicle,
  onToggleStatus,
  onRemoveVehicle,
}) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState({
    id: getNextVehicleId(vehicles),
    name: '',
    maxCapacityKg: '',
    fuelCostPerKm: '',
    status: 'Available',
  });
  const [errors, setErrors] = useState([]);

  const openModal = () => {
    setForm({
      id: getNextVehicleId(vehicles),
      name: '',
      maxCapacityKg: '',
      fuelCostPerKm: '',
      status: 'Available',
    });
    setErrors([]);
    setIsModalOpen(true);
  };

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
    setIsModalOpen(false);
    setErrors([]);
  };

  const availableCount = vehicles.filter((v) => v.status === 'Available').length;
  const totalAvailableCapacity = vehicles
    .filter((v) => v.status === 'Available')
    .reduce((s, v) => s + v.maxCapacityKg, 0);

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      {/* Panel Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Fleet Vehicles</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {availableCount} of {vehicles.length} available ({totalAvailableCapacity.toLocaleString()} kg total capacity)
          </p>
        </div>

        <button
          type="button"
          onClick={openModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 cursor-pointer"
        >
          <PlusCircle className="h-3.5 w-3.5" />
          + Add Vehicle
        </button>
      </div>

      {/* Fleet Roster List */}
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {vehicles.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No fleet vehicles configured. Click <strong>+ Add Vehicle</strong> or <strong>Load Demo Scenario</strong>.
          </div>
        ) : (
          vehicles.map((vehicle) => (
            <div
              key={vehicle.id}
              className="flex items-center justify-between gap-3 p-4 transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
            >
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 rounded-lg p-2 ${
                    vehicle.status === 'Available'
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  <Truck className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-slate-100">{vehicle.id}</span>
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      {vehicle.name}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      Max:{' '}
                      <strong className="text-slate-800 dark:text-slate-200">
                        {vehicle.maxCapacityKg.toLocaleString()} kg
                      </strong>
                    </span>
                    <span>
                      Fuel:{' '}
                      <strong className="text-slate-800 dark:text-slate-200">
                        ₹{vehicle.fuelCostPerKm}/km
                      </strong>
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
                      ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:hover:bg-emerald-900/70'
                      : 'bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {vehicle.status}
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveVehicle(vehicle.id)}
                  aria-label={`Remove vehicle ${vehicle.id}`}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* + Add Vehicle Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add Fleet Vehicle"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs dark:bg-black/70"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <PlusCircle className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Add Fleet Vehicle</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close Add Vehicle modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-5" noValidate>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="modal-veh-id"
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Vehicle ID
                  </label>
                  <input
                    id="modal-veh-id"
                    type="text"
                    value={form.id}
                    onChange={(e) => handleFieldChange('id', e.target.value)}
                    placeholder="TRK-04"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="modal-veh-name"
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Vehicle Type
                  </label>
                  <input
                    id="modal-veh-name"
                    type="text"
                    value={form.name}
                    onChange={(e) => handleFieldChange('name', e.target.value)}
                    placeholder="e.g. Pickup Van"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="modal-veh-cap"
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Max Capacity (kg)
                  </label>
                  <input
                    id="modal-veh-cap"
                    type="number"
                    min="1"
                    step="1"
                    value={form.maxCapacityKg}
                    onChange={(e) => handleFieldChange('maxCapacityKg', e.target.value)}
                    placeholder="2500"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="modal-veh-fuel"
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Fuel Cost (₹/km)
                  </label>
                  <input
                    id="modal-veh-fuel"
                    type="number"
                    min="1"
                    step="1"
                    value={form.fuelCostPerKm}
                    onChange={(e) => handleFieldChange('fuelCostPerKm', e.target.value)}
                    placeholder="28"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="modal-veh-status"
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Initial Status
                  </label>
                  <select
                    id="modal-veh-status"
                    value={form.status}
                    onChange={(e) => handleFieldChange('status', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <option value="Available">Available</option>
                    <option value="In Transit">In Transit</option>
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
                  <PlusCircle className="h-3.5 w-3.5" />
                  Add Vehicle
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
