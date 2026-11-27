const { timingSafeEqual, createHmac } = require('node:crypto');
const { isIP } = require('node:net');
function authenticatedProxy(headers) {
  const expected = process.env.INTERNAL_PROXY_SECRET || '';
  const supplied = headers['x-dx-proxy-secret'];
  if (expected.length < 32 || typeof supplied !== 'string') return false;
  const a = Buffer.from(expected), b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}
function trustedClientIp(headers, fallback = 'unknown') {
  const ip = headers['x-real-ip'];
  return authenticatedProxy(headers) && typeof ip === 'string' && isIP(ip) ? ip : fallback;
}
function forwardClientIdentity(headers) {
  const source = Object.fromEntries(headers.entries());
  const ip = trustedClientIp(source);
  return ip === 'unknown' ? {} : { 'x-real-ip': ip, 'x-dx-proxy-secret': process.env.INTERNAL_PROXY_SECRET };
}
function correlationHeaders(id) {
  const secret = process.env.INTERNAL_PROXY_SECRET || '';
  if (secret.length < 32) return {};
  return { 'x-dx-correlation': id, 'x-dx-correlation-signature': createHmac('sha256', secret).update(id).digest('hex') };
}
function trustedCorrelation(headers) {
  const id = headers['x-dx-correlation'];
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) return undefined;
  const expected = correlationHeaders(id)['x-dx-correlation-signature'];
  const supplied = headers['x-dx-correlation-signature'];
  return expected && typeof supplied === 'string' && /^[a-f0-9]{64}$/.test(supplied) && timingSafeEqual(Buffer.from(expected),Buffer.from(supplied)) ? id : undefined;
}
module.exports = { trustedClientIp, forwardClientIdentity, correlationHeaders, trustedCorrelation };
