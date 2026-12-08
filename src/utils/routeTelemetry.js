import { ZONE_TRANSIT_META } from '../data/sampleData.js';
import { formatTransitDuration } from './timeFormatting.js';

export const DEPOT_NODE = {
  id: 'pune-hub',
  label: 'Pune Hub (Depot)',
  shortLabel: 'Pune Hub',
  x: 380,
  y: 255,
  lat: 18.5204,
  lng: 73.8567,
};

export const HIGHWAY_NODES = [
  {
    id: 'pimpri',
    label: 'Pimpri-Chinchwad',
    aliases: ['pimpri', 'bhosari midc', 'pimpri-chinchwad'],
    x: 305,
    y: 205,
    ctrlX: 332,
    ctrlY: 238,
    lat: 18.6298,
    lng: 73.7997,
    distanceKm: 22,
    avgSpeedKmph: 34,
  },
  {
    id: 'talegaon',
    label: 'Talegaon',
    aliases: ['talegaon industrial area', 'talegaon'],
    x: 230,
    y: 155,
    ctrlX: 280,
    ctrlY: 220,
    lat: 18.7376,
    lng: 73.6747,
    distanceKm: 45,
    avgSpeedKmph: 42,
  },
  {
    id: 'chakan',
    label: 'Chakan',
    aliases: ['pune chakan midc', 'chakan'],
    x: 372,
    y: 128,
    ctrlX: 350,
    ctrlY: 192,
    lat: 18.7606,
    lng: 73.8636,
    distanceKm: 38,
    avgSpeedKmph: 38,
  },
  {
    id: 'bhiwandi',
    label: 'Mumbai–Bhiwandi',
    aliases: ['mumbai bhiwandi', 'thane', 'taloja midc', 'mumbai'],
    x: 112,
    y: 112,
    ctrlX: 215,
    ctrlY: 205,
    lat: 19.2813,
    lng: 73.0483,
    distanceKm: 155,
    avgSpeedKmph: 52,
  },
  {
    id: 'nashik',
    label: 'Nashik',
    aliases: ['nashik'],
    x: 448,
    y: 56,
    ctrlX: 438,
    ctrlY: 145,
    lat: 19.9975,
    lng: 73.7898,
    distanceKm: 210,
    avgSpeedKmph: 54,
  },
  {
    id: 'satara',
    label: 'Satara',
    aliases: ['satara', 'kolhapur', 'shirwal'],
    x: 365,
    y: 372,
    ctrlX: 342,
    ctrlY: 315,
    lat: 17.6805,
    lng: 74.0183,
    distanceKm: 115,
    avgSpeedKmph: 56,
  },
  {
    id: 'nagpur',
    label: 'Nagpur',
    aliases: [
      'nagpur hingna midc',
      'nagpur',
      'aurangabad waluj midc',
      'ranjangaon midc',
      'ahmedabad sanand gidc',
      'bengaluru peenya industrial',
      'chennai sriperumbudur',
    ],
    x: 782,
    y: 94,
    ctrlX: 590,
    ctrlY: 132,
    lat: 21.1458,
    lng: 79.0882,
    distanceKm: 720,
    avgSpeedKmph: 58,
  },
];

export const TELEMETRY_MILESTONES = [
  'Dispatched from Depot',
  'In Transit on Highway',
  'Arriving at Client Dock',
  'Delivered / Returning',
];

/**
 * Resolves a destination zone string to the matching SVG highway node.
 */
export function resolveHighwayNode(destinationZone) {
  const norm = (destinationZone || '').trim().toLowerCase();
  if (!norm) return HIGHWAY_NODES[2]; // Default Chakan

  const exact = HIGHWAY_NODES.find(
    (node) =>
      node.label.toLowerCase() === norm ||
      node.aliases.some((alias) => norm === alias || norm.includes(alias) || alias.includes(norm))
  );
  if (exact) return exact;

  // Fallback by distance if custom zone is long-haul vs regional
  const meta = ZONE_TRANSIT_META[norm];
  if (meta && meta.distanceKm >= 300) {
    return HIGHWAY_NODES.find((n) => n.id === 'nagpur') || HIGHWAY_NODES[6];
  }
  return HIGHWAY_NODES[2];
}

/**
 * Computes a point and tangent angle along a quadratic Bezier curve at parameter t in [0, 1].
 */
