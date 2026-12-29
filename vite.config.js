import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

const commit = (process.env.RENDER_GIT_COMMIT || 'dev').slice(0, 7);

export default defineConfig({
  define: { __BUILD__: JSON.stringify(`v${pkg.version} ${commit}`) },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  plugins: [
    VitePWA({
      registerType: 'prompt', // main.js decides when it is safe to reload
      workbox: { globPatterns: ['**/*.{js,css,html,png,webp,json,bin}'], maximumFileSizeToCacheInBytes: 6e6, cleanupOutdatedCaches: true },
      manifest: {
        name: 'Namma Indiranagar',
        short_name: 'Indiranagar',
        description: 'A 3D open-world driving game set in Indiranagar, Bengaluru',
        display: 'fullscreen',
        orientation: 'landscape',
        background_color: '#12202b',
        theme_color: '#12202b',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
