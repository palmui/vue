import { defineConfig, type Plugin } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

// Library mode can inline small SVGs despite the asset import query. Emit
// physical flag files explicitly so the library does not embed their markup.
function externalFlags(): Plugin {
  const prefix = '\0palmui-flag:';
  return {
    name: 'palmui-external-flags',
    apply: 'build',
    enforce: 'pre',
    async resolveId(source, importer) {
      if (!/^flag-icons\/flags\/4x3\/[a-z]{2}\.svg\?url&no-inline$/.test(source)) return;
      const resolved = await this.resolve(source.split('?')[0]!, importer, { skipSelf: true });
      if (!resolved || resolved.external) throw new Error('Cannot resolve flag asset: ' + source);
      return prefix + resolved.id;
    },
    load(id) {
      if (!id.startsWith(prefix)) return;
      const path = id.slice(prefix.length);
      const reference = this.emitFile({
        type: 'asset',
        fileName: 'flags/' + basename(path),
        source: readFileSync(path),
      });
      return 'export default import.meta.ROLLDOWN_FILE_URL_' + reference;
    },
  };
}

export default defineConfig({
  plugins: [externalFlags(), vue()],
  // Vite resolves emitted asset references against its configured base by
  // default. A published library has no application base: its URLs must
  // resolve relative to the importing module in Node and in browsers.
  experimental: {
    renderBuiltUrl(_filename, context) {
      if (context.hostType === 'js' && context.type === 'asset') return { relative: true };
    },
  },
  build: {
    lib: { entry: fileURLToPath(new URL('./src/index.ts', import.meta.url)), formats: ['es'], fileName: () => 'index.js' },
    rolldownOptions: { external: id => id === 'vue' || id === '@tabler/icons-vue' || id.startsWith('@palmui/') },
    sourcemap: true,
  },
});
