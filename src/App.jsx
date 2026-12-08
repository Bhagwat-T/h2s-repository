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
import { resolveHighwayNode } from './utils/routeTelemetry.js';
import OrderManagement from './components/OrderManagement.jsx';
import FleetManagement from './components/FleetManagement.jsx';
import DispatchResults from './components/DispatchResults.jsx';
import ActiveFleetTab from './components/ActiveFleetTab.jsx';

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
    isDelivered: Boolean(o.isDelivered),
  }));
}

function normalizeVehicles(list) {
  if (!Array.isArray(list)) return INITIAL_VEHICLES;
  return list.map((v) => ({
    ...v,
    status: v.status || 'Available',
    activeDestination: v.activeDestination || 'Pune Chakan MIDC',
    routeProgress: Number.isFinite(Number(v.routeProgress)) ? Number(v.routeProgress) : 0,
    routeDistanceKm: Number.isFinite(Number(v.routeDistanceKm)) ? Number(v.routeDistanceKm) : null,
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
  return 'dark';
}

function getInitialTab() {
  try {
    const params = new URLSearchParams(window.location.search);
    const view = params.get('view');
    if (view === 'dispatch') return 'dispatch';
    if (view === 'fleet') return 'fleet';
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
    normalizeVehicles(loadSavedState(STORAGE_KEYS.vehicles, INITIAL_VEHICLES))
  );
  const [consolidateCorridors, setConsolidateCorridors] = useState(() =>
    loadSavedState(STORAGE_KEYS.consolidate, true)
  );
  const [dispatchResult, setDispatchResult] = useState(() =>
    loadSavedState(STORAGE_KEYS.latestDispatch, null)
  );
  const [selectedTelemetryVehicleId, setSelectedTelemetryVehicleId] = useState('TRK-02');
  const [isFastForward, setIsFastForward] = useState(false);
  const [tickPhase, setTickPhase] = useState(0);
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
          setVehicles(normalizeVehicles(JSON.parse(event.newValue)));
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

  // Client-side GPS telemetry simulation loop (Zero External APIs)
  const hasLiveVehicles = vehicles.some(
    (v) => v.status === 'On the Way' || v.status === 'Returning'
  );

  useEffect(() => {
    if (!hasLiveVehicles) return undefined;

    const timer = window.setInterval(() => {
      const completedOutboundTruckIds = [];

      setTickPhase((prev) => (prev + 1) % 10000);
      setVehicles((prevVehicles) =>
        prevVehicles.map((v) => {
          if (v.status !== 'On the Way' && v.status !== 'Returning') {
            return v;
          }

          const node = resolveHighwayNode(v.activeDestination || 'Pune Chakan MIDC');
          const distKm = Number(v.routeDistanceKm) || node.distanceKm || 45;
          const baseStep = Math.max(0.45, Math.min(1.6, 55 / Math.max(25, distKm)));
          const step = isFastForward ? Math.min(9, baseStep * 8) : baseStep;
          const nextProgress = Math.min(100, Number(v.routeProgress ?? 0) + step);

          if (v.status === 'On the Way' && nextProgress >= 100) {
            completedOutboundTruckIds.push(v.id);
            return {
              ...v,
              status: 'Returning',
              routeProgress: 0,
            };
          }

          if (v.status === 'Returning' && nextProgress >= 100) {
            return {
              ...v,
              status: 'Available',
              routeProgress: 0,
            };
          }

          return {
            ...v,
            routeProgress: Number(nextProgress.toFixed(2)),
          };
        })
      );

      if (completedOutboundTruckIds.length > 0) {
        setOrders((prevOrders) =>
          prevOrders.map((o) => {
            const assignedInSnapshot = dispatchResult?.assignments?.find((a) =>
              a.orders.some((ao) => ao.id === o.id)
            )?.vehicle?.id;
            const linkedId =
              assignedInSnapshot || (o.assignedVehicleId !== 'auto' ? o.assignedVehicleId : null);
            if (linkedId && completedOutboundTruckIds.includes(linkedId)) {
              return { ...o, isDelivered: true };
            }
            return o;
          })
        );
      }
    }, 400);

    return () => window.clearInterval(timer);
  }, [hasLiveVehicles, isFastForward, dispatchResult]);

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
    setVehicles(normalizeVehicles(INITIAL_VEHICLES));
    setConsolidateCorridors(true);
    setDispatchResult(null);
    setIsFastForward(false);
    setActiveTab('setup');
    notify('Demo scenario restored: 6 industrial orders across MIDC zones & 3 fleet vehicles.');
  };

  const handleResetData = () => {
    setOrders([]);
    setVehicles(normalizeVehicles(INITIAL_VEHICLES));
    setDispatchResult(null);
    setIsFastForward(false);
    setActiveTab('setup');
    notify('Data reset: order queue and optimization snapshot cleared.');
  };

  const handleAddOrder = (newOrder) => {
    setOrders((prev) => [...prev, { ...newOrder, isDelivered: false }]);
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
    setVehicles((prev) => [...prev, ...normalizeVehicles([newVehicle])]);
    notify(`Added vehicle ${newVehicle.id} (${newVehicle.name}, ${newVehicle.maxCapacityKg.toLocaleString()} kg).`);
  };

  const handleToggleVehicleStatus = (vehicleId) => {
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id !== vehicleId) return v;
        const nextStatus = v.status === 'Available' ? 'In Transit' : 'Available';
        return { ...v, status: nextStatus, routeProgress: 0 };
      })
    );
  };

  const handleRemoveVehicle = (vehicleId) => {
    setVehicles((prev) => prev.filter((v) => v.id !== vehicleId));
  };

  // Telemetry & Active Fleet Handlers
  const handleSetVehicleStatus = (vehicleId, status) => {
    setVehicles((prev) =>
      prev.map((v) =>
        v.id === vehicleId
          ? {
              ...v,
              status,
              routeProgress:
                status === 'On the Way' || status === 'Returning' ? 0 : 0,
            }
          : v
      )
    );
    if (status === 'On the Way' || status === 'Returning') {
      setSelectedTelemetryVehicleId(vehicleId);
    }
  };

  const handleSetVehicleDestination = (vehicleId, destination) => {
    const node = resolveHighwayNode(destination);
    setVehicles((prev) =>
      prev.map((v) =>
        v.id === vehicleId
          ? { ...v, activeDestination: destination, routeDistanceKm: node.distanceKm }
          : v
      )
    );
  };

  const handleTrackVehicleLive = (vehicleId) => {
    const target = vehicles.find((v) => v.id === vehicleId);
    if (!target) return;
    if (target.status !== 'On the Way' && target.status !== 'Returning') {
      const assignedDest =
        dispatchResult?.assignments?.find((a) => a.vehicle.id === vehicleId)?.uniqueZones?.[0] ||
        target.activeDestination ||
        'Pune Chakan MIDC';
      const node = resolveHighwayNode(assignedDest);
      setVehicles((prev) =>
        prev.map((v) =>
          v.id === vehicleId
            ? {
                ...v,
                status: 'On the Way',
                activeDestination: assignedDest,
                routeDistanceKm: node.distanceKm,
                routeProgress: 8,
              }
            : v
        )
      );
    }
    setSelectedTelemetryVehicleId(vehicleId);
  };

  const handleLaunchDemoFleet = () => {
    setVehicles((prev) =>
      prev.map((v, idx) => {
        if (v.id === 'TRK-02' || idx === 1) {
          return {
            ...v,
            status: 'On the Way',
            activeDestination: 'Talegaon Industrial Area',
            routeDistanceKm: 45,
            routeProgress: 28,
          };
        }
        if (v.id === 'TRK-03' || idx === 2) {
          return {
            ...v,
            status: 'On the Way',
            activeDestination: 'Mumbai Bhiwandi',
            routeDistanceKm: 155,
            routeProgress: 42,
          };
        }
        if (v.id === 'TRK-01' || idx === 0) {
          return {
            ...v,
            status: 'Returning',
            activeDestination: 'Pimpri',
            routeDistanceKm: 22,
            routeProgress: 35,
          };
        }
        return v;
      })
    );
    setSelectedTelemetryVehicleId('TRK-02');
    notify('Live fleet telemetry launched: TRK-02 & TRK-03 On the Way, TRK-01 Returning to Pune Hub.');
  };

  const handleDispatchTruckLive = (assignment) => {
    const dest = assignment.uniqueZones[assignment.uniqueZones.length - 1] || 'Pune Chakan MIDC';
    const distKm = assignment.eta?.totalDistanceKm || resolveHighwayNode(dest).distanceKm;
    setVehicles((prev) =>
      prev.map((v) =>
        v.id === assignment.vehicle.id
          ? {
              ...v,
              status: 'On the Way',
              activeDestination: dest,
              routeDistanceKm: distKm,
              routeProgress: 5,
            }
          : v
      )
    );
    setSelectedTelemetryVehicleId(assignment.vehicle.id);
    setActiveTab('fleet');
    notify(`${assignment.vehicle.id} dispatched On the Way toward ${dest}.`);
  };

  const handleDispatchAllLive = () => {
    if (!dispatchResult || dispatchResult.assignments.length === 0) return;
    const byId = new Map();
    for (const a of dispatchResult.assignments) {
      const dest = a.uniqueZones[a.uniqueZones.length - 1] || 'Pune Chakan MIDC';
      const distKm = a.eta?.totalDistanceKm || resolveHighwayNode(dest).distanceKm;
      byId.set(a.vehicle.id, { dest, distKm });
    }
    setVehicles((prev) =>
      prev.map((v) => {
        const match = byId.get(v.id);
        if (!match) return v;
        return {
          ...v,
          status: 'On the Way',
          activeDestination: match.dest,
          routeDistanceKm: match.distKm,
          routeProgress: 6,
        };
      })
    );
    setSelectedTelemetryVehicleId(dispatchResult.assignments[0].vehicle.id);
    setActiveTab('fleet');
    notify(`Dispatched ${dispatchResult.assignments.length} optimized vehicles onto the live highway tracker.`);
  };

  const handleMarkVehicleDelivered = (vehicleId) => {
    setOrders((prevOrders) =>
      prevOrders.map((o) => {
        const assignedInSnapshot = dispatchResult?.assignments?.find((a) =>
          a.orders.some((ao) => ao.id === o.id)
        )?.vehicle?.id;
        const linkedId =
          assignedInSnapshot || (o.assignedVehicleId !== 'auto' ? o.assignedVehicleId : null);
        if (linkedId === vehicleId) {
          return { ...o, isDelivered: true };
        }
        return o;
      })
    );
    setVehicles((prev) =>
      prev.map((v) =>
        v.id === vehicleId
          ? { ...v, status: 'Returning', routeProgress: 0 }
          : v
      )
    );
    notify(`${vehicleId} delivery confirmed — vehicle is now Returning to Pune Hub.`);
  };

  const handleToggleOrderDelivered = (orderId, linkedTruckId) => {
    const targetOrder = orders.find((o) => o.id === orderId);
    const nextDelivered = !targetOrder?.isDelivered;

    const updatedOrders = orders.map((o) =>
      o.id === orderId ? { ...o, isDelivered: nextDelivered } : o
    );
    setOrders(updatedOrders);

    if (nextDelivered && linkedTruckId) {
      const truckOrders = updatedOrders.filter((o) => {
        if (o.isDelayed) return false;
        const assignedInSnapshot = dispatchResult?.assignments?.find((a) =>
          a.orders.some((ao) => ao.id === o.id)
        )?.vehicle?.id;
        const effectiveId =
          assignedInSnapshot || (o.assignedVehicleId !== 'auto' ? o.assignedVehicleId : null);
        return effectiveId === linkedTruckId;
      });

      if (truckOrders.length > 0 && truckOrders.every((o) => o.isDelivered)) {
        const truck = vehicles.find((v) => v.id === linkedTruckId);
        if (truck?.status === 'On the Way') {
          setVehicles((prev) =>
            prev.map((v) =>
              v.id === linkedTruckId ? { ...v, status: 'Returning', routeProgress: 0 } : v
            )
          );
          notify(`All orders on ${linkedTruckId} delivered — truck is now Returning to depot.`);
        } else if (truck?.status === 'Returning') {
          setVehicles((prev) =>
            prev.map((v) =>
              v.id === linkedTruckId ? { ...v, status: 'Available', routeProgress: 0 } : v
            )
          );
          notify(`${linkedTruckId} trip completed — vehicle reset to Available.`);
        }
      }
    }
  };

  const liveFleetCount = vehicles.filter(
    (v) => v.status === 'On the Way' || v.status === 'Returning'
  ).length;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] transition-colors dark:bg-[#0B0F17] dark:text-[#F8FAFC]">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-xs dark:border-[#1E293B] dark:bg-[#111827]/95">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          {/* Brand Title */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F172A] text-white shadow-xs dark:bg-[#2563EB]">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-[#0F172A] sm:text-xl dark:text-[#F8FAFC]">
                  LogiPulse
                </h1>
                <span className="rounded-md border border-blue-500/20 bg-blue-500/10 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#2563EB] dark:text-[#60A5FA]">
                  Industries
                </span>
              </div>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                Smart Industrial Dispatch &amp; Fleet Optimizer
              </p>
            </div>
          </div>

          {/* Persistent In-App Tabs */}
          <nav
            aria-label="Workspace Views"
            className="flex flex-wrap items-center rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] p-1 dark:border-[#1E293B] dark:bg-[#0B0F17]"
          >
            <button
              type="button"
              onClick={() => setActiveTab('setup')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                activeTab === 'setup'
                  ? 'bg-white text-[#0F172A] shadow-xs dark:bg-[#111827] dark:text-[#F8FAFC]'
                  : 'text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]'
              }`}
            >
              Orders &amp; Fleet Setup
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('dispatch')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                activeTab === 'dispatch'
                  ? 'bg-white text-[#0F172A] shadow-xs dark:bg-[#111827] dark:text-[#F8FAFC]'
                  : 'text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]'
              }`}
            >
              <span>Optimized Dispatch &amp; Alerts</span>
              {dispatchResult && (
                <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-[#10B981]">
                  Ready
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('fleet')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                activeTab === 'fleet'
                  ? 'bg-white text-[#0F172A] shadow-xs dark:bg-[#111827] dark:text-[#F8FAFC]'
                  : 'text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]'
              }`}
            >
              <span>Active Fleet &amp; Customers</span>
              {liveFleetCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-[#2563EB] dark:text-[#60A5FA]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#3B82F6]" />
                  {liveFleetCount} Live
                </span>
              )}
            </button>
          </nav>

          {/* Right-side Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLoadDemoScenario}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] transition hover:bg-slate-50 dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] dark:hover:bg-slate-800/70 cursor-pointer"
            >
              <Boxes className="h-3.5 w-3.5 text-[#3B82F6]" />
              Load Demo Scenario
            </button>

            <button
              type="button"
              onClick={handleResetData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#475569] transition hover:border-red-500/30 hover:bg-red-500/10 hover:text-[#EF4444] dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#94A3B8] dark:hover:text-[#EF4444] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Data
            </button>

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="inline-flex items-center justify-center rounded-lg border border-[#E2E8F0] bg-white p-2 text-[#475569] transition hover:bg-slate-50 dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#94A3B8] dark:hover:bg-slate-800/70 dark:hover:text-[#F8FAFC] cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Optional Feedback Banner */}
        {statusBanner && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-500/20 bg-blue-500/10 px-4 py-3 text-xs font-medium text-[#1E40AF] dark:text-[#93C5FD]">
            <div className="flex items-center gap-2">
              <Wrench className="h-3.5 w-3.5 text-[#3B82F6]" />
              <span>{statusBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="font-semibold underline opacity-80 hover:opacity-100 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: Orders & Fleet Setup (Clean setup-only workspace) */}
        {activeTab === 'setup' && (
          <div className="space-y-6">
            {/* Optimizer Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#1E293B] dark:bg-[#111827]">
              <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consolidateCorridors}
                  onChange={(e) => setConsolidateCorridors(e.target.checked)}
                  className="h-4 w-4 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#3B82F6] dark:border-[#334155] dark:bg-[#0B0F17]"
                />
                <span>
                  Corridor Consolidation{' '}
                  <span className="font-normal text-[#475569] dark:text-[#94A3B8]">
                    (group adjacent industrial belts like Chakan + Talegaon)
                  </span>
                </span>
              </label>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleOpenInNewTab}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs font-semibold text-[#0F172A] transition hover:bg-slate-50 dark:border-[#1E293B] dark:bg-[#0B0F17] dark:text-[#F8FAFC] dark:hover:bg-slate-800/70 cursor-pointer"
                >
                  <span>Open Results in New Tab</span>
                  <ExternalLink className="h-3.5 w-3.5 text-[#475569] dark:text-[#94A3B8]" />
                </button>

                <button
                  type="button"
                  onClick={handleRunOptimizer}
                  disabled={orders.length === 0}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] cursor-pointer"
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
            onDispatchTruckLive={handleDispatchTruckLive}
            onDispatchAllLive={handleDispatchAllLive}
          />
        )}

        {/* TAB 3 / ?view=fleet: Active Fleet & Customers (Live Route & Telemetry Tracker) */}
        {activeTab === 'fleet' && (
          <ActiveFleetTab
            vehicles={vehicles}
            orders={orders}
            dispatchResult={dispatchResult}
            selectedVehicleId={selectedTelemetryVehicleId}
            onSelectVehicle={setSelectedTelemetryVehicleId}
            isFastForward={isFastForward}
            onToggleFastForward={() => setIsFastForward((prev) => !prev)}
            onLaunchDemoFleet={handleLaunchDemoFleet}
            onSetVehicleStatus={handleSetVehicleStatus}
            onSetVehicleDestination={handleSetVehicleDestination}
            onTrackVehicleLive={handleTrackVehicleLive}
            onToggleOrderDelivered={handleToggleOrderDelivered}
            onMarkVehicleDelivered={handleMarkVehicleDelivered}
            tickPhase={tickPhase}
          />
        )}
      </main>
    </div>
  );
}
