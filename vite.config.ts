import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const miltvplusVersion = process.env.MILTVPLUS_RELEASE_VERSION?.trim()
  || process.env.npm_package_version
  || '2.6.0';

/** The VAPID public key is designed to be exposed to browsers; the private key stays in Supabase Edge Function secrets. */
const webPushPublicKey = process.env.VITE_WEB_PUSH_PUBLIC_KEY?.trim()
  || process.env.WEB_PUSH_PUBLIC_KEY?.trim()
  || '';

export default defineConfig({
  define: {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(miltvplusVersion),
    'import.meta.env.VITE_WEB_PUSH_PUBLIC_KEY': JSON.stringify(webPushPublicKey),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
      manifest: {
        lang: 'es',
        id: '/',
        name: 'MILTVPLUS',
        short_name: 'MILTVPLUS',
        description:
          'Aplicación web progresiva de entretenimiento global con TV en vivo, modo cine, deportes y control parental.',
        theme_color: '#040B1A',
        background_color: '#040B1A',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        importScripts: ['/push-sw.js'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'gstatic-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
      devOptions: {
        enabled: true,
        type: 'module',
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalizedId = id.replace(/\\/g, '/');
          if (!normalizedId.includes('/node_modules/')) return;
          if (normalizedId.includes('/node_modules/hls.js/')) return 'vendor-hls';
          if (/(^|\/)node_modules\/(react|react-dom|scheduler)\//.test(normalizedId)) {
            return 'vendor-react';
          }
          if (normalizedId.includes('/node_modules/@supabase/')) return 'vendor-supabase';
          if (normalizedId.includes('/node_modules/lucide-react/')) return 'vendor-icons';
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    hmr: false,
    ws: false,
  },
});
