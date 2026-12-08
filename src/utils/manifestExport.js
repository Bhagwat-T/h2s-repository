import { formatSlaDuration } from './timeFormatting.js';

/**
 * Formats optimization results into a printable/downloadable plain-text Dispatch Manifest.
 */
export function buildManifestText(result) {
  if (!result) return '';
  const timestamp = new Date(result.generatedAt).toLocaleString();
  const lines = [
    '====================================================================',
    'LOGIPULSE — INDUSTRIAL DISPATCH & FLEET MANIFEST',
    `Generated: ${timestamp}`,
    '====================================================================',
    '',
    'SUMMARY KPIs:',
    `  - Fleet Capacity Utilization : ${result.kpis.fleetUtilizationPct}%`,
    `  - Orders Assigned            : ${result.kpis.totalAssignedOrders} / ${result.kpis.totalOrders}`,
    `  - Estimated Trips Saved      : ${result.kpis.estimatedTripsSaved}`,
    `  - Est. Weekly Fuel Savings   : ₹${(result.kpis.weeklySavingsInr || 0).toLocaleString()}`,
    `  - High-Risk SLA Orders       : ${result.kpis.highRiskCount}`,
    `  - Delayed / On-Hold Orders   : ${result.kpis.delayedCount || 0}`,
    `  - Overflow / Unassigned      : ${result.kpis.overflowCount}`,
    `  - Manual Overload Conflicts  : ${result.kpis.manualOverloadCount || 0}`,
    `  - Transit Delay Risks        : ${result.kpis.transitDelayCount || 0}`,
    '',
    '--------------------------------------------------------------------',
    'DISPATCHED VEHICLES, TRANSIT ETA & LOAD ASSIGNMENTS',
    '--------------------------------------------------------------------',
  ];

  if (result.assignments.length === 0) {
    lines.push('  No vehicle dispatches scheduled.');
  } else {
    result.assignments.forEach((a, idx) => {
      lines.push(
        `\n[${idx + 1}] ${a.vehicle.id} — ${a.vehicle.name} (${a.utilizationPct}% utilized: ${a.usedWeightKg.toLocaleString()} / ${a.vehicle.maxCapacityKg.toLocaleString()} kg)`
      );
      lines.push(`    Corridor       : ${a.groupName}`);
      lines.push(`    Zones          : ${a.uniqueZones.join(', ')}`);
      lines.push(`    Fuel Rate      : ₹${a.vehicle.fuelCostPerKm}/km | Status: ${a.badge.label}`);
      if (a.eta) {
        lines.push(
          `    Transit & ETA  : ${a.eta.estimatedTransitLabel} (${a.eta.totalDistanceKm} km, ${a.eta.stopCount} ${
            a.eta.stopCount === 1 ? 'stop' : 'stops'
          }) | ETA: ${a.eta.etaLabel} | ${a.eta.slaStatusLabel}`
        );
      }
      lines.push('    Orders         :');
      a.orders.forEach((o) => {
        const modeTag = o.assignmentMode === 'manual' ? '[Manual]' : '[Auto]';
        const risk = o.highRisk ? ' [HIGH DELAY RISK]' : '';
        const slaLabel = formatSlaDuration(o.slaHours ?? o.deadlineHours);
        lines.push(
          `      • ${modeTag} ${o.id} | ${o.clientName} | ${o.destinationZone} | ${o.weightKg.toLocaleString()} kg | ${o.priority} (${slaLabel} SLA)${risk}`
        );
      });
      lines.push(`    Reasoning      : ${a.reasoning}`);
    });
  }

  lines.push('');
  lines.push('--------------------------------------------------------------------');
  lines.push('OVERFLOW / UNASSIGNED ORDERS');
  lines.push('--------------------------------------------------------------------');

  if (result.unassignedOrders.length === 0) {
    lines.push('  None — all active orders assigned.');
  } else {
    result.unassignedOrders.forEach((o) => {
      const modeTag = o.assignmentMode === 'manual' ? '[Manual]' : '[Auto]';
      const slaLabel = formatSlaDuration(o.slaHours ?? o.deadlineHours);
      lines.push(
        `  • ${modeTag} ${o.id} | ${o.clientName} | ${o.destinationZone} | ${o.weightKg.toLocaleString()} kg | ${o.priority} (${slaLabel} SLA)`
      );
      lines.push(`    Action: ${o.recommendation}`);
    });
  }

  if (result.delayedOrders && result.delayedOrders.length > 0) {
    lines.push('');
    lines.push('--------------------------------------------------------------------');
    lines.push('DELAYED / ON-HOLD ORDERS (EXCLUDED FROM THIS WAVE)');
    lines.push('--------------------------------------------------------------------');
    result.delayedOrders.forEach((o) => {
      const slaLabel = formatSlaDuration(o.slaHours ?? o.deadlineHours);
      lines.push(
        `  • [Delayed] ${o.id} | ${o.clientName} | ${o.destinationZone} | ${o.weightKg.toLocaleString()} kg | ${o.priority} (${slaLabel} SLA)`
      );
    });
  }

  lines.push('');
  lines.push('====================================================================');
  return lines.join('\n');
}

