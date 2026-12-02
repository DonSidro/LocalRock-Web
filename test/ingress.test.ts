import { describe, expect, it } from 'vitest';
import type { IncomingMessage } from 'node:http';

// config reads the environment when first imported, so set it before importing http.
process.env['LOCALROCK_INGRESS_PROXY'] = '172.30.32.2';
delete process.env['LOCALROCK_PASSWORD'];
const { authenticated, fromIngress, sameOrigin } = await import('../server/http.js');

const req = (ip: string, headers: Record<string, string> = {}) => ({ socket: { remoteAddress: ip }, headers }) as unknown as IncomingMessage;

describe('Home Assistant ingress', () => {
  it('lets the panel in and keeps the direct port locked without a password', () => {
    expect(fromIngress(req('172.30.32.2'))).toBe(true);
    expect(fromIngress(req('::ffff:172.30.32.2'))).toBe(true);
    expect(authenticated(req('172.30.32.2'))).toBe(true);
    expect(authenticated(req('192.168.1.20'))).toBe(false);
  });

  it('checks the Origin against the host the browser sees', () => {
    const viaHa = { host: '172.30.33.5:8080', 'x-forwarded-host': 'ha.local:8123' };
    expect(sameOrigin(req('172.30.32.2', { ...viaHa, origin: 'http://ha.local:8123' }))).toBe(true);
    expect(sameOrigin(req('172.30.32.2', { ...viaHa, origin: 'http://evil.example' }))).toBe(false);
    // Only the proxy may pick the host through X-Forwarded-Host.
    expect(sameOrigin(req('192.168.1.20', { ...viaHa, origin: 'http://ha.local:8123' }))).toBe(false);
  });
});
