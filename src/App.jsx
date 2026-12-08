import { useEffect, useState } from 'react';
import {
  Boxes,
  ExternalLink,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  Truck,
  Wrench,
} from 'lucide-react';
import { INITIAL_ORDERS, INITIAL_VEHICLES } from './data/sampleData.js';
import { runDispatchOptimization } from './utils/dispatchOptimizer.js';
import OrderManagement from './components/OrderManagement.jsx';
import FleetManagement from './components/FleetManagement.jsx';
import DispatchResults from './components/DispatchResults.jsx';

const STORAGE_KEYS = {
  orders: 'logipulse_orders_v1',
  vehicles: 'logipulse_vehicles_v1',
  consolidate: 'logipulse_consolidate_v1',
  latestDispatch: 'logipulse_latest_dispatch',
  theme: 'logipulse_theme',
};

function normalizeOrders(list) {
  if (!Array.isArray(list)) return INITIAL_ORDERS;
  return list.map((o) => ({
    ...o,
    slaHours: Math.max(1, Math.round(Number(o.slaHours ?? o.deadlineHours ?? 24) || 1)),
    assignedVehicleId: o.assignedVehicleId || 'auto',
    isDelayed: Boolean(o.isDelayed),
  }));
}

function loadSavedState(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function loadSavedTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

function getInitialTab() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'dispatch') return 'dispatch';
  } catch {
    // Ignore URL errors
  }
  return 'setup';
}

