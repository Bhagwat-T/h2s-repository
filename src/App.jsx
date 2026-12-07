import { useEffect, useState } from 'react';
import { Boxes, RotateCcw, Sparkles, Truck, Wrench } from 'lucide-react';
import { INITIAL_ORDERS, INITIAL_VEHICLES } from './data/sampleData.js';
import { runDispatchOptimization } from './utils/dispatchOptimizer.js';
import KpiDashboard from './components/KpiDashboard.jsx';
import OrderManagement from './components/OrderManagement.jsx';
import FleetManagement from './components/FleetManagement.jsx';
import DispatchResults from './components/DispatchResults.jsx';

const STORAGE_KEYS = {
  orders: 'logipulse_orders_v1',
  vehicles: 'logipulse_vehicles_v1',
  consolidate: 'logipulse_consolidate_v1',
};

function loadSavedState(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export default function App() {
  const [orders, setOrders] = useState(() => loadSavedState(STORAGE_KEYS.orders, INITIAL_ORDERS));
  const [vehicles, setVehicles] = useState(() => loadSavedState(STORAGE_KEYS.vehicles, INITIAL_VEHICLES));
  const [consolidateCorridors, setConsolidateCorridors] = useState(() =>
    loadSavedState(STORAGE_KEYS.consolidate, true)
  );
  const [dispatchResult, setDispatchResult] = useState(null);
  const [statusBanner, setStatusBanner] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(orders));
    } catch {
      // Ignore storage quota errors
    }
  }, [orders]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.vehicles, JSON.stringify(vehicles));
    } catch {
      // Ignore storage quota errors
    }
  }, [vehicles]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.consolidate, JSON.stringify(consolidateCorridors));
    } catch {
      // Ignore storage quota errors
    }
  }, [consolidateCorridors]);

  const notify = (message) => {
    setStatusBanner(message);
  };

  const handleRunOptimizer = () => {
    const result = runDispatchOptimization(orders, vehicles, { consolidateCorridors });
    setDispatchResult(result);
    notify(
      `Optimization complete: ${result.kpis.totalAssignedOrders} of ${result.kpis.totalOrders} orders packed at ${result.kpis.fleetUtilizationPct}% utilization.`
    );
  };

  const handleLoadDemoScenario = () => {
    setOrders(INITIAL_ORDERS);
    setVehicles(INITIAL_VEHICLES);
    setConsolidateCorridors(true);
    setDispatchResult(null);
    notify('Demo scenario restored: 6 industrial orders across MIDC zones & 3 fleet vehicles.');
  };

  const handleReset = () => {
    setOrders([]);
    setVehicles(INITIAL_VEHICLES);
    setDispatchResult(null);
    notify('Queue cleared and dispatch plan reset. Add new orders or click Load Demo Scenario.');
  };

  const handleAddOrder = (newOrder) => {
    setOrders((prev) => [...prev, newOrder]);
    setDispatchResult(null);
    notify(`Added ${newOrder.id} (${newOrder.weightKg.toLocaleString()} kg → ${newOrder.destinationZone}).`);
  };

  const handleUpdatePriority = (orderId, newPriority) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, priority: newPriority } : o))
    );
    setDispatchResult(null);
  };

  const handleRemoveOrder = (orderId) => {
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    setDispatchResult(null);
  };

  const handleAddVehicle = (newVehicle) => {
    setVehicles((prev) => [...prev, newVehicle]);
    setDispatchResult(null);
    notify(`Added vehicle ${newVehicle.id} (${newVehicle.name}, ${newVehicle.maxCapacityKg.toLocaleString()} kg).`);
  };

  const handleToggleVehicleStatus = (vehicleId) => {
    setVehicles((prev) =>
      prev.map((v) =>
        v.id === vehicleId
          ? { ...v, status: v.status === 'Available' ? 'In Transit' : 'Available' }
          : v
      )
    );
    setDispatchResult(null);
  };

  const handleRemoveVehicle = (vehicleId) => {
    setVehicles((prev) => prev.filter((v) => v.id !== vehicleId));
    setDispatchResult(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Industrial Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
                  LogiPulse
                </h1>
                <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-indigo-700">
                  Industries
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Smart Industrial Dispatch &amp; Fleet Optimizer
              </p>
            </div>
          </div>

          {/* Primary Toolbar Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <label className="mr-1 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={consolidateCorridors}
                onChange={(e) => {
                  setConsolidateCorridors(e.target.checked);
                  setDispatchResult(null);
                }}
                className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Corridor Consolidation</span>
            </label>

            <button
              type="button"
              onClick={handleLoadDemoScenario}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
            >
              <Boxes className="h-3.5 w-3.5 text-indigo-600" />
              Load Demo Scenario
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>

            <button
              type="button"
              onClick={handleRunOptimizer}
              disabled={orders.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Run Smart Dispatch Optimizer
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Status Banner */}
        {statusBanner && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-medium text-indigo-900">
            <div className="flex items-center gap-2">
              <Wrench className="h-3.5 w-3.5 text-indigo-600" />
              <span>{statusBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="text-indigo-700 underline hover:text-indigo-900 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Live Analytics & KPI Dashboard */}
        <KpiDashboard orders={orders} vehicles={vehicles} dispatchResult={dispatchResult} />

        {/* Optimization Results & Reasoning */}
        <DispatchResults dispatchResult={dispatchResult} onRunOptimizer={handleRunOptimizer} />

        {/* Interactive Order & Fleet Management */}
        <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="xl:col-span-7">
            <OrderManagement
              orders={orders}
              vehicles={vehicles}
              onAddOrder={handleAddOrder}
              onUpdatePriority={handleUpdatePriority}
              onRemoveOrder={handleRemoveOrder}
            />
          </div>
          <div className="xl:col-span-5">
            <FleetManagement
              vehicles={vehicles}
              dispatchResult={dispatchResult}
              onAddVehicle={handleAddVehicle}
              onToggleStatus={handleToggleVehicleStatus}
              onRemoveVehicle={handleRemoveVehicle}
            />
          </div>
        </section>
      </main>
    </div>
  );
}
