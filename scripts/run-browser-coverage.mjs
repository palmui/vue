import { spawnSync } from 'node:child_process';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { resolve, basename, dirname, relative } from 'node:path';
import { reconcileCoverage } from './coverage-inventory.mjs';
import { createRequire } from 'node:module';
import { collectFiles, summarizeBrowserCoverage } from './browser-coverage.mjs';

const require = createRequire(import.meta.url);
const resultRoot = resolve('test-results/browser-coverage'), outputRoot = resolve('coverage/browser');
await rm(outputRoot, { recursive: true, force: true });
async function run(directory, option) {
  const report = resolve(directory, 'run.json');
  const list = option === '--list';
  const child = spawnSync(process.execPath, [
    require.resolve('@playwright/test/cli'), 'test', '--config=playwright.coverage.config.mjs',
    '--output=' + directory, list ? '--reporter=json' : '--reporter=dot,json', option,
  ], {
    env: { ...process.env, PALMUI_BROWSER_COVERAGE: '1', PLAYWRIGHT_JSON_OUTPUT_FILE: report },
    stdio: ['inherit', list ? 'ignore' : 'inherit', 'inherit'],
  });
  if (child.error) throw child.error;
  if (child.status !== 0) process.exit(child.status ?? 1);
  return JSON.parse(await readFile(report, 'utf8')).suites;
}

// Playwright keeps large V8 responses in temporary traces until each worker exits.
// Keep failure traces, but release successful recordings between batches.
const selection = await run(resolve(resultRoot, 'selection'), '--list');
const suites = [], files = [];
const shards = 3;
for (let i = 1; i <= shards; i++) {
  const directory = resolve(resultRoot, 'shard-' + i);
  suites.push(...await run(directory, '--shard=' + i + '/' + shards));
  files.push(...await collectFiles(directory, path => basename(path) === 'browser-coverage.json'));
}
const ids = await Promise.all(files.map(path => readFile(resolve(dirname(path), 'test-id.txt'), 'utf8')));
const browserRoot = resolve('tests/browser');
const specs = await collectFiles(browserRoot, path => path.endsWith('.spec.mjs'));
const inventory = reconcileCoverage(suites, ids, specs.map(path => relative(browserRoot, path).replaceAll('\\', '/')), selection);
const captures = await Promise.all(files.map(async path => JSON.parse(await readFile(path, 'utf8'))));
const report = await summarizeBrowserCoverage(captures, process.cwd(), outputRoot);
await writeFile(resolve(outputRoot, 'inventory.json'), JSON.stringify(inventory, null, 2));
console.table(report.packages.map(row => ({ package: row.name, observed: row.observedModules + '/' + row.compiledModules,
  lines: row.lines?.pct, functions: row.functions?.pct, 'V8 blocks': row.v8Blocks?.pct })));
console.log('BROWSER_COVERAGE ' + JSON.stringify(report));
