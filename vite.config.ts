import { defineConfig, loadEnv, type Plugin } from 'vite';
import { fileURLToPath, URL } from 'node:url';

// Only the documented frontend settings may use Vite's public prefix.
const publicVariables = new Set([
  'VITE_APP_NAME',
  'VITE_APP_YEAR',
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_ANON_KEY',
  'VITE_AUDIT_REFERENCE_AI',
]);

/** Adds the CSP to built pages only; the dev server needs inline scripts and its own socket. */
const contentSecurityPolicy = (supabaseUrl: string | undefined): Plugin => {
  const supabase = supabaseUrl ? new URL(supabaseUrl).origin : '';
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    `img-src 'self' data: blob: ${supabase}`.trim(),
    `connect-src 'self' ${supabase}`.trim(),
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
  ].join('; ');
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
        injectTo: 'head-prepend',
      },
    ],
  };
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  if (Object.keys(env).some((name) => !publicVariables.has(name))) {
    throw new Error('Unexpected VITE_ variable. Keep private settings in the backend environment.');
  }
  const key = env.VITE_SUPABASE_ANON_KEY?.trim();
  if (key && !key.startsWith('sb_publishable_')) {
    let role: unknown;
    try {
      role = JSON.parse(Buffer.from(key.split('.')[1] ?? '', 'base64url').toString()).role;
    } catch {
      // Invalid or unsupported key format.
    }
    if (role !== 'anon') {
      throw new Error('Use a Supabase publishable key or legacy anon key in the frontend.');
    }
  }
  return {
    plugins: [contentSecurityPolicy(env.VITE_SUPABASE_URL)],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    build: {
      target: 'es2022',
      outDir: 'dist',
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['@supabase/supabase-js'],
            charts: ['chart.js'],
            pdf: ['jspdf'],
          },
        },
      },
    },
    server: {
      port: 5173,
      open: true,
    },
  };
});
