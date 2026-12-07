import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath } from 'node:url';
export default defineConfig({plugins:[vue()],build:{lib:{entry:fileURLToPath(new URL('./src/index.ts',import.meta.url)),formats:['es'],fileName:()=> 'index.js'},rolldownOptions:{external: id=>id==='vue'||id==='imask'||id.startsWith('libphonenumber-js')||id==='@tabler/icons-vue'||id.startsWith('@palmui/')},sourcemap:true}});
