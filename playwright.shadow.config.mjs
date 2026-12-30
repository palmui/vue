import { defineConfig } from '@playwright/test';

// Targeted behavioral regressions; the full catalog matrix is run by the gallery.
export default defineConfig({
  forbidOnly: !!process.env.CI,
  testDir: './tests/browser',
  testMatch: [
    '**/audit-shadow.spec.mjs', '**/checklist-focus.spec.mjs', '**/cookie-consent-reactivity.spec.mjs',
    '**/field-input-contract.spec.mjs', '**/media-video.spec.mjs', '**/menu-lifecycle.spec.mjs',
    '**/nav-menu-terminal-tab.spec.mjs', '**/select-close-transition.spec.mjs',
    '**/selection-teleport.spec.mjs', '**/tag-fieldset.spec.mjs', '**/timeline-hydration.spec.mjs', '**/tour-accessibility.spec.mjs',
  ],
  timeout: 30000,
  use: {
    baseURL: 'http://127.0.0.1:5174',
    reducedMotion: 'reduce',
    viewport: { width: 900, height: 700 },
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'firefox-shadow', use: { browserName: 'firefox' } },
    { name: 'webkit-shadow', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: 'npm run serve',
    url: 'http://127.0.0.1:5174/tests/browser/audit-shadow.html',
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
  },
});
