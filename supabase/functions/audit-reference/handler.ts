import { AUDIT_TOPICS, isAuditTopic, MAX_AUDIT_QUESTION_LENGTH } from './topics.ts';

export interface AuditReferenceConfig {
  supabaseUrl: string;
  publishableKey: string;
  serviceKey: string;
  silkKey: string;
  model: string;
  allowedOrigins: ReadonlySet<string>;
}

const TOPIC_PROMPT = [
  'Classify this question for a defensive security audit reference. Return one ID only.',
  'Choose from these topics, or return none if irrelevant or asking for offensive instructions.',
  ...Object.entries(AUDIT_TOPICS).map(([id, description]) => `${id} - ${description}`),
].join('\n');

async function readJson(message: Request | Response, maxBytes: number): Promise<unknown> {
  if (!message.body || Number(message.headers.get('content-length')) > maxBytes) return undefined;

  const reader = message.body.getReader();
  let size = 0;
  let text = '';
  const decoder = new TextDecoder('utf-8', { fatal: true });
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(text + decoder.decode());
      size += value.byteLength;
      if (size > maxBytes) return undefined;
      text += decoder.decode(value, { stream: true });
    }
  } catch {
    return undefined;
  } finally {
    void reader.cancel().catch(() => undefined);
  }
}

export function createAuditReferenceHandler(config: AuditReferenceConfig, request = fetch) {
  const url = config.supabaseUrl.replace(/\/$/, '');
  const serviceHeaders = { apikey: config.serviceKey, 'Content-Type': 'application/json' };
  if (!config.serviceKey.startsWith('sb_secret_')) {
    Object.assign(serviceHeaders, { Authorization: `Bearer ${config.serviceKey}` });
  }

  function call(endpoint: string, init: RequestInit, timeout: number): Promise<Response> {
    return request(endpoint, { ...init, redirect: 'error', signal: AbortSignal.timeout(timeout) });
  }

  return async (req: Request): Promise<Response> => {
    const origin = req.headers.get('origin');
    const headers = new Headers({ 'Cache-Control': 'no-store', Vary: 'Origin' });
    const fail = (status: number) => Response.json({ topic: null }, { status, headers });
    if (origin && !config.allowedOrigins.has(origin)) return fail(403);
    if (origin) headers.set('Access-Control-Allow-Origin', origin);

    if (req.method === 'OPTIONS') {
      headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
      headers.set(
        'Access-Control-Allow-Headers',
        'authorization, apikey, content-type, x-client-info',
      );
      return new Response(null, { status: 204, headers });
    }
    if (req.method !== 'POST') return fail(405);

    const authorization = req.headers.get('authorization');
    if (
      !authorization ||
      authorization.length > 8199 ||
      !/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/i.test(authorization)
    )
      return fail(401);
    if (
      req.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase() !== 'application/json'
    )
      return fail(415);

    const body = (await readJson(req, 4096)) as { question?: unknown } | undefined;
    const question = typeof body?.question === 'string' ? body.question.trim() : '';
    if (!question || question.length > MAX_AUDIT_QUESTION_LENGTH) return fail(400);
    if (
      !config.silkKey ||
      !config.serviceKey ||
      !config.publishableKey ||
      !url ||
      !config.allowedOrigins.size
    )
      return fail(503);

    try {
      const account = await call(
        `${url}/auth/v1/user`,
        {
          headers: { apikey: config.publishableKey, Authorization: authorization },
        },
        3000,
      );
      if (!account.ok) return fail(account.status === 401 || account.status === 403 ? 401 : 503);
      const user = (await readJson(account, 32768)) as
        | {
            id?: unknown;
            is_anonymous?: boolean;
            email_confirmed_at?: unknown;
          }
        | undefined;
      if (typeof user?.id !== 'string' || user.is_anonymous || !user.email_confirmed_at)
        return fail(403);

      const quota = await call(
        `${url}/rest/v1/rpc/reserve_audit_reference_request`,
        {
          method: 'POST',
          headers: serviceHeaders,
          body: JSON.stringify({ account_id: user.id }),
        },
        3000,
      );
      if (!quota.ok) return fail(503);
      const reserved = await readJson(quota, 128);
      if (reserved === false) return fail(429);
      if (reserved !== true) return fail(503);

      const upstream = await call(
        'https://api.silkcompute.com/chat/completions',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.silkKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: config.model,
            max_tokens: 512,
            reasoning_effort: 'low',
            stream: false,
            messages: [
              { role: 'system', content: TOPIC_PROMPT },
              { role: 'user', content: question },
            ],
          }),
        },
        10000,
      );
      if (!upstream.ok) return fail(503);
      const result = (await readJson(upstream, 32768)) as
        | {
            choices?: { message?: { content?: unknown } }[];
          }
        | undefined;
      const label = result?.choices?.[0]?.message?.content;
      const topic = typeof label === 'string' ? label.trim() : null;
      return Response.json({ topic: isAuditTopic(topic) ? topic : null }, { headers });
    } catch {
      return fail(503);
    }
  };
}
