import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

// Vue's compiler emits Component.vue.d.ts. A relative .vue.js specifier
// resolves to that file under both TypeScript NodeNext and Bundler.
// Runtime exports are bundled separately in dist/index.js.
const root = resolve(process.argv[2] ?? 'dist');
function visit(folder) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) { visit(path); continue; }
    if (!entry.name.endsWith('.d.ts')) continue;
    const source = readFileSync(path, 'utf8');
    const result = source.replace(/(['"])(\.\.?\/[^'"\r\n]+\.vue)\1/g, (match, quote, specifier) => {
      const declaration = resolve(dirname(path), specifier + '.d.ts');
      if (!existsSync(declaration)) throw new Error('Missing Vue declaration: ' + declaration);
      return quote + specifier + '.js' + quote;
    });
    if (source !== result) writeFileSync(path, result);
  }
}
visit(root);
