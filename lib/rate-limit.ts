/**
 * Small in-memory rate limiter for the contact form.
 *
 * It keeps its counters in the memory of one server instance. On serverless
 * hosting several instances can run side by side, so this is a brake on
 * someone hammering the form, not an exact quota.
 */
const hits = new Map<string, number[]>();

const MAX_KEYS = 5000;

/** True when `key` has made more than `max` attempts within `windowMs`. */
export function isRateLimited(
  key: string,
  max = 5,
  windowMs = 10 * 60 * 1000
): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);

  if (recent.length >= max) {
    hits.set(key, recent);
    return true;
  }

  recent.push(now);
  hits.set(key, recent);

  // Keep the map from growing without bound.
  if (hits.size > MAX_KEYS) {
    for (const [storedKey, times] of hits) {
      if (times.every((time) => now - time >= windowMs)) hits.delete(storedKey);
    }
    if (hits.size > MAX_KEYS) hits.clear();
  }

  return false;
}

/** Best guess at the visitor's IP address, from the proxy headers. */
export function clientIp(headers: Headers): string {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real;
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "unknown";
}
