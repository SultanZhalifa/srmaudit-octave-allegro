/**
 * Application configuration, sourced from Vite environment variables.
 * See `.env.example`. Secrets never live in source — only in `.env` (gitignored)
 * or the deployment environment.
 */

interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export interface AppConfig {
  appName: string;
  appYear: string;
  framework: string;
  supabase: SupabaseConfig;
  /** True when valid Supabase credentials are present (cloud mode). */
  readonly cloudConfigured: boolean;
  readonly auditReferenceAi: boolean;
}

const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

export const config: AppConfig = {
  appName: import.meta.env.VITE_APP_NAME ?? 'SRMAudit',
  appYear: import.meta.env.VITE_APP_YEAR ?? '2026',
  framework: 'OCTAVE Allegro',
  supabase: { url, anonKey },
  cloudConfigured: Boolean(url) && Boolean(anonKey),
  auditReferenceAi: import.meta.env.VITE_AUDIT_REFERENCE_AI === 'true',
};
