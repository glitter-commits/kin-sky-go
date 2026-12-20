import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { rolldown } from 'rolldown';
import { defineConfig } from 'vite';

function walk(dir) {
  const files = [];
  for (const name of readdirSync(dir)) {
    const abs = path.join(dir, name);
    if (statSync(abs).isDirectory()) files.push(...walk(abs));
    else files.push(abs);
  }
  return files;
}

function kinPwa() {
  return {
    name: 'kin-pwa',
    apply: 'build',
    async closeBundle() {
      const dist = path.resolve('dist');
      const files = walk(dist)
        .map((abs) => '/' + path.relative(dist, abs).split(path.sep).join('/'))
        .filter((rel) => rel !== '/sw.js' && rel !== '/asset-manifest.json')
        .sort();
      const hash = createHash('sha256');
      for (const rel of files) {
        hash.update(rel);
        hash.update(readFileSync(path.join(dist, rel.slice(1))));
      }
      const version = hash.digest('hex').slice(0, 16);
      const bundle = await rolldown({ input: path.resolve('src/sw-entry.js') });
      const generated = await bundle.generate({ format: 'iife', codeSplitting: false });
      await bundle.close();
      const chunk = generated.output.find((item) => item.type === 'chunk') || generated.output[0];
      let code = chunk.code;
      if (!code.includes('__KIN_BUILD_VERSION__')) {
        throw new Error('Service worker bundle is missing the build version token');
      }
      code = code.replaceAll('__KIN_BUILD_VERSION__', version);
      writeFileSync(path.join(dist, 'sw.js'), code);
      writeFileSync(path.join(dist, 'asset-manifest.json'), JSON.stringify({ version, files }, null, 2));
    },
  };
}

export default defineConfig({
  plugins: [kinPwa()],
  build: { emptyOutDir: true },
  server: { host: '127.0.0.1', port: 41773, strictPort: true },
  preview: { host: '127.0.0.1', port: 41773, strictPort: true },
});
