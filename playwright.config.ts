import { defineConfig, devices } from '@playwright/test'

const URL = 'http://localhost:4173'

export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: URL },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  // The service worker only exists in a production build.
  webServer: {
    command: 'pnpm build && pnpm preview --port 4173 --strictPort',
    url: URL,
    reuseExistingServer: false,
  },
})
