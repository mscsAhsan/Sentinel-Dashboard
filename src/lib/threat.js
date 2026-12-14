// Live external threat feed (free, no API key):
// SANS Internet Storm Center / DShield publishes the top attacking source IPs
// seen by its global sensor network, updated continuously, CORS-enabled.
// This is real-world context shown next to - never mixed into - model output.

export async function fetchTopAttackers(limit = 10) {
  const res = await fetch(`https://isc.sans.edu/api/sources/attacks/${limit}?json`);
  if (!res.ok) throw new Error(`Threat feed error ${res.status}`);
  const data = await res.json();
  return data.map((d) => ({
    ip: d.ip,
    attacks: Number(d.attacks) || 0,
    reports: Number(d.count) || 0,
    firstSeen: d.firstseen,
    lastSeen: d.lastseen,
  }));
}

// Best-effort IP geolocation (ipapi.co free tier, HTTPS + CORS).
// Results are cached in localStorage; failures are silent.
export async function geolocate(ip) {
  const cacheKey = `sentinel.geo.${ip}`;
  try {
    const cached = localStorage.getItem(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch {
    /* ignore */
  }
  try {
    const res = await fetch(`https://ipapi.co/${ip}/json/`);
    if (!res.ok) return null;
    const d = await res.json();
    if (!d || d.error) return null;
    const geo = { country: d.country_name || '', city: d.city || '', org: d.org || '' };
    try {
      localStorage.setItem(cacheKey, JSON.stringify(geo));
    } catch {
      /* ignore */
    }
    return geo;
  } catch {
    return null;
  }
}
