import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  use: { browserName: 'webkit', baseURL: 'http://localhost:1421', trace: 'retain-on-failure' },
  projects: [
    { name: '宽窗口', use: { viewport: { width: 1280, height: 800 } } },
    { name: '窄窗口', use: { viewport: { width: 480, height: 600 } } },
  ],
  webServer: {
    command: 'pnpm dev:demo --port 1421 --bypass-lock',
    url: 'http://localhost:1421',
  },
})
