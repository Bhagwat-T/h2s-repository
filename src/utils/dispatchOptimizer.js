import { ZONE_CORRIDOR_MAP, ZONE_TRANSIT_META } from '../data/sampleData.js';
import {
  formatBufferHours,
  formatEtaTimestamp,
  formatSlaDuration,
  formatTransitDuration,
} from './timeFormatting.js';

const PRIORITY_RANK = {
  Urgent: 3,
  Standard: 2,
  Flexible: 1,
};

const AVG_TRIP_KM = 50;
const DISPATCH_DAYS_PER_WEEK = 5;
const STOP_HANDLING_HOURS = 0.5; // +30 mins loading/unloading buffer per consolidated stop

export function getOrderSlaHours(order) {
  return Math.max(1, Math.round(Number(order?.slaHours ?? order?.deadlineHours ?? 24) || 1));
}

/**
 * Resolves a destination zone string to a logistics corridor label.
 * Falls back to the exact zone name for custom destinations.
 */
export function resolveCorridor(destinationZone) {
  const normalized = (destinationZone || '').trim().toLowerCase();
  return ZONE_CORRIDOR_MAP[normalized] || destinationZone.trim();
}

/**
 * Resolves default distance (km) and highway speed (km/h) for a destination zone.
 */
export function getZoneTransitMeta(destinationZone) {
  const normalized = (destinationZone || '').trim().toLowerCase();
  return ZONE_TRANSIT_META[normalized] || { distanceKm: 120, avgSpeedKmph: 40 };
}

/**
 * Computes an urgency score combining priority tier and deadline tightness.
 */
export function computeUrgencyScore(order) {
  const tierScore = (PRIORITY_RANK[order.priority] || 1) * 100;
  const slaHours = getOrderSlaHours(order);
  const deadlineBonus = Math.max(0, 100 - slaHours * 3);
  return tierScore + deadlineBonus;
}

/**
 * Flags orders with tight SLA windows or Urgent priority + short deadline.
 */
export function isHighDelayRisk(order) {
  const slaHours = getOrderSlaHours(order);
  return slaHours <= 6 || (order.priority === 'Urgent' && slaHours <= 8);
}

/**
 * Evaluates utilization status for UI badges and progress bars.
 */
export function getVehicleStatusBadge(utilizationPct, hasHighRiskOrder, isTransitDelayed = false) {
  if (utilizationPct > 100) {
    return { label: 'Manual Overload', tone: 'red' };
  }
  if (isTransitDelayed) {
    return { label: 'Transit Delay Risk', tone: 'red' };
  }
  if (hasHighRiskOrder) {
    return { label: 'SLA Priority', tone: 'red' };
  }
  if (utilizationPct >= 85) {
    return { label: 'Near Capacity', tone: 'amber' };
  }
  if (utilizationPct >= 60) {
    return { label: 'Optimal', tone: 'green' };
  }
  return { label: 'Light Load', tone: 'amber' };
}

/**
 * Calculates route distance, stop handling buffer, estimated transit duration,
 * destination ETA timestamp, and SLA buffer status for a dispatched vehicle.
 */
