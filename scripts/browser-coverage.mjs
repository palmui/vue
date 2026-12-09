import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { realpathSync } from 'node:fs';
import { join, relative, resolve, isAbsolute, sep } from 'node:path';
import v8Coverage from '@bcoe/v8-coverage';
import v8ToIstanbul from 'v8-to-istanbul';
import istanbul from 'istanbul-lib-coverage';

export async function collectFiles(root, predicate) {
  const result = [];
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const path = join(root, entry.name);
    if (entry.isDirectory()) result.push(...await collectFiles(path, predicate));
    else if (entry.isFile() && predicate(path)) result.push(path);
  }
  return result.sort();
}

export async function workspaceModules(root) {
  const modules = new Set();
  for (const entry of await readdir(join(root, 'packages'), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const directory = join(root, 'packages', entry.name);
    const manifest = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'));
    if (!/^@palmui\/vue(?:-|$)/.test(manifest.name)) continue;
    const compiled = await collectFiles(join(directory, 'dist'), path => path.endsWith('.js'));
    if (!compiled.length) throw new Error('Missing compiled JavaScript for ' + manifest.name);
    for (const path of compiled) modules.add(relative(root, path).split(sep).join('/'));
  }
  if (!modules.size) throw new Error('No Vue workspace modules found');
  return modules;
}

// Match only real files inside this workspace's compiled Vue packages.
// Neither Vanilla dependencies nor Vite optimizer chunks belong to this report.
export function vueModuleKey(url, root, inventory) {
  try {
    const parsed = new URL(url);
    if (parsed.origin !== 'http://127.0.0.1:5174') return;
    const path = decodeURIComponent(parsed.pathname);
    if (!path.endsWith('.js')) return;
    const absolute = path.startsWith('/@fs/')
      ? resolve(/^\/[A-Za-z]:\//.test(path.slice(4)) && process.platform === 'win32' ? path.slice(5) : path.slice(4))
      : resolve(root, '.' + path);
    const key = relative(realpathSync(root), realpathSync(absolute)).split(sep).join('/');
    if (isAbsolute(key) || key.startsWith('../')) return;
    return inventory.has(key) ? key : undefined;
  } catch { return undefined; }
}

export async function summarizeBrowserCoverage(captures, root, outputRoot) {
  const expected = await workspaceModules(root);
  if (!captures.length) throw new Error('Missing browser captures');
  if (captures.some(entries => !Array.isArray(entries) || entries.length === 0)) throw new Error('Empty browser coverage capture');
  const scripts = new Map();
  for (const entries of captures) {
    for (const entry of entries) {
      const key = vueModuleKey(entry.url, root, expected);
      if (!key) throw new Error('Unexpected browser coverage URL: ' + entry.url);
      if (typeof entry.source !== 'string' || !entry.functions.length) throw new Error('Missing source or ranges: ' + key);
      const group = scripts.get(key) ?? { source: entry.source, profiles: [] };
      if (group.source !== entry.source) throw new Error('Different served sources for the same module: ' + key);
      group.profiles.push({ result: [{ scriptId: '0', url: key, functions: entry.functions }] });
      scripts.set(key, group);
    }
  }
  if (!scripts.size) throw new Error('No compiled Vue workspace modules observed');
  const missing = [...expected].filter(key => !scripts.has(key)).sort();
  const map = istanbul.createCoverageMap({});
  const rows = [], packageMaps = new Map();
  for (const [key, group] of [...scripts].sort(([a], [b]) => a.localeCompare(b))) {
    // These are served compiled JS ranges, not source-level SFC branch counts.
    const source = group.source.replace(/\/\/[#@]\s*sourceMappingURL=[^\r\n]*/g, match => ' '.repeat(match.length));
    const { result } = v8Coverage.mergeProcessCovs(group.profiles);
    if (result.length !== 1) throw new Error('Cannot merge V8 coverage: ' + key);
    const target = resolve(outputRoot, 'served', key);
    await mkdir(resolve(target, '..'), { recursive: true });
    await writeFile(target, source);
    const converter = v8ToIstanbul(target, 0, { source });
    await converter.load();
    converter.applyCoverage(result[0].functions);
    const coverage = converter.toIstanbul();
    if (Object.keys(coverage).length !== 1 || !Object.hasOwn(coverage, target)) throw new Error('Unexpected source map conversion: ' + key);
    map.merge(coverage);
    const packageName = key.split('/')[1];
    const packageMap = packageMaps.get(packageName) ?? istanbul.createCoverageMap({});
    packageMap.merge(coverage);
    packageMaps.set(packageName, packageMap);
    const summary = map.fileCoverageFor(target).toSummary().toJSON();
    rows.push({ file: key, lines: summary.lines, functions: summary.functions, v8Blocks: summary.branches });
  }
  const packages = [...new Set([...expected].map(key => key.split('/')[1]))].sort().map(name => {
    const prefix = 'packages/' + name + '/dist/';
    const compiledModules = [...expected].filter(key => key.startsWith(prefix)).length;
    const unobservedModules = missing.filter(key => key.startsWith(prefix));
    const summary = packageMaps.get(name)?.getCoverageSummary().toJSON();
    return { name, compiledModules, observedModules: compiledModules - unobservedModules.length, unobservedModules,
      ...(summary ? { lines: summary.lines, functions: summary.functions, v8Blocks: summary.branches } : {}) };
  });
  const summary = map.getCoverageSummary().toJSON();
  const report = { scope: missing.length ? 'observed modules only' : 'all compiled Vue workspace modules',
    compiledModules: expected.size, observedModules: rows.length, unobservedModules: missing, captures: captures.length,
    packages, modules: rows, lines: summary.lines, functions: summary.functions, v8Blocks: summary.branches };
  await mkdir(outputRoot, { recursive: true });
  await writeFile(join(outputRoot, 'summary.json'), JSON.stringify(report, null, 2));
  await writeFile(join(outputRoot, 'coverage-final.json'), JSON.stringify(map.toJSON()));
  return report;
}
