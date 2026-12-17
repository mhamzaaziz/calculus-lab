import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import { networkInterfaces } from 'node:os';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const rootDir = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, rootDir, '');
  // The standalone client uses the published Compose gateway. A native API
  // can be selected explicitly with API_PROXY in the root .env.
  const gateway = 'http://localhost:8080';
  const proxy = {
    '/api': {
      target: env.API_PROXY || gateway,
      changeOrigin: false,
      configure(server) {
        server.on('proxyReq', (outgoing, request) => {
          const { host, origin } = request.headers;
          if (!origin || origin !== 'http://' + host) return;
          const localHosts = [
            'localhost',
            '[::1]',
            ...Object.values(networkInterfaces())
              .flat()
              .filter((address) => address.family === 'IPv4')
              .map((address) => address.address),
          ];
          if (localHosts.some((name) => host === name + ':5174')) {
            outgoing.setHeader('origin', env.API_PROXY ? 'http://localhost:5174' : gateway);
          }
        });
      },
    },
  };
  return {
    envDir: '..',
    plugins: [
      react(),
      tailwind(),
      VitePWA({
        registerType: 'autoUpdate',
        manifest: {
          name: 'Calculus Lab',
          short_name: 'Calculus Lab',
          theme_color: '#f8f9fc',
          background_color: '#f8f9fc',
          display: 'standalone',
          start_url: '/',
          icons: [192, 512].map((size) => ({
            src: '/icon-' + size + '.png',
            sizes: size + 'x' + size,
            type: 'image/png',
          })),
        },
        workbox: {
          navigateFallbackDenylist: [/^\/api\//],
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          maximumFileSizeToCacheInBytes: 5000000,
        },
      }),
    ],
    server: { host: '0.0.0.0', port: 5174, strictPort: true, proxy },
    preview: { host: '0.0.0.0', port: 5174, strictPort: true, proxy },
    test: { environment: 'jsdom', maxWorkers: 2 },
  };
});
