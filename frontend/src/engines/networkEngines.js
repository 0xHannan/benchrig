/**
 * Converts transferred bytes + elapsed time into Mbps.
 */
export function calculateMbps(bytes, elapsedMs) {
  if (elapsedMs <= 0) return 0;
  const bits = bytes * 8.0;
  const seconds = elapsedMs / 1000.0;
  return bits / seconds / 1_000_000.0;
}

/**
 * Mean absolute consecutive difference (RFC 3550-style running jitter).
 */
export function calculateRunningJitter(pings) {
  if (!pings || pings.length < 2) return 0;
  let sum = 0;
  for (let i = 1; i < pings.length; i++) {
    sum += Math.abs(pings[i] - pings[i - 1]);
  }
  return sum / (pings.length - 1);
}

/**
 * Standard deviation of the ping series.
 */
export function calculateJitterStdDev(pings) {
  if (!pings || pings.length < 2) return 0;
  const mean = pings.reduce((a, b) => a + b, 0) / pings.length;
  const variance = pings.reduce((sum, p) => sum + (p - mean) * (p - mean), 0) / pings.length;
  return Math.sqrt(variance);
}

/**
 * Packet loss percentage from sent vs. received counts.
 */
export function calculatePacketLoss(sent, received) {
  if (sent <= 0) return 0;
  const lost = Math.max(0, sent - received);
  return (lost * 100.0) / sent;
}

/**
 * Aggregates concurrent-stream throughput.
 */
export function aggregateStressMbps(totalBytes, durationMs) {
  if (durationMs <= 0) return 0;
  return (totalBytes * 8.0) / (durationMs / 1000.0) / 1_000_000.0;
}
