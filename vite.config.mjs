import {defineConfig} from 'vite';
import {readdirSync, readFileSync} from 'node:fs';

// Retain the package's separate SVG resources when a consuming Vite
// application transforms new URL(..., import.meta.url).
export const keepFlagAssets = path => /[/\\]flags[/\\][a-z]{2}\.svg$/i.test(path) ? false : undefined;
// A diagnostic run must not collapse our own workspace bundles into
// the dependency optimizer's generated chunks. Ordinary development and
// production builds retain their previous configuration.
const coveragePackages = process.env.PALMUI_BROWSER_COVERAGE === '1'
  ? readdirSync(new URL('./packages/', import.meta.url), { withFileTypes: true })
      .filter(entry => entry.isDirectory())
      .flatMap(entry => {
        const manifest = JSON.parse(readFileSync(new URL('./packages/' + entry.name + '/package.json', import.meta.url), 'utf8'));
        const subpaths = Object.keys(manifest.exports ?? {})
          .filter(key => key.startsWith('./') && !key.includes('*') && !key.endsWith('.json') && !key.endsWith('.css'))
          .map(key => manifest.name + key.slice(1));
        return [manifest.name, ...subpaths];
      })
  : [];
export default defineConfig({
  build:{assetsInlineLimit:keepFlagAssets},
  ...(coveragePackages.length ? { cacheDir: 'node_modules/.vite-coverage' } : {}),
  optimizeDeps:{
    exclude:[...new Set(['@palmui/vue-select', ...coveragePackages])],
    // Discover the complete diagnostic fixture import graph on startup.
    // Avoid successive lazy dependency discoveries invalidating an open page.
    ...(coveragePackages.length ? { entries: ['tests/browser/*.html'], holdUntilCrawlEnd: true } : {}),
  },
});
