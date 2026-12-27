import { defineConfig, loadEnv } from 'vite';
import { contentSecurityPolicy } from './src/csp';
import patient from './src/patient.json';
import rollout from './src/rollout.json';

export default defineConfig(({ command, mode }) => ({
  plugins: [{
    name: 'content-security-policy',
    // build only: the dev server needs inline scripts and a websocket
    transformIndexHtml: () => {
      if (command !== 'build') return [];
      const backend = loadEnv(mode, import.meta.dirname).VITE_BACKEND_URL;
      if (!backend) throw new Error('VITE_BACKEND_URL is missing, so the security policy cannot name the backend');
      return [{
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: contentSecurityPolicy(backend, [...Object.values(patient), ...Object.values(rollout)]) },
        injectTo: 'head-prepend',
      }];
    },
  }],
  build: { rollupOptions: { input: ['index', 'agent', 'review', 'record', 'lead'].map((n) => new URL(`${n}.html`, import.meta.url).pathname) } },
}));
