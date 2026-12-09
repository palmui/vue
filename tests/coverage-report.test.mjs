import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { workspaceModules, vueModuleKey, summarizeBrowserCoverage } from '../scripts/browser-coverage.mjs';

const source = 'function first() {\n  return 1;\n}\nfunction second() {\n  return 2;\n}\n';
const boundary = source.indexOf('function second');
const url = 'http://127.0.0.1:5174/packages/forms/dist/index.js';
const entry = (first, second, text = source) => ({
  url, source: text, functions: [
    { functionName: '', isBlockCoverage: true, ranges: [{ startOffset: 0, endOffset: source.length, count: 1 }] },
    { functionName: 'first', isBlockCoverage: first > 0, ranges: [{ startOffset: 0, endOffset: boundary - 1, count: first }] },
    { functionName: 'second', isBlockCoverage: second > 0, ranges: [{ startOffset: boundary, endOffset: source.length - 1, count: second }] },
  ],
});
async function withWorkspace(run) {
  const root = await mkdtemp(join(tmpdir(), 'palm-vue-coverage-'));
  try {
    for (const [folder, name] of [['forms', '@palmui/vue-forms'], ['media', '@palmui/vue-media'], ['vanilla', '@palmui/forms']]) {
      const path = join(root, 'packages', folder);
      await mkdir(join(path, 'dist'), { recursive: true });
      await writeFile(join(path, 'package.json'), JSON.stringify({ name }));
      await writeFile(join(path, 'dist/index.js'), source);
    }
    await run(root, join(root, 'report'));
  } finally { await rm(root, { recursive: true, force: true }); }
}

test('Vue coverage identifies only compiled workspace files, not Vanilla packages or unrelated origins', async () => {
  await withWorkspace(async root => {
    const inventory = await workspaceModules(root);
    assert.deepEqual([...inventory].sort(), ['packages/forms/dist/index.js', 'packages/media/dist/index.js']);
    assert.equal(vueModuleKey(url + '?v=123', root, inventory), 'packages/forms/dist/index.js');
    assert.equal(vueModuleKey(url.replace('/forms/', '/vanilla/'), root, inventory), undefined);
    assert.equal(vueModuleKey(url.replace('5174', '5175'), root, inventory), undefined);
    assert.equal(vueModuleKey(url.replace('/dist/', '/src/'), root, inventory), undefined);
  });
});

test('Vue coverage merges complementary ranges and labels packages that were never observed', async () => {
  await withWorkspace(async (root, output) => {
    const partial = await summarizeBrowserCoverage([[entry(1, 0)]], root, output);
    assert.deepEqual([partial.functions.covered, partial.functions.total], [1, 2]);
    assert.ok(partial.lines.covered < partial.lines.total);
    const complete = await summarizeBrowserCoverage([[entry(1, 0)], [entry(0, 1)]], root, output);
    assert.deepEqual([complete.functions.covered, complete.functions.total], [2, 2]);
    assert.equal(complete.lines.pct, 100);
    assert.equal(complete.scope, 'observed modules only');
    assert.equal(complete.observedModules, 1);
    assert.equal(complete.compiledModules, 2);
    assert.deepEqual(complete.unobservedModules, ['packages/media/dist/index.js']);
    const media = complete.packages.find(pkg => pkg.name === 'media');
    assert.equal(media.observedModules, 0);
    assert.equal(media.lines, undefined);
    await assert.rejects(() => summarizeBrowserCoverage([], root, output), /Missing browser captures/);
    await assert.rejects(() => summarizeBrowserCoverage([[entry(1, 0)], [entry(0, 1, source + ' ')]], root, output), /Different served sources/);
  });
});

test('coverage reports reject empty captures, including mixed valid and empty captures', async () => {
  await withWorkspace(async (root, output) => {
    for (const captures of [[[]], [[entry(1, 0)], []]]) {
      await assert.rejects(() => summarizeBrowserCoverage(captures, root, output), /Empty browser coverage capture/);
    }
  });
});
