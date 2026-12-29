import { svelte } from '@sveltejs/vite-plugin-svelte'
import { svelteTesting } from '@testing-library/svelte/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    svelte(),
    svelteTesting(),
    VitePWA({
      registerType: 'prompt',
      // Send cookies with the manifest request. Without them ngrok's free tier answers with its
      // warning page instead of the manifest, and the browser won't offer to install.
      useCredentials: true,
      manifest: {
        name: 'Quoridor',
        short_name: 'Quoridor',
        description: 'Play Quoridor, on your own or with a friend, even offline.',
        theme_color: '#2b2f38',
        background_color: '#16181d',
        display: 'standalone',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // Everything the build emits, so the game needs no network at all.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'] },
    }),
  ],
  // The ngrok tunnel. `vite preview` uses this list too.
  server: {
    allowedHosts: ['.ngrok-free.app'],
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
})