export function evaluateQuadraticBezier(t, p0, ctrl, p2) {
  const u = 1 - t;
  const x = u * u * p0.x + 2 * u * t * ctrl.x + t * t * p2.x;
  const y = u * u * p0.y + 2 * u * t * ctrl.y + t * t * p2.y;

  const dx = 2 * u * (ctrl.x - p0.x) + 2 * t * (p2.x - ctrl.x);
  const dy = 2 * u * (ctrl.y - p0.y) + 2 * t * (p2.y - ctrl.y);
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

  return { x, y, angleDeg };
}

/**
 * Computes simulated Blinkit-style GPS telemetry for a vehicle in "On the Way" or "Returning" state.
 */
export function computeVehicleTelemetry(vehicle, tickPhase = 0) {
  const status = vehicle.status || 'Available';
  const targetZone = vehicle.activeDestination || 'Pune Chakan MIDC';
  const node = resolveHighwayNode(targetZone);
  const progressPct = Math.max(0, Math.min(100, Number(vehicle.routeProgress ?? 0)));
  const isReturning = status === 'Returning';

  // Route parameter t goes 0 -> 1 from Depot to Node when "On the Way",
  // and 0 -> 1 from Node back to Depot when "Returning".
  const t = progressPct / 100;
  const p0 = isReturning ? { x: node.x, y: node.y } : { x: DEPOT_NODE.x, y: DEPOT_NODE.y };
  const p2 = isReturning ? { x: DEPOT_NODE.x, y: DEPOT_NODE.y } : { x: node.x, y: node.y };
  const ctrl = { x: node.ctrlX, y: node.ctrlY };

  const point = evaluateQuadraticBezier(t, p0, ctrl, p2);

  // Interpolated GPS coordinates
  const startLat = isReturning ? node.lat : DEPOT_NODE.lat;
  const startLng = isReturning ? node.lng : DEPOT_NODE.lng;
  const endLat = isReturning ? DEPOT_NODE.lat : node.lat;
  const endLng = isReturning ? DEPOT_NODE.lng : node.lng;

  const lat = startLat + (endLat - startLat) * t;
  const lng = startLng + (endLng - startLng) * t;

  const zoneMeta = ZONE_TRANSIT_META[targetZone.toLowerCase()];
  const totalDistanceKm = Number(vehicle.routeDistanceKm) || zoneMeta?.distanceKm || node.distanceKm;
  const remainingDistanceKm = Math.max(0, Math.round(totalDistanceKm * (1 - t) * 10) / 10);

  // Realistic simulated highway speed (varies subtly with tickPhase)
  const baseSpeed = node.avgSpeedKmph || 42;
  const speedVariation = Math.round(Math.sin((tickPhase + progressPct) * 0.35) * 4);
  const liveSpeedKmph =
    progressPct >= 100 ? 0 : Math.max(24, baseSpeed + speedVariation + (isReturning ? 4 : 0));

  const remainingHours = liveSpeedKmph > 0 ? remainingDistanceKm / liveSpeedKmph : 0;
  const etaCountdownLabel =
    progressPct >= 100
      ? isReturning
        ? 'Arrived at Pune Hub'
        : 'Arrived at Client Dock'
      : formatTransitDuration(remainingHours);

  let activeMilestoneIndex = 0;
  if (isReturning || progressPct >= 100) {
    activeMilestoneIndex = 3;
  } else if (progressPct >= 80) {
    activeMilestoneIndex = 2;
  } else if (progressPct >= 20) {
    activeMilestoneIndex = 1;
  } else {
    activeMilestoneIndex = 0;
  }

  const stageDescription = isReturning
    ? progressPct >= 100
      ? 'Returned to Pune Hub'
      : 'Returning Empty to Pune Hub'
    : activeMilestoneIndex === 0
    ? 'Dispatched from Pune Depot'
    : activeMilestoneIndex === 1
    ? 'In Transit on Highway Corridor'
    : activeMilestoneIndex === 2
    ? 'Arriving at Client Dock'
    : 'Delivered at Destination';

  return {
    node,
    targetZone,
    isReturning,
    progressPct: Math.round(progressPct),
    x: point.x,
    y: point.y,
    angleDeg: point.angleDeg,
    pathD: `M ${p0.x} ${p0.y} Q ${ctrl.x} ${ctrl.y} ${p2.x} ${p2.y}`,
    gpsText: `${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E`,
    liveSpeedKmph,
    totalDistanceKm,
    remainingDistanceKm,
    etaCountdownLabel,
    activeMilestoneIndex,
    stageDescription,
  };
}
