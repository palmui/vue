import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
import {keepFlagAssets} from '../../vite.config.mjs';
export default defineConfig({
  root:fileURLToPath(new URL('../..',import.meta.url)),
  build:{
    outDir:'dist/location-lifecycle',
    emptyOutDir:true,
    assetsInlineLimit:keepFlagAssets,
    rolldownOptions:{input:fileURLToPath(new URL('./location-lifecycle.html',import.meta.url))},
  },
});
