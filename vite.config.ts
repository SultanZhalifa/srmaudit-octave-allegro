import { defineConfig, loadEnv } from 'vite';
import { fileURLToPath, URL } from 'node:url';

// Only the documented frontend settings may use Vite's public prefix.
const publicVariables = new Set([
  'VITE_APP_NAME',
  'VITE_APP_YEAR',
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_ANON_KEY',
  'VITE_AUDIT_REFERENCE_AI',
]);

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
          manualChunks(id: string) {
            if (id.includes('/node_modules/@supabase/')) return 'vendor';
            if (id.includes('/node_modules/chart.js/')) return 'charts';
            if (id.includes('/node_modules/jspdf/')) return 'pdf';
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
