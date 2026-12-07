import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath } from 'node:url';
export default defineConfig({plugins:[vue()],experimental:{renderBuiltUrl(filename,context){if(context.hostType==='js'&&context.type==='asset')return {relative:true};return undefined}},build:{lib:{entry:fileURLToPath(new URL('./src/index.ts',import.meta.url)),formats:['es'],fileName:()=> 'index.js'},rolldownOptions:{external: id=>id==='vue'||id==='@tabler/icons-vue'||id.startsWith('@palmui/')},sourcemap:true}});
