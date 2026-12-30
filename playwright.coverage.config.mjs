import { defineConfig } from '@playwright/test';

// The regular CI keeps the full matrix, production memory and visual audits.
// Coverage is a separate Chromium run of functional browser contracts.
export default defineConfig({
  forbidOnly: !!process.env.CI,
  testDir: './tests/browser',
  testMatch: ["**/actions.spec.mjs","**/audit-reset.spec.mjs","**/booking-week.spec.mjs","**/carousel-*.spec.mjs","**/choice-chips.spec.mjs","**/color-picker.spec.mjs","**/color-picker-trigger.spec.mjs","**/color-picker-layout.spec.mjs","**/checklist-focus.spec.mjs","**/subscription.spec.mjs","**/timeline-focus.spec.mjs","**/poll-focus.spec.mjs","**/route-deadlines.spec.mjs","**/search-clear-focus.spec.mjs","**/compound.spec.mjs","**/cookie-consent-reactivity.spec.mjs","**/currency-step-bounds.spec.mjs","**/date-picker-hydration.spec.mjs","**/date-picker.spec.mjs","**/extracted.spec.mjs","**/families.spec.mjs","**/field-input-contract.spec.mjs","**/feedback.spec.mjs","**/filters.spec.mjs","**/link-profile.spec.mjs","**/media-*.spec.mjs","**/menu-lifecycle.spec.mjs","**/modal.spec.mjs","**/nav-menu-terminal-tab.spec.mjs","**/nav-menu-updates.spec.mjs","**/navigation-motion.spec.mjs","**/poll.spec.mjs","**/primitives.spec.mjs","**/select-close-transition.spec.mjs","**/select-identity.spec.mjs","**/selection.spec.mjs","**/selection-teleport.spec.mjs","**/slider-*.spec.mjs","**/swap.spec.mjs","**/table.spec.mjs","**/tabs-external-selection.spec.mjs","**/table-radio-menu.spec.mjs","**/tag-fieldset.spec.mjs","**/time-slot-reset-availability.spec.mjs","**/time-slot-form-owner.spec.mjs","**/time-zone-device.spec.mjs","**/timeline-hydration.spec.mjs","**/tone-picker.spec.mjs","**/tour-accessibility.spec.mjs","**/tour.spec.mjs","**/tree.spec.mjs","**/tree-*.spec.mjs","**/upload-proposals.spec.mjs","**/upload.spec.mjs"],
  testIgnore: ['**/tree-selected-focus-paint.spec.mjs'],
  workers: 2,
  timeout: 30000,
  use: { browserName: 'chromium', baseURL: 'http://127.0.0.1:5174', reducedMotion: 'reduce', viewport: { width: 900, height: 700 }, trace: 'retain-on-failure' },
  webServer: { command: 'npm run serve', url: 'http://127.0.0.1:5174/tests/browser/fixture.html', reuseExistingServer: false, timeout: 30000, stdout: 'pipe', stderr: 'pipe' },
});
