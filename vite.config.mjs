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
      .map(entry => JSON.parse(readFileSync(new URL('./packages/' + entry.name + '/package.json', import.meta.url), 'utf8')).name)
  : [];
export default defineConfig({
  build:{assetsInlineLimit:keepFlagAssets},
  optimizeDeps:{exclude:[...new Set(['@palmui/vue-select', ...coveragePackages])]},
});
