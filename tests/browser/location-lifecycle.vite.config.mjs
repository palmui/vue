import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
export default defineConfig({
  root:fileURLToPath(new URL('../..',import.meta.url)),
  build:{
    outDir:'dist/location-lifecycle',
    emptyOutDir:true,
    assetsInlineLimit:path=>/[/\\\\]flags[/\\\\][a-z]{2}\\.svg$/i.test(path)?false:undefined,
    rolldownOptions:{input:fileURLToPath(new URL('./location-lifecycle.html',import.meta.url))},
  },
});
