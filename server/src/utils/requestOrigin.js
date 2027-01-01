/**
 * Resolve the frontend origin from the incoming request (Origin -> Referer -> CLIENT_ORIGIN).
 * Ensures email login/portal links match where the request was launched from (localhost vs live domain).
 */
export function resolveRequestPortalOrigin(req) {
  const originHeader = String(req?.headers?.origin || '').trim();
  if (/^https?:\/\/[^/]+$/i.test(originHeader)) {
    return originHeader;
  }

  const refererHeader = String(req?.headers?.referer || '').trim();
  if (refererHeader) {
    try {
      const parsed = new URL(refererHeader);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // ignore invalid referer
    }
  }

  const configured = (process.env.CLIENT_ORIGIN || 'http://localhost:3000')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (process.env.NODE_ENV === 'production') {
    return configured.find((o) => o.startsWith('https://')) || configured[0];
  }
  return configured[0] || 'http://localhost:3000';
}
