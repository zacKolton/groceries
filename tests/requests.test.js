import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { request } from '../src/shared/requests/request.js';

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });

test('retries a rate limit when Retry-After permits it', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    if (calls === 1) {
      return new Response('', { status: 429, headers: { 'Retry-After': '0' } });
    }
    return Response.json({ ok: true });
  };
  const response = await request({ url: 'https://example.test/', retailer: 'test', operation: 'search', minInterval: 0 });
  assert.deepEqual(response, { ok: true });
  assert.equal(calls, 2);
});

test('reports timeout and does not retry an access denial', async () => {
  globalThis.fetch = async () => { throw new DOMException('Timed out', 'TimeoutError'); };
  await assert.rejects(request({ url: 'https://example.test/', retries: 0, minInterval: 0, retailer: 'test', operation: 'search' }), { code: 'REQUEST_TIMEOUT', retailer: 'test', operation: 'search' });
  let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response('', { status: 403 }); };
  await assert.rejects(request({ url: 'https://example.test/', minInterval: 0 }), { code: 'HTTP_FAILURE', status: 403 });
  assert.equal(calls, 1);
});