export function computeVehicleTransitEta(assignedOrders, uniqueZones, dispatchIso) {
  const orderMetrics = assignedOrders.map((order) => {
    const zoneMeta = getZoneTransitMeta(order.destinationZone);
    const distanceKm =
      Number.isFinite(Number(order.distanceKm)) && Number(order.distanceKm) > 0
        ? Number(order.distanceKm)
        : zoneMeta.distanceKm;
    const speedKmph =
      distanceKm >= 250 ? 44 : distanceKm >= 80 ? zoneMeta.avgSpeedKmph || 40 : zoneMeta.avgSpeedKmph || 32;
    const drivingHours =
      Number.isFinite(Number(order.customTransitHours)) && Number(order.customTransitHours) > 0
        ? Number(order.customTransitHours)
        : distanceKm / speedKmph;

    return { distanceKm, drivingHours };
  });

  const maxLegKm = Math.max(...orderMetrics.map((m) => m.distanceKm));
  const maxDrivingHours = Math.max(...orderMetrics.map((m) => m.drivingHours));
  const extraZoneCount = Math.max(0, uniqueZones.length - 1);
  const detourKm = extraZoneCount * 18;
  const totalDistanceKm = Math.round(maxLegKm + detourKm);
  const stopCount = assignedOrders.length;
  const stopBufferHours = stopCount * STOP_HANDLING_HOURS;
  const estimatedTransitHours = Number((maxDrivingHours + detourKm / 36 + stopBufferHours).toFixed(2));

  const tightestSlaHours = Math.min(...assignedOrders.map(getOrderSlaHours));
  const slaBufferHours = Number((tightestSlaHours - estimatedTransitHours).toFixed(2));
  const isTransitDelayed = slaBufferHours < 0;

  return {
    totalDistanceKm,
    stopCount,
    stopBufferHours,
    estimatedTransitHours,
    estimatedTransitLabel: formatTransitDuration(estimatedTransitHours),
    etaLabel: formatEtaTimestamp(dispatchIso, estimatedTransitHours),
    tightestSlaHours,
    tightestSlaLabel: formatSlaDuration(tightestSlaHours),
    slaBufferHours,
    isTransitDelayed,
    slaStatusLabel: isTransitDelayed
      ? `SLA Transit Delay Risk (-${formatBufferHours(Math.abs(slaBufferHours))})`
      : `On-Time (${formatBufferHours(slaBufferHours)} buffer)`,
  };
}

/**
 * Suggests an actionable recommendation for an unassigned / overflow order.
 */
function buildOverflowRecommendation(order, availableVehicles, idleVehicles) {
  const slaLabel = formatSlaDuration(getOrderSlaHours(order));

  if (order.assignedVehicleId && order.assignedVehicleId !== 'auto') {
    return `Selected truck "${order.assignedVehicleId}" is no longer in the fleet. Switch assignment to Auto or pick another truck.`;
  }

  if (availableVehicles.length === 0) {
    return `No vehicles are currently Available. Mark a fleet vehicle Available or hire an external ${Math.ceil(order.weightKg / 500) * 500} kg carrier.`;
  }

  const maxCap = Math.max(...availableVehicles.map((v) => v.maxCapacityKg));
  if (order.weightKg > maxCap) {
    return `Exceeds max fleet truck (${maxCap.toLocaleString()} kg). Split ${order.id} into two partial loads or hire a heavier carrier.`;
  }

  const suggestedSize =
    order.weightKg <= 1500
      ? '1,500 kg Mini Tempo'
      : order.weightKg <= 4000
      ? '4,000 kg Medium Truck'
      : '8,000 kg Heavy Container';

  if (idleVehicles.length === 0) {
    const slaNote =
      order.priority === 'Flexible'
        ? `Flexible ${slaLabel} window allows next-wave dispatch.`
        : `Tight ${slaLabel} SLA requires immediate backup dispatch.`;
    return `All available trucks are at capacity. Split load across spare vehicle headroom or hire 1 extra ${suggestedSize}. (${slaNote})`;
  }

  return `Hire 1 extra ${suggestedSize} or consolidate into the next dispatch cycle.`;
}

/**
 * Runs the Smart Dispatch Optimization Engine:
 * Step 0: Separates active orders from Delayed/On-Hold orders.
 * Step 1: Locks manually assigned orders onto their chosen vehicles (flagging overloads/in-transit conflicts).
 * Step 2: Groups remaining "auto" orders by Destination Zone / Corridor and packs them around remaining
 *         capacities of Available vehicles using Urgency-Weighted First-Fit Decreasing (FFD).
 * Step 3: Computes Transit Duration, Destination ETA, SLA Buffers, Operational Alerts, and KPIs.
 */
