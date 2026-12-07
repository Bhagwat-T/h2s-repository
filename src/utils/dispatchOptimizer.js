import { ZONE_CORRIDOR_MAP } from '../data/sampleData.js';

const PRIORITY_RANK = {
  Urgent: 3,
  Standard: 2,
  Flexible: 1,
};

/**
 * Resolves a destination zone string to a logistics corridor label.
 * Falls back to the exact zone name for custom destinations.
 */
export function resolveCorridor(destinationZone) {
  const normalized = (destinationZone || '').trim().toLowerCase();
  return ZONE_CORRIDOR_MAP[normalized] || destinationZone.trim();
}

/**
 * Computes an urgency score combining priority tier and deadline tightness.
 */
export function computeUrgencyScore(order) {
  const tierScore = (PRIORITY_RANK[order.priority] || 1) * 100;
  const deadlineBonus = Math.max(0, 100 - Number(order.deadlineHours || 24) * 3);
  return tierScore + deadlineBonus;
}

/**
 * Flags orders with tight SLA windows or Urgent priority + short deadline.
 */
export function isHighDelayRisk(order) {
  return order.deadlineHours <= 6 || (order.priority === 'Urgent' && order.deadlineHours <= 8);
}

/**
 * Evaluates utilization status for UI badges and progress bars.
 * Green = Optimal (60–85%), Amber = Near Capacity (>85% or <60% underutilized), Red = Overload / High Risk.
 */
