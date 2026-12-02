import { createAuditReferenceHandler } from './handler.ts';

function runtimeKey(keysName: string, legacyName: string): string {
  const keys = Deno.env.get(keysName);
  if (keys) {
    const { default: key } = JSON.parse(keys) as { default?: string };
    if (key) return key;
  }
  return Deno.env.get(legacyName) ?? '';
}

Deno.serve(
  createAuditReferenceHandler({
    supabaseUrl: Deno.env.get('SUPABASE_URL') ?? '',
    publishableKey: runtimeKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY'),
    serviceKey: runtimeKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'),
    silkKey: Deno.env.get('SILK_API_KEY')?.trim() ?? '',
    model: Deno.env.get('SILK_MODEL')?.trim() || 'deepseek-v4.1-flash-1017-uncensored',
    allowedOrigins: new Set(
      (Deno.env.get('AUDIT_REFERENCE_ORIGINS') ?? '')
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  }),
);
