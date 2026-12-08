import {defineConfig} from 'vite';

// Retain the package's separate SVG resources when a consuming Vite
// application transforms new URL(..., import.meta.url).
export const keepFlagAssets = path => /[/\\]flags[/\\][a-z]{2}\.svg$/i.test(path) ? false : undefined;
export default defineConfig({
  build:{assetsInlineLimit:keepFlagAssets},
  optimizeDeps:{exclude:['@palmui/vue-select']},
});