export function runDispatchOptimization(orders, vehicles, options = { consolidateCorridors: true }) {
  const generatedAt = new Date().toISOString();
  const availableVehicles = vehicles.filter((v) => v.status === 'Available');
  const inTransitVehicles = vehicles.filter((v) => v.status !== 'Available');

  const getGroupKey = (destinationZone) =>
    options.consolidateCorridors ? resolveCorridor(destinationZone) : destinationZone.trim();

  // Sort vehicles by fuelCostPerKm ascending, then capacity ascending
  const sortedVehicles = [...vehicles].sort((a, b) => {
    if (a.fuelCostPerKm !== b.fuelCostPerKm) return a.fuelCostPerKm - b.fuelCostPerKm;
    return a.maxCapacityKg - b.maxCapacityKg;
  });

  const vehicleStateMap = new Map();
  const vehicleStates = sortedVehicles.map((v) => {
    const state = {
      vehicle: v,
      assignedOrders: [],
      usedWeightKg: 0,
      corridors: new Set(),
    };
    vehicleStateMap.set(v.id, state);
    return state;
  });

  const delayedOrders = [];
  const activeOrders = [];
  const manualOrders = [];
  const autoOrders = [];

  for (const order of orders) {
    const slaHours = getOrderSlaHours(order);
    const enriched = {
      ...order,
      slaHours,
      assignedVehicleId: order.assignedVehicleId || 'auto',
      isDelayed: Boolean(order.isDelayed),
      urgencyScore: computeUrgencyScore({ ...order, slaHours }),
      highRisk: isHighDelayRisk({ ...order, slaHours }),
    };

    if (enriched.isDelayed) {
      delayedOrders.push(enriched);
      continue;
    }

    activeOrders.push(enriched);
    if (enriched.assignedVehicleId !== 'auto') {
      manualOrders.push({ ...enriched, assignmentMode: 'manual' });
    } else {
      autoOrders.push({ ...enriched, assignmentMode: 'auto' });
    }
  }

  const unassignedOrders = [];
  const alerts = [];

  if (delayedOrders.length > 0) {
    alerts.push({
      id: 'delayed-orders-hold',
      type: 'delayed_hold',
      severity: 'amber',
      title: `${delayedOrders.length} ${delayedOrders.length === 1 ? 'Order' : 'Orders'} Held / Delayed`,
      message: `Excluded from this dispatch wave until resumed: ${delayedOrders
        .map((o) => `${o.id} (${o.destinationZone})`)
        .join(', ')}.`,
    });
  }

  // STEP 1: Lock manually assigned orders onto their target vehicles
  for (const order of manualOrders) {
    const targetState = vehicleStateMap.get(order.assignedVehicleId);
    if (!targetState) {
      unassignedOrders.push(order);
      alerts.push({
        id: `missing-veh-${order.id}`,
        type: 'manual_conflict',
        severity: 'red',
        title: `Missing Manual Target for ${order.id}`,
        message: `Order ${order.id} (${order.clientName}) targets "${order.assignedVehicleId}", which does not exist in the fleet.`,
      });
      continue;
    }

    targetState.assignedOrders.push(order);
    targetState.usedWeightKg += order.weightKg;
    targetState.corridors.add(getGroupKey(order.destinationZone));
  }

  // Check manual assignments for In-Transit conflicts and Capacity Overloads
  for (const vs of vehicleStates) {
    if (vs.assignedOrders.length === 0) continue;

    if (vs.vehicle.status !== 'Available') {
      alerts.push({
        id: `intransit-${vs.vehicle.id}`,
        type: 'manual_conflict',
        severity: 'amber',
        title: `Manual Override on In-Transit Vehicle (${vs.vehicle.id})`,
        message: `${vs.vehicle.id} (${vs.vehicle.name}) is marked "In Transit" but has ${vs.assignedOrders.length} manually locked ${
          vs.assignedOrders.length === 1 ? 'order' : 'orders'
        } (${vs.assignedOrders.map((o) => o.id).join(', ')}).`,
      });
    }

    if (vs.usedWeightKg > vs.vehicle.maxCapacityKg) {
      const overBy = vs.usedWeightKg - vs.vehicle.maxCapacityKg;
      const utilPct = Math.round((vs.usedWeightKg / vs.vehicle.maxCapacityKg) * 100);
      alerts.push({
        id: `overload-${vs.vehicle.id}`,
        type: 'manual_overload',
        severity: 'red',
        title: `Manual Capacity Overload — ${vs.vehicle.id} (${utilPct}%)`,
        message: `${vs.vehicle.id} (${vs.vehicle.name}) is loaded with ${vs.usedWeightKg.toLocaleString()} kg against a ${vs.vehicle.maxCapacityKg.toLocaleString()} kg limit (+${overBy.toLocaleString()} kg excess) across ${vs.assignedOrders
          .map((o) => o.id)
          .join(', ')}. Reassign an order to Auto or split load.`,
      });
    }
  }

  // STEP 2: Group remaining "auto" orders by Corridor / Exact Zone and pack into Available vehicles
  const groupMap = new Map();
  for (const order of autoOrders) {
    const groupKey = getGroupKey(order.destinationZone);
    if (!groupMap.has(groupKey)) {
      groupMap.set(groupKey, {
        groupName: groupKey,
        orders: [],
        maxUrgency: 0,
        totalWeight: 0,
      });
    }
    const group = groupMap.get(groupKey);
    group.orders.push(order);
    group.maxUrgency = Math.max(group.maxUrgency, order.urgencyScore);
    group.totalWeight += order.weightKg;
  }

  const sortedGroups = Array.from(groupMap.values()).sort((a, b) => {
    if (b.maxUrgency !== a.maxUrgency) return b.maxUrgency - a.maxUrgency;
    return b.totalWeight - a.totalWeight;
  });

  for (const group of sortedGroups) {
    const totalRemainingCapacity = vehicleStates
      .filter((vs) => vs.vehicle.status === 'Available' && vs.usedWeightKg < vs.vehicle.maxCapacityKg)
      .reduce((sum, vs) => sum + (vs.vehicle.maxCapacityKg - vs.usedWeightKg), 0);

    const groupOrders = [...group.orders].sort((a, b) => {
      if (group.totalWeight > totalRemainingCapacity) {
        const rankDiff = (PRIORITY_RANK[b.priority] || 1) - (PRIORITY_RANK[a.priority] || 1);
        if (rankDiff !== 0) return rankDiff;
        if (a.slaHours !== b.slaHours) return a.slaHours - b.slaHours;
      }
      if (b.weightKg !== a.weightKg) return b.weightKg - a.weightKg;
      return b.urgencyScore - a.urgencyScore;
    });

    for (const order of groupOrders) {
      const openSameGroup = vehicleStates
        .filter(
          (vs) =>
            vs.vehicle.status === 'Available' &&
            vs.assignedOrders.length > 0 &&
            vs.corridors.has(group.groupName) &&
            vs.usedWeightKg + order.weightKg <= vs.vehicle.maxCapacityKg
        )
        .sort((a, b) => {
          const aExact = a.assignedOrders.some((o) => o.destinationZone === order.destinationZone) ? 1 : 0;
          const bExact = b.assignedOrders.some((o) => o.destinationZone === order.destinationZone) ? 1 : 0;
          if (bExact !== aExact) return bExact - aExact;
          return a.vehicle.fuelCostPerKm - b.vehicle.fuelCostPerKm;
        });

      const unusedFitting = vehicleStates
        .filter(
          (vs) =>
            vs.vehicle.status === 'Available' &&
            vs.assignedOrders.length === 0 &&
            order.weightKg <= vs.vehicle.maxCapacityKg
        )
        .sort((a, b) => {
          if (a.vehicle.fuelCostPerKm !== b.vehicle.fuelCostPerKm) {
            return a.vehicle.fuelCostPerKm - b.vehicle.fuelCostPerKm;
          }
          return a.vehicle.maxCapacityKg - b.vehicle.maxCapacityKg;
        });

      let chosen = null;
      if (openSameGroup.length > 0) {
        chosen = openSameGroup[0];
      } else if (unusedFitting.length > 0) {
        chosen = unusedFitting[0];
      }

      if (chosen) {
        chosen.assignedOrders.push(order);
        chosen.usedWeightKg += order.weightKg;
        chosen.corridors.add(group.groupName);
      } else {
        unassignedOrders.push(order);
      }
    }
  }

  // STEP 3: Build truck assignment cards + ETA calculations
  const assignments = vehicleStates
    .filter((vs) => vs.assignedOrders.length > 0)
    .map((vs) => {
      const utilizationPct = Math.round((vs.usedWeightKg / vs.vehicle.maxCapacityKg) * 100);
      const uniqueZones = [...new Set(vs.assignedOrders.map((o) => o.destinationZone))];
      const corridorsList = Array.from(vs.corridors);
      const groupName = corridorsList.join(' + ');
      const highRiskOrders = vs.assignedOrders.filter((o) => o.highRisk);
      const manualCount = vs.assignedOrders.filter((o) => o.assignmentMode === 'manual').length;
      const autoCount = vs.assignedOrders.length - manualCount;
      const isOverloaded = vs.usedWeightKg > vs.vehicle.maxCapacityKg;
      const tripsSaved = Math.max(0, vs.assignedOrders.length - 1);

      const eta = computeVehicleTransitEta(vs.assignedOrders, uniqueZones, generatedAt);
      const badge = getVehicleStatusBadge(utilizationPct, highRiskOrders.length > 0, eta.isTransitDelayed);

      if (eta.isTransitDelayed) {
        alerts.push({
          id: `transit-delay-${vs.vehicle.id}`,
          type: 'transit_delay',
          severity: 'red',
          title: `SLA Transit Delay Risk — ${vs.vehicle.id} (${vs.vehicle.name})`,
          message: `Estimated transit (${eta.estimatedTransitLabel}, ETA ${eta.etaLabel}) exceeds tightest SLA deadline (${eta.tightestSlaLabel}) by ${formatBufferHours(
            Math.abs(eta.slaBufferHours)
          )}. Split stops or use a faster direct dispatch.`,
        });
      }

      const reasons = [];
      const mixLabel =
        manualCount > 0 && autoCount > 0
          ? `${manualCount} manual + ${autoCount} auto`
          : manualCount > 0
          ? `${manualCount} manual`
          : `${autoCount} auto`;

      if (isOverloaded) {
        const excessKg = vs.usedWeightKg - vs.vehicle.maxCapacityKg;
        reasons.push(
          `Assigned to ${vs.vehicle.id} (${vs.vehicle.name}, ${utilizationPct}% capacity utilized — OVERLOADED by ${excessKg.toLocaleString()} kg) across ${mixLabel} ${
            vs.assignedOrders.length === 1 ? 'order' : 'orders'
          }`
        );
      } else if (vs.assignedOrders.length > 1) {
        reasons.push(
          `Assigned to ${vs.vehicle.id} (${vs.vehicle.name}, ${utilizationPct}% capacity utilized) — grouped ${vs.assignedOrders.length} orders (${mixLabel}) along ${groupName} (${uniqueZones.join(' + ')}) to save ${tripsSaved} extra ${
            tripsSaved === 1 ? 'trip' : 'trips'
          }`
        );
      } else {
        const single = vs.assignedOrders[0];
        const modeText = single.assignmentMode === 'manual' ? 'manually locked' : `dedicated ${single.priority.toLowerCase()}`;
        reasons.push(
          `Assigned to ${vs.vehicle.id} (${vs.vehicle.name}, ${utilizationPct}% capacity utilized) — ${modeText} dispatch for ${single.destinationZone} (₹${vs.vehicle.fuelCostPerKm}/km)`
        );
      }

      reasons.push(
        `est. ${eta.estimatedTransitLabel} transit (${eta.totalDistanceKm} km, ${eta.stopCount} ${
          eta.stopCount === 1 ? 'stop' : 'stops'
        }, ETA ${eta.etaLabel})`
      );

      if (highRiskOrders.length > 0) {
        const flaggedText = highRiskOrders
          .map((o) => `Order #${o.id} as HIGH DELAY RISK due to ${formatSlaDuration(o.slaHours)} deadline`)
          .join('; ');
        reasons.push(`flagged ${flaggedText}`);
      }

      return {
        vehicle: vs.vehicle,
        groupName,
        corridors: corridorsList,
        uniqueZones,
        orders: vs.assignedOrders,
        usedWeightKg: vs.usedWeightKg,
        remainingCapacityKg: vs.vehicle.maxCapacityKg - vs.usedWeightKg,
        utilizationPct,
        isOverloaded,
        manualCount,
        autoCount,
        tripsSaved,
        highRiskOrders,
        eta,
        badge,
        reasoning: reasons.join('; ') + '.',
      };
    });

  const idleVehicles = vehicleStates
    .filter((vs) => vs.vehicle.status === 'Available' && vs.assignedOrders.length === 0)
    .map((vs) => vs.vehicle);

  const enrichedUnassigned = unassignedOrders.map((order) => ({
    ...order,
    recommendation: buildOverflowRecommendation(order, availableVehicles, idleVehicles),
  }));

  // Emit Overflow Alerts
  for (const order of enrichedUnassigned) {
    alerts.push({
      id: `overflow-${order.id}`,
      type: 'overflow',
      severity: 'red',
      title: `Capacity Overflow — ${order.id} Unassigned (${order.weightKg.toLocaleString()} kg)`,
      message: `${order.clientName} (${order.destinationZone}, ${order.priority} · ${formatSlaDuration(
        order.slaHours
      )} SLA) could not be packed. ${order.recommendation}`,
    });
  }

  // Emit High-Risk SLA Alerts
  const highRiskPending = activeOrders.filter((o) => isHighDelayRisk(o));
  if (highRiskPending.length > 0) {
    alerts.push({
      id: 'sla-warning-summary',
      type: 'sla_risk',
      severity: 'amber',
      title: `${highRiskPending.length} High-Risk SLA ${highRiskPending.length === 1 ? 'Order' : 'Orders'} (Deadline ≤ 6 hrs)`,
      message: `Immediate gate release required for ${highRiskPending
        .map((o) => `${o.id} (${o.destinationZone}, ${formatSlaDuration(o.slaHours)})`)
        .join(', ')}.`,
    });
  }

  // Compute aggregate KPIs
  const dispatchedCapacityTotal = assignments.reduce((s, a) => s + a.vehicle.maxCapacityKg, 0);
  const dispatchedUsedTotal = assignments.reduce((s, a) => s + a.usedWeightKg, 0);
  const fleetUtilizationPct =
    dispatchedCapacityTotal > 0 ? Math.round((dispatchedUsedTotal / dispatchedCapacityTotal) * 100) : 0;

  const estimatedTripsSaved = assignments.reduce((s, a) => s + a.tripsSaved, 0);
  const dailySavingsInr = assignments.reduce(
    (s, a) => s + a.tripsSaved * AVG_TRIP_KM * a.vehicle.fuelCostPerKm,
    0
  );
  const weeklySavingsInr = dailySavingsInr * DISPATCH_DAYS_PER_WEEK;
  const highRiskCount = highRiskPending.length;
  const totalAssignedOrders = assignments.reduce((s, a) => s + a.orders.length, 0);
  const manualOverloadCount = assignments.filter((a) => a.isOverloaded).length;
  const transitDelayCount = assignments.filter((a) => a.eta.isTransitDelayed).length;

  return {
    generatedAt,
    consolidateCorridors: Boolean(options.consolidateCorridors),
    assignments,
    unassignedOrders: enrichedUnassigned,
    delayedOrders,
    idleVehicles,
    inTransitVehicles,
    alerts,
    kpis: {
      fleetUtilizationPct,
      estimatedTripsSaved,
      dailySavingsInr,
      weeklySavingsInr,
      highRiskCount,
      totalAssignedOrders,
      totalOrders: activeOrders.length,
      delayedCount: delayedOrders.length,
      overflowCount: enrichedUnassigned.length,
      manualOverloadCount,
      transitDelayCount,
      activeTrucksUsed: assignments.length,
      availableFleetCount: availableVehicles.length,
    },
  };
}
