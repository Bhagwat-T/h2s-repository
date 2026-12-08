/**
 * Formats an SLA window (stored in total hours) as "Xd Yh" when >= 24h, else "Xh".
 */
export function formatSlaDuration(totalHours) {
  const hours = Math.max(1, Math.round(Number(totalHours) || 1));
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return `${days}d ${remHours}h`;
  }
  return `${hours}h`;
}

/**
 * Formats an estimated transit duration (in fractional hours) cleanly as "Xd Yh" or "Xh Ym".
 */
export function formatTransitDuration(hoursFloat) {
  const totalMinutes = Math.max(15, Math.round((Number(hoursFloat) || 0) * 60));
  if (totalMinutes >= 24 * 60) {
    const days = Math.floor(totalMinutes / (24 * 60));
    const remHours = Math.round((totalMinutes % (24 * 60)) / 60);
    if (remHours === 24) {
      return `${days + 1}d 0h`;
    }
    return `${days}d ${remHours}h`;
  }
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hrs === 0) return `${mins}m`;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

/**
 * Formats a buffer duration in hours cleanly (e.g., "3.8h", "1d 4h").
 */
export function formatBufferHours(hoursFloat) {
  const absHours = Math.abs(Number(hoursFloat) || 0);
  if (absHours >= 24) {
    const days = Math.floor(absHours / 24);
    const remHours = Math.round(absHours % 24);
    return `${days}d ${remHours}h`;
  }
  const rounded = Math.round(absHours * 10) / 10;
  return `${rounded}h`;
}

/**
 * Calculates and formats Estimated Arrival Time (ETA) from a dispatch timestamp and transit hours.
 * Example outputs: "Today, 4:30 PM", "Tomorrow, 9:15 AM", "Thu, 10 Dec • 2:15 PM".
 */
export function formatEtaTimestamp(dispatchIso, transitHours) {
  const start = dispatchIso ? new Date(dispatchIso) : new Date();
  const eta = new Date(start.getTime() + (Number(transitHours) || 0) * 3600 * 1000);

  const timeStr = eta.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  const startMidnight = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const etaMidnight = new Date(eta.getFullYear(), eta.getMonth(), eta.getDate());
  const diffDays = Math.round((etaMidnight.getTime() - startMidnight.getTime()) / (24 * 3600 * 1000));

  if (diffDays === 0) {
    return `Today, ${timeStr}`;
  }
  if (diffDays === 1) {
    return `Tomorrow, ${timeStr}`;
  }

  const weekday = eta.toLocaleDateString('en-US', { weekday: 'short' });
  const dayNum = eta.getDate();
  const month = eta.toLocaleDateString('en-US', { month: 'short' });
  return `${weekday}, ${dayNum} ${month} • ${timeStr}`;
}
