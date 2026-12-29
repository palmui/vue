import { test as base, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { workspaceModules, vueModuleKey } from '../../scripts/browser-coverage.mjs';

export { expect };
export const test = base.extend({
  coverageCapture: [async ({ page, browserName }, use, info) => {
    if (process.env.PALMUI_BROWSER_COVERAGE !== '1') { await use(); return; }
    if (browserName !== 'chromium') throw new Error('Browser coverage requires Chromium');
    const root = process.cwd(), inventory = await workspaceModules(root);
    const diagnostics = [];
    // Diagnostic evidence only: existing tests deliberately exercise failed
    // image and media requests. Do not turn unrelated network noise into failures.
    const add = entry => { if (diagnostics.length < 200) diagnostics.push(entry); };
    const onError = error => add({ kind: 'pageerror', message: error.message, stack: error.stack });
    const onConsole = message => {
      if (message.type() === 'error' || message.type() === 'warning') add({ kind: message.type(), text: message.text(), location: message.location() });
    };
    const onFailed = request => add({ kind: 'requestfailed', url: request.url(), resource: request.resourceType(), error: request.failure()?.errorText });
    const onResponse = response => {
      if (response.status() >= 400 && ['script', 'document'].includes(response.request().resourceType())) add({ kind: 'response', url: response.url(), status: response.status() });
    };
    page.on('pageerror', onError);
    page.on('console', onConsole);
    page.on('requestfailed', onFailed);
    page.on('response', onResponse);
    let entries;
    try {
      await page.coverage.startJSCoverage({ resetOnNavigation: false });
      await use();
      entries = (await page.coverage.stopJSCoverage()).filter(entry => vueModuleKey(entry.url, root, inventory));
      await writeFile(info.outputPath('test-id.txt'), info.testId);
      if (entries.length) await writeFile(info.outputPath('browser-coverage.json'), JSON.stringify(entries));
      // Never obscure a behavioral failure with a secondary reporting error.
      if (!entries.length && info.status === 'passed') throw new Error('No Vue workspace module coverage captured: ' + info.title);
    } finally {
      page.off('pageerror', onError);
      page.off('console', onConsole);
      page.off('requestfailed', onFailed);
      page.off('response', onResponse);
      if (info.status !== 'passed' || !entries?.length) {
        const evidence = { title: info.title, url: page.url(), capturedModules: entries?.map(entry => entry.url) ?? [], diagnostics };
        await writeFile(info.outputPath('coverage-diagnostics.json'), JSON.stringify(evidence, null, 2));
        console.error('COVERAGE_DIAGNOSTICS ' + JSON.stringify(evidence));
      }
    }
  }, { auto: true }],
});
