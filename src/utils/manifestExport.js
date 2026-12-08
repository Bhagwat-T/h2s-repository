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
    `  - Overflow / Unassigned      : ${result.kpis.overflowCount}`,
    `  - Manual Overload Conflicts  : ${result.kpis.manualOverloadCount || 0}`,
    '',
    '--------------------------------------------------------------------',
    'DISPATCHED VEHICLES & LOAD ASSIGNMENTS',
    '--------------------------------------------------------------------',
  ];

  if (result.assignments.length === 0) {
    lines.push('  No vehicle dispatches scheduled.');
  } else {
    result.assignments.forEach((a, idx) => {
      lines.push(
        `\n[${idx + 1}] ${a.vehicle.id} — ${a.vehicle.name} (${a.utilizationPct}% utilized: ${a.usedWeightKg.toLocaleString()} / ${a.vehicle.maxCapacityKg.toLocaleString()} kg)`
      );
      lines.push(`    Corridor : ${a.groupName}`);
      lines.push(`    Zones    : ${a.uniqueZones.join(', ')}`);
      lines.push(`    Fuel Rate: ₹${a.vehicle.fuelCostPerKm}/km | Status: ${a.badge.label}`);
      lines.push('    Orders   :');
      a.orders.forEach((o) => {
        const modeTag = o.assignmentMode === 'manual' ? '[Manual]' : '[Auto]';
        const risk = o.highRisk ? ' [HIGH DELAY RISK]' : '';
        lines.push(
          `      • ${modeTag} ${o.id} | ${o.clientName} | ${o.destinationZone} | ${o.weightKg.toLocaleString()} kg | ${o.priority} (${o.deadlineHours}h SLA)${risk}`
        );
      });
      lines.push(`    Reasoning: ${a.reasoning}`);
    });
  }

  lines.push('');
  lines.push('--------------------------------------------------------------------');
  lines.push('OVERFLOW / UNASSIGNED ORDERS');
  lines.push('--------------------------------------------------------------------');

  if (result.unassignedOrders.length === 0) {
    lines.push('  None — all pending orders assigned.');
  } else {
    result.unassignedOrders.forEach((o) => {
      const modeTag = o.assignmentMode === 'manual' ? '[Manual]' : '[Auto]';
      lines.push(
        `  • ${modeTag} ${o.id} | ${o.clientName} | ${o.destinationZone} | ${o.weightKg.toLocaleString()} kg | ${o.priority} (${o.deadlineHours}h SLA)`
      );
      lines.push(`    Action: ${o.recommendation}`);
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
    'OrderID',
    'ClientName',
    'DestinationZone',
    'WeightKg',
    'Priority',
    'DeadlineHours',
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
          o.id,
          o.clientName,
          o.destinationZone,
          o.weightKg,
          o.priority,
          o.deadlineHours,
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
        o.id,
        o.clientName,
        o.destinationZone,
        o.weightKg,
        o.priority,
        o.deadlineHours,
        o.highRisk ? 'YES' : 'NO',
        o.recommendation,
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
