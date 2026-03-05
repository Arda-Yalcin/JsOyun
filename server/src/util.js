export function safeJsonParse(raw) {
  try { return JSON.parse(raw); } catch { return null; }
}

export function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}