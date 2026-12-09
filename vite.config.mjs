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
    // A cold coverage server can otherwise discover imports in compiled
    // workspace modules while concurrent pages are loading, invalidate the
    // optimized chunks, and return 504 Outdated Optimize Dep.
    // Fix the pre-bundle set to the external JS imports observed in a successful
    // coverage run. Workspace packages themselves stay unbundled and measurable.
    ...(coveragePackages.length ? {
      noDiscovery: true,
      include: [
        '@palmui/booking',
        '@palmui/cards',
        '@palmui/carousel',
        '@palmui/choice',
        '@palmui/color-picker',
        '@palmui/core',
        '@palmui/date-picker',
        '@palmui/disclosure',
        '@palmui/feedback',
        '@palmui/filters',
        '@palmui/filters/calendar',
        '@palmui/forms',
        '@palmui/forms/currency',
        '@palmui/forms/email',
        '@palmui/forms/length',
        '@palmui/forms/number',
        '@palmui/forms/otp',
        '@palmui/forms/phone',
        '@palmui/media',
        '@palmui/modal',
        '@palmui/navigation',
        '@palmui/popover',
        '@palmui/select',
        '@palmui/slider',
        '@palmui/table',
        '@palmui/upload',
        '@shelamkoff/carousel',
        '@shelamkoff/color-picker',
        '@tabler/icons-vue',
        'imask',
        'libphonenumber-js/min',
        'vue',
      ],
    } : {}),
  },
});
