// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createAuditReferenceHandler } from '../supabase/functions/audit-reference/handler';

const origin = 'https://audit.example.test';
const config = {
  supabaseUrl: 'https://db.example.test',
  publishableKey: 'sb_publishable_test',
  serviceKey: 'sb_secret_test',
  silkKey: 'silk_test_secret',
  model: 'test-model',
  allowedOrigins: new Set([origin]),
};
const account = { id: 'verified-user-id', email_confirmed_at: '2026-12-01' };

function question(body: string, authorization = 'Bearer test.user.token') {
  return new Request(origin + '/audit-reference', {
    method: 'POST',
    headers: { origin, authorization, 'content-type': 'application/json' },
    body,
  });
}

describe('Audit Reference paid requests', () => {
  it('accepts only the configured browser origin', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    const handle = createAuditReferenceHandler(config, fetch);
    const preflight = new Request(origin + '/audit-reference', {
      method: 'OPTIONS',
      headers: { origin },
    });
    expect((await handle(preflight)).headers.get('Access-Control-Allow-Origin')).toBe(origin);

    const denied = new Request(preflight, { headers: { origin: 'https://other.example.test' } });
    const response = await handle(denied);
    expect(response.status).toBe(403);
    expect(response.headers.has('Access-Control-Allow-Origin')).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects anonymous credentials, malformed JSON and oversized requests before network calls', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    const handle = createAuditReferenceHandler(config, fetch);
    expect(
      (await handle(question('{"question":"Backup?"}', 'Bearer sb_publishable_test'))).status,
    ).toBe(401);
    expect((await handle(question('invalid JSON'))).status).toBe(400);
    expect((await handle(question(JSON.stringify({ question: 'a'.repeat(4096) })))).status).toBe(
      400,
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it('reserves quota using the authenticated account and sends only the question to Silk', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(Response.json(account))
      .mockResolvedValueOnce(Response.json(true))
      .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: ' backup\n' } }] }));
    const handle = createAuditReferenceHandler(config, fetch);
    const response = await handle(
      question(
        JSON.stringify({
          question: 'How can we recover efficiently?',
          account_id: 'caller-supplied-id',
          workspace: 'private audit findings',
        }),
      ),
    );
    expect(await response.json()).toEqual({ topic: 'backup' });
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    const budget = fetch.mock.calls[1];
    expect(budget?.[0]).toBe(config.supabaseUrl + '/rest/v1/rpc/reserve_audit_reference_request');
    expect(budget?.[1]?.body).toBe(JSON.stringify({ account_id: account.id }));
    const upstream = fetch.mock.calls[2];
    expect(upstream?.[0]).toBe('https://api.silkcompute.com/chat/completions');
    expect(upstream?.[1]?.headers).toMatchObject({ Authorization: 'Bearer silk_test_secret' });
    expect(upstream?.[1]?.redirect).toBe('error');
    const payload = JSON.parse(String(upstream?.[1]?.body));
    expect(payload.messages[1]).toEqual({
      role: 'user',
      content: 'How can we recover efficiently?',
    });
    expect(JSON.stringify(payload)).not.toMatch(
      /private audit findings|caller-supplied-id|verified-user-id/,
    );
  });

  it.each([
    [() => [new Response(null, { status: 401 })], 401, 1],
    [() => [Response.json({ ...account, is_anonymous: true })], 403, 1],
    [() => [Response.json({ id: account.id })], 403, 1],
    [() => [Response.json(account), Response.json(false)], 429, 2],
    [() => [Response.json(account), new Response(null, { status: 500 })], 503, 2],
  ])(
    'rejects requests before provider access when authentication or quota fails',
    async (responses, status, calls) => {
      const fetch = vi.fn<typeof globalThis.fetch>();
      for (const response of responses()) fetch.mockResolvedValueOnce(response);
      const handle = createAuditReferenceHandler(config, fetch);
      expect((await handle(question('{"question":"Backup?"}'))).status).toBe(status);
      expect(fetch).toHaveBeenCalledTimes(calls);
    },
  );

  it.each([
    [() => Response.json({ choices: [{ message: { content: '<img src=invalid>' } }] }), 200],
    [() => Response.json({ choices: [{ message: { content: '__proto__' } }] }), 200],
    [() => Response.json({ error: 'upstream diagnostic' }, { status: 429 }), 503],
  ])(
    'returns a safe fallback signal for invalid model content or upstream errors',
    async (upstream, status) => {
      const fetch = vi
        .fn<typeof globalThis.fetch>()
        .mockResolvedValueOnce(Response.json(account))
        .mockResolvedValueOnce(Response.json(true))
        .mockResolvedValueOnce(upstream());
      const response = await createAuditReferenceHandler(
        config,
        fetch,
      )(question('{"question":"Backup?"}'));
      expect(response.status).toBe(status);
      expect(await response.json()).toEqual({ topic: null });
    },
  );
});