/**
 * Formats optimization results into CSV for spreadsheet import.
 */
export function buildManifestCsv(result) {
  if (!result) return '';
  const headers = [
    'AssignmentStatus',
    'AssignmentMode',
    'VehicleID',
    'VehicleType',
    'VehicleUtilizationPct',
    'RouteDistanceKm',
    'StopCount',
    'EstimatedTransitDuration',
    'DestinationETA',
    'SlaBufferStatus',
    'OrderID',
    'ClientName',
    'DestinationZone',
    'WeightKg',
    'Priority',
    'SlaDeadline',
    'HighDelayRisk',
    'NotesOrRecommendation',
  ];

  const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const rows = [headers.join(',')];

  result.assignments.forEach((a) => {
    a.orders.forEach((o) => {
      rows.push(
        [
          a.isOverloaded ? 'Assigned (Overload)' : 'Assigned',
          o.assignmentMode === 'manual' ? 'Manual' : 'Auto',
          a.vehicle.id,
          a.vehicle.name,
          `${a.utilizationPct}%`,
          a.eta ? a.eta.totalDistanceKm : '',
          a.eta ? a.eta.stopCount : '',
          a.eta ? a.eta.estimatedTransitLabel : '',
          a.eta ? a.eta.etaLabel : '',
          a.eta ? a.eta.slaStatusLabel : '',
          o.id,
          o.clientName,
          o.destinationZone,
          o.weightKg,
          o.priority,
          formatSlaDuration(o.slaHours ?? o.deadlineHours),
          o.highRisk ? 'YES' : 'NO',
          a.reasoning,
        ]
          .map(escapeCsv)
          .join(',')
      );
    });
  });

  result.unassignedOrders.forEach((o) => {
    rows.push(
      [
        'Overflow',
        o.assignmentMode === 'manual' ? 'Manual' : 'Auto',
        'UNASSIGNED',
        '-',
        '0%',
        '-',
        '-',
        '-',
        '-',
        '-',
        o.id,
        o.clientName,
        o.destinationZone,
        o.weightKg,
        o.priority,
        formatSlaDuration(o.slaHours ?? o.deadlineHours),
        o.highRisk ? 'YES' : 'NO',
        o.recommendation,
      ]
        .map(escapeCsv)
        .join(',')
    );
  });

  (result.delayedOrders || []).forEach((o) => {
    rows.push(
      [
        'Delayed (On Hold)',
        o.assignedVehicleId && o.assignedVehicleId !== 'auto' ? 'Manual' : 'Auto',
        'ON_HOLD',
        '-',
        '0%',
        '-',
        '-',
        '-',
        '-',
        'Held by dispatcher',
        o.id,
        o.clientName,
        o.destinationZone,
        o.weightKg,
        o.priority,
        formatSlaDuration(o.slaHours ?? o.deadlineHours),
        o.highRisk ? 'YES' : 'NO',
        'Order paused/delayed — resume in Setup tab to include in optimization.',
      ]
        .map(escapeCsv)
        .join(',')
    );
  });

  return rows.join('\n');
}

export function triggerFileDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
