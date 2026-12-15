import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Artengus Cinema',
        short_name: 'Artengus',
        start_url: '/',
        display: 'standalone',
        background_color: '#08090f',
        theme_color: '#08090f',
        icons: [192, 512].map((n) => ({
          src: '/icon-' + n + '.png',
          sizes: n + 'x' + n,
          type: 'image/png',
        })),
      },
      workbox: {
        importScripts: ['/release-push.js'],
        navigateFallbackDenylist: [/^\/api\//],
        globIgnores: ['**/World-*.js'],
        globPatterns: ['**/*.{html,css,js,svg,png}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/image\.tmdb\.org\/t\/p\/w500\//,
            handler: 'CacheFirst',
            options: { cacheName: 'posters', expiration: { maxEntries: 100, maxAgeSeconds: 604800 } },
          },
        ],
      },
    }),
  ],
});
