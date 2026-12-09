import { test as base, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { workspaceModules, vueModuleKey } from '../../scripts/browser-coverage.mjs';

export { expect };
export const test = base.extend({
  coverageCapture: [async ({ page, browserName }, use, info) => {
    if (process.env.PALMUI_BROWSER_COVERAGE !== '1') { await use(); return; }
    if (browserName !== 'chromium') throw new Error('Browser coverage requires Chromium');
    const root = process.cwd(), inventory = await workspaceModules(root);
    await page.coverage.startJSCoverage({ resetOnNavigation: false });
    try { await use(); }
    finally {
      const entries = (await page.coverage.stopJSCoverage()).filter(entry => vueModuleKey(entry.url, root, inventory));
      if (!entries.length) throw new Error('No Vue workspace module coverage captured: ' + info.title);
      await writeFile(info.outputPath('browser-coverage.json'), JSON.stringify(entries));
    }
  }, { auto: true }],
});