export default function App() {
  const [activeTab, setActiveTab] = useState(getInitialTab);
  const [theme, setTheme] = useState(loadSavedTheme);
  const [orders, setOrders] = useState(() =>
    normalizeOrders(loadSavedState(STORAGE_KEYS.orders, INITIAL_ORDERS))
  );
  const [vehicles, setVehicles] = useState(() =>
    loadSavedState(STORAGE_KEYS.vehicles, INITIAL_VEHICLES)
  );
  const [consolidateCorridors, setConsolidateCorridors] = useState(() =>
    loadSavedState(STORAGE_KEYS.consolidate, true)
  );
  const [dispatchResult, setDispatchResult] = useState(() =>
    loadSavedState(STORAGE_KEYS.latestDispatch, null)
  );
  const [statusBanner, setStatusBanner] = useState(null);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(orders));
    } catch {
      // Ignore storage errors
    }
  }, [orders]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.vehicles, JSON.stringify(vehicles));
    } catch {
      // Ignore storage errors
    }
  }, [vehicles]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.consolidate, JSON.stringify(consolidateCorridors));
    } catch {
      // Ignore storage errors
    }
  }, [consolidateCorridors]);

  useEffect(() => {
    try {
      if (dispatchResult) {
        localStorage.setItem(STORAGE_KEYS.latestDispatch, JSON.stringify(dispatchResult));
      } else {
        localStorage.removeItem(STORAGE_KEYS.latestDispatch);
      }
    } catch {
      // Ignore storage errors
    }
  }, [dispatchResult]);

  // Cross-tab live synchronization via localStorage 'storage' events
  useEffect(() => {
    const handleStorageSync = (event) => {
      if (!event.key) return;
      try {
        if (event.key === STORAGE_KEYS.latestDispatch) {
          setDispatchResult(event.newValue ? JSON.parse(event.newValue) : null);
        } else if (event.key === STORAGE_KEYS.orders && event.newValue) {
          setOrders(normalizeOrders(JSON.parse(event.newValue)));
        } else if (event.key === STORAGE_KEYS.vehicles && event.newValue) {
          setVehicles(JSON.parse(event.newValue));
        } else if (event.key === STORAGE_KEYS.consolidate && event.newValue) {
          setConsolidateCorridors(JSON.parse(event.newValue));
        } else if (event.key === STORAGE_KEYS.theme && event.newValue) {
          if (event.newValue === 'dark' || event.newValue === 'light') {
            setTheme(event.newValue);
          }
        }
      } catch {
        // Ignore malformed storage payloads
      }
    };

    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, []);

  const notify = (message) => {
    setStatusBanner(message);
  };

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleRunOptimizer = () => {
    const result = runDispatchOptimization(orders, vehicles, { consolidateCorridors });
    setDispatchResult(result);
    try {
      localStorage.setItem(STORAGE_KEYS.latestDispatch, JSON.stringify(result));
    } catch {
      // Ignore storage errors
    }
    setActiveTab('dispatch');
    notify(
      `Optimization snapshot saved: ${result.kpis.totalAssignedOrders} of ${result.kpis.totalOrders} orders packed at ${result.kpis.fleetUtilizationPct}% utilization.`
    );
  };

  const handleOpenInNewTab = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'dispatch');
    window.open(url.toString(), '_blank', 'noopener');
  };

  const handleLoadDemoScenario = () => {
    setOrders(INITIAL_ORDERS);
    setVehicles(INITIAL_VEHICLES);
    setConsolidateCorridors(true);
    setDispatchResult(null);
    setActiveTab('setup');
    notify('Demo scenario restored: 6 industrial orders across MIDC zones & 3 fleet vehicles.');
  };

  const handleResetData = () => {
    setOrders([]);
    setVehicles(INITIAL_VEHICLES);
    setDispatchResult(null);
    setActiveTab('setup');
    notify('Data reset: order queue and optimization snapshot cleared.');
  };

  const handleAddOrder = (newOrder) => {
    setOrders((prev) => [...prev, newOrder]);
    notify(`Added ${newOrder.id} (${newOrder.weightKg.toLocaleString()} kg → ${newOrder.destinationZone}).`);
  };

  const handleUpdatePriority = (orderId, newPriority) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, priority: newPriority } : o))
    );
  };

  const handleUpdateAssignedVehicle = (orderId, vehicleId) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, assignedVehicleId: vehicleId } : o))
    );
  };

  const handleAdjustSlaHours = (orderId, deltaHours) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const current = Math.max(1, Number(o.slaHours ?? o.deadlineHours ?? 12));
        return { ...o, slaHours: Math.max(1, current + deltaHours) };
      })
    );
  };

  const handleToggleDelayOrder = (orderId) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, isDelayed: !o.isDelayed } : o))
    );
  };

  const handleRemoveOrder = (orderId) => {
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
  };

  const handleAddVehicle = (newVehicle) => {
    setVehicles((prev) => [...prev, newVehicle]);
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
  };

  const handleRemoveVehicle = (vehicleId) => {
    setVehicles((prev) => prev.filter((v) => v.id !== vehicleId));
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          {/* Brand Title */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs dark:bg-indigo-600">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl dark:text-slate-100">
                  LogiPulse
                </h1>
                <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                  Industries
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Smart Industrial Dispatch &amp; Fleet Optimizer
              </p>
            </div>
          </div>

          {/* Two Persistent In-App Tabs */}
          <nav
            aria-label="Workspace Views"
            className="flex items-center rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-950"
          >
            <button
              type="button"
              onClick={() => setActiveTab('setup')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                activeTab === 'setup'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Orders &amp; Fleet Setup
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('dispatch')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                activeTab === 'dispatch'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <span>Optimized Dispatch &amp; Alerts</span>
              {dispatchResult && (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                  Ready
                </span>
              )}
            </button>
          </nav>

          {/* Right-side Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLoadDemoScenario}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Boxes className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              Load Demo Scenario
            </button>

            <button
              type="button"
              onClick={handleResetData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-rose-950/50 dark:hover:text-rose-300 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Data
            </button>

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white p-2 text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Optional Feedback Banner */}
        {statusBanner && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-medium text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-200">
            <div className="flex items-center gap-2">
              <Wrench className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>{statusBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="text-indigo-700 underline hover:text-indigo-900 dark:text-indigo-300 dark:hover:text-indigo-100 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: Orders & Fleet Setup (Clean setup-only workspace) */}
        {activeTab === 'setup' && (
          <div className="space-y-6">
            {/* Optimizer Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consolidateCorridors}
                  onChange={(e) => setConsolidateCorridors(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
                <span>
                  Corridor Consolidation{' '}
                  <span className="font-normal text-slate-500 dark:text-slate-400">
                    (group adjacent industrial belts like Chakan + Talegaon)
                  </span>
                </span>
              </label>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleOpenInNewTab}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <span>Open Results in New Tab</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={handleRunOptimizer}
                  disabled={orders.length === 0}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  Run Smart Dispatch Optimizer
                </button>
              </div>
            </div>

            {/* Side-by-side Orders & Fleet Setup Panels */}
            <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <OrderManagement
                  orders={orders}
                  vehicles={vehicles}
                  onAddOrder={handleAddOrder}
                  onUpdatePriority={handleUpdatePriority}
                  onUpdateAssignedVehicle={handleUpdateAssignedVehicle}
                  onAdjustSlaHours={handleAdjustSlaHours}
                  onToggleDelayOrder={handleToggleDelayOrder}
                  onRemoveOrder={handleRemoveOrder}
                />
              </div>
              <div className="lg:col-span-5">
                <FleetManagement
                  vehicles={vehicles}
                  onAddVehicle={handleAddVehicle}
                  onToggleStatus={handleToggleVehicleStatus}
                  onRemoveVehicle={handleRemoveVehicle}
                />
              </div>
            </section>
          </div>
        )}

        {/* TAB 2 / ?view=dispatch: Optimized Dispatch & Alerts */}
        {activeTab === 'dispatch' && (
          <DispatchResults
            dispatchResult={dispatchResult}
            hasPendingOrders={orders.length > 0}
            onRunOptimizer={handleRunOptimizer}
            onSwitchToSetup={() => setActiveTab('setup')}
          />
        )}
      </main>
    </div>
  );
}
