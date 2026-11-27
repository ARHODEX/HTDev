import { afterEach, describe, expect, it, vi } from 'vitest';
import { trustedClientIp, forwardClientIdentity } from '@zharfa/config/client-ip';
afterEach(() => vi.unstubAllEnvs());
describe('authenticated proxy identity', () => {
  it('ignores spoofed forwarding headers and wrong secrets', () => {
    vi.stubEnv('INTERNAL_PROXY_SECRET', 'a'.repeat(32));
    expect(trustedClientIp({'x-forwarded-for':'1.2.3.4','x-real-ip':'1.2.3.4','x-dx-proxy-secret':'wrong'}, '127.0.0.1')).toBe('127.0.0.1');
  });
  it('forwards only an authenticated single IP', () => {
    vi.stubEnv('INTERNAL_PROXY_SECRET', 'a'.repeat(32));
    const headers = new Headers({'x-dx-proxy-secret':'a'.repeat(32),'x-real-ip':'192.0.2.10'});
    expect(trustedClientIp(forwardClientIdentity(headers))).toBe('192.0.2.10');
    headers.set('x-real-ip','192.0.2.1, 192.0.2.2');
    expect(forwardClientIdentity(headers)).toEqual({});
  });
});
