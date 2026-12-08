import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath } from 'node:url';
export default defineConfig({plugins:[vue()],build:{lib:{entry:{index:fileURLToPath(new URL('./src/index.ts',import.meta.url)),'nav-menu':fileURLToPath(new URL('./src/nav-menu.ts',import.meta.url))},formats:['es'],fileName:(_format,name)=>name+'.js'},rolldownOptions:{external: id=>id==='vue'||id==='imask'||id==='@tabler/icons-vue'||id.startsWith('@palmui/')},sourcemap:true}});
