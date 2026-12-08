import { defineConfig } from '@playwright/test';
export default defineConfig({
  forbidOnly: !!process.env.CI, testDir: './tests/browser', timeout: 15000, use: { browserName: 'chromium', baseURL: 'http://127.0.0.1:5174', reducedMotion: 'reduce', viewport: { width: 900, height: 700 } }, webServer: [
  { command: 'npm run serve', url: 'http://127.0.0.1:5174/tests/browser/fixture.html', reuseExistingServer: !process.env.CI, timeout: 30000 },
  { command: 'npx vite build --config tests/browser/location-lifecycle.vite.config.mjs && npx vite preview --config tests/browser/location-lifecycle.vite.config.mjs --host 127.0.0.1 --port 5175 --strictPort', url: 'http://127.0.0.1:5175/tests/browser/location-lifecycle.html', reuseExistingServer: false, timeout: 90000 },
] });