export function getVehicleStatusBadge(utilizationPct, hasHighRiskOrder) {
  if (utilizationPct > 100) {
    return { label: 'Overload', tone: 'red' };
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
 * Suggests an actionable recommendation for an unassigned / overflow order.
 */
function buildOverflowRecommendation(order, availableVehicles, idleVehicles) {
  if (availableVehicles.length === 0) {
    return `No vehicles are currently Available. Mark a fleet vehicle Available or hire an external ${Math.ceil(order.weightKg / 500) * 500} kg carrier.`;
  }

  const maxCap = Math.max(...availableVehicles.map((v) => v.maxCapacityKg));
  if (order.weightKg > maxCap) {
    return `Exceeds max fleet truck (${maxCap.toLocaleString()} kg). Split ${order.id} into two partial loads or hire a heavier carrier.`;
  }

  const suggestedSize =
    order.weightKg <= 1500 ? '1,500 kg Mini Tempo' : order.weightKg <= 4000 ? '4,000 kg Medium Truck' : '8,000 kg Heavy Container';

  if (idleVehicles.length === 0) {
    const slaNote =
      order.priority === 'Flexible'
        ? `Flexible ${order.deadlineHours}h window allows next-wave dispatch.`
        : `Tight ${order.deadlineHours}h SLA requires immediate backup dispatch.`;
    return `All available trucks are at capacity. Split load across spare vehicle headroom or hire 1 extra ${suggestedSize}. (${slaNote})`;
  }

  return `Hire 1 extra ${suggestedSize} or consolidate into the next dispatch cycle.`;
}

/**
 * Runs the Smart Dispatch Optimization Engine:
 * 1. Groups orders by Destination Zone / Corridor.
 * 2. Ranks corridors and orders by Priority & Deadline Urgency + First-Fit Decreasing (FFD).
 * 3. Packs orders into the most cost-effective available vehicles without exceeding capacity.
 * 4. Generates human-readable reasoning and overflow recommendations.
 */
export function runDispatchOptimization(orders, vehicles, options = { consolidateCorridors: true }) {
  const availableVehicles = vehicles.filter((v) => v.status === 'Available');
  const inTransitVehicles = vehicles.filter((v) => v.status !== 'Available');

  // Group orders by corridor (if enabled) or exact destination zone
  const groupMap = new Map();
  for (const order of orders) {
    const groupKey = options.consolidateCorridors
      ? resolveCorridor(order.destinationZone)
      : order.destinationZone.trim();

    if (!groupMap.has(groupKey)) {
      groupMap.set(groupKey, {
        groupName: groupKey,
        orders: [],
        maxUrgency: 0,
        totalWeight: 0,
      });
    }
    const group = groupMap.get(groupKey);
    const urgency = computeUrgencyScore(order);
    group.orders.push({ ...order, urgencyScore: urgency, highRisk: isHighDelayRisk(order) });
    group.maxUrgency = Math.max(group.maxUrgency, urgency);
    group.totalWeight += order.weightKg;
  }

  // Sort groups: highest urgency first, then heaviest total load
  const sortedGroups = Array.from(groupMap.values()).sort((a, b) => {
    if (b.maxUrgency !== a.maxUrgency) return b.maxUrgency - a.maxUrgency;
    return b.totalWeight - a.totalWeight;
  });

  // Sort available vehicles by fuelCostPerKm ascending (most cost-effective first), then capacity ascending
  const sortedAvailable = [...availableVehicles].sort((a, b) => {
    if (a.fuelCostPerKm !== b.fuelCostPerKm) return a.fuelCostPerKm - b.fuelCostPerKm;
    return a.maxCapacityKg - b.maxCapacityKg;
  });

  const vehicleStates = sortedAvailable.map((v) => ({
    vehicle: v,
    assignedOrders: [],
    usedWeightKg: 0,
    groupName: null,
  }));

  const unassignedOrders = [];

  for (const group of sortedGroups) {
    // Within each corridor group, determine if total remaining fleet capacity can fit the group.
    // Sort by Priority tier descending for SLA safety, then Weight descending (First-Fit Decreasing)
    // so heavier loads claim larger trucks while smaller urgent loads can take dedicated tempos.
    const totalRemainingCapacity = vehicleStates.reduce(
      (sum, vs) => sum + (vs.vehicle.maxCapacityKg - vs.usedWeightKg),
      0
    );

    const groupOrders = [...group.orders].sort((a, b) => {
      if (group.totalWeight > totalRemainingCapacity) {
        // Capacity constrained: protect Urgent & short-deadline orders first
        const rankDiff = (PRIORITY_RANK[b.priority] || 1) - (PRIORITY_RANK[a.priority] || 1);
        if (rankDiff !== 0) return rankDiff;
        if (a.deadlineHours !== b.deadlineHours) return a.deadlineHours - b.deadlineHours;
      }
      // First-Fit Decreasing (heaviest first) within group, breaking ties by urgency
      if (b.weightKg !== a.weightKg) return b.weightKg - a.weightKg;
      return b.urgencyScore - a.urgencyScore;
    });

    for (let i = 0; i < groupOrders.length; i++) {
      const order = groupOrders[i];

      // Candidate 1: Already-opened vehicle in the same group with enough remaining capacity
      const openSameGroup = vehicleStates
        .filter(
          (vs) =>
            vs.assignedOrders.length > 0 &&
            vs.groupName === group.groupName &&
            vs.usedWeightKg + order.weightKg <= vs.vehicle.maxCapacityKg
        )
        .sort((a, b) => {
          // Prefer exact destination zone match first, then lowest fuel cost/km
          const aExact = a.assignedOrders.some((o) => o.destinationZone === order.destinationZone) ? 1 : 0;
          const bExact = b.assignedOrders.some((o) => o.destinationZone === order.destinationZone) ? 1 : 0;
          if (bExact !== aExact) return bExact - aExact;
          return a.vehicle.fuelCostPerKm - b.vehicle.fuelCostPerKm;
        });

      // Candidate 2: Unused vehicle that fits this order (cheapest cost/km first)
      const unusedFitting = vehicleStates
        .filter((vs) => vs.assignedOrders.length === 0 && order.weightKg <= vs.vehicle.maxCapacityKg)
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
        chosen.groupName = group.groupName;
      } else {
        unassignedOrders.push(order);
      }
    }
  }

  // Second pass: if any unassigned order can fit into spare capacity of a dispatched truck
  // (cross-corridor fallback ONLY if user enabled corridor consolidation? No — keep corridor purity so Bhiwandi doesn't go via Satara!
  // Instead, leave incompatible-corridor overflow clearly flagged with recommendations.)

  const assignments = vehicleStates
    .filter((vs) => vs.assignedOrders.length > 0)
    .map((vs) => {
      const utilizationPct = Math.round((vs.usedWeightKg / vs.vehicle.maxCapacityKg) * 100);
      const uniqueZones = [...new Set(vs.assignedOrders.map((o) => o.destinationZone))];
      const highRiskOrders = vs.assignedOrders.filter((o) => o.highRisk);
      const badge = getVehicleStatusBadge(utilizationPct, highRiskOrders.length > 0);
      const tripsSaved = Math.max(0, vs.assignedOrders.length - 1);

      // Build human-readable reasoning
      const reasons = [];
      if (vs.assignedOrders.length > 1) {
        reasons.push(
          `Assigned to ${vs.vehicle.id} (${vs.vehicle.name}, ${utilizationPct}% capacity utilized) — grouped ${vs.assignedOrders.length} ${vs.groupName} orders (${uniqueZones.join(' + ')}) to save ${tripsSaved} extra ${tripsSaved === 1 ? 'trip' : 'trips'}`
        );
      } else {
        const single = vs.assignedOrders[0];
        reasons.push(
          `Assigned to ${vs.vehicle.id} (${vs.vehicle.name}, ${utilizationPct}% capacity utilized) — dedicated ${single.priority.toLowerCase()} dispatch for ${single.destinationZone} at lowest suitable fuel rate (₹${vs.vehicle.fuelCostPerKm}/km)`
        );
      }

      if (highRiskOrders.length > 0) {
        const flaggedText = highRiskOrders
          .map((o) => `Order #${o.id} as HIGH DELAY RISK due to ${o.deadlineHours}-hour deadline`)
          .join('; ');
        reasons.push(`flagged ${flaggedText}`);
      }

      return {
        vehicle: vs.vehicle,
        groupName: vs.groupName,
        uniqueZones,
        orders: vs.assignedOrders,
        usedWeightKg: vs.usedWeightKg,
        remainingCapacityKg: vs.vehicle.maxCapacityKg - vs.usedWeightKg,
        utilizationPct,
        tripsSaved,
        highRiskOrders,
        badge,
        reasoning: reasons.join('; ') + '.',
      };
    });

  const idleVehicles = vehicleStates.filter((vs) => vs.assignedOrders.length === 0).map((vs) => vs.vehicle);

  const enrichedUnassigned = unassignedOrders.map((order) => ({
    ...order,
    recommendation: buildOverflowRecommendation(order, availableVehicles, idleVehicles),
  }));

  // Compute aggregate KPIs
  const dispatchedCapacityTotal = assignments.reduce((s, a) => s + a.vehicle.maxCapacityKg, 0);
  const dispatchedUsedTotal = assignments.reduce((s, a) => s + a.usedWeightKg, 0);
  const fleetUtilizationPct =
    dispatchedCapacityTotal > 0 ? Math.round((dispatchedUsedTotal / dispatchedCapacityTotal) * 100) : 0;

  const estimatedTripsSaved = assignments.reduce((s, a) => s + a.tripsSaved, 0);
  const highRiskCount = orders.filter((o) => isHighDelayRisk(o)).length;
  const totalAssignedOrders = assignments.reduce((s, a) => s + a.orders.length, 0);

  return {
    generatedAt: new Date().toISOString(),
    assignments,
    unassignedOrders: enrichedUnassigned,
    idleVehicles,
    inTransitVehicles,
    kpis: {
      fleetUtilizationPct,
      estimatedTripsSaved,
      highRiskCount,
      totalAssignedOrders,
      totalOrders: orders.length,
      overflowCount: enrichedUnassigned.length,
      activeTrucksUsed: assignments.length,
      availableFleetCount: availableVehicles.length,
    },
  };
}
