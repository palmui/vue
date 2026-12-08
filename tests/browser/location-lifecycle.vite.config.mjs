import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
export default defineConfig({
  root:fileURLToPath(new URL('../..',import.meta.url)),
  build:{
    outDir:'dist/location-lifecycle',
    emptyOutDir:true,
    rolldownOptions:{input:fileURLToPath(new URL('./location-lifecycle.html',import.meta.url))},
  },
});
