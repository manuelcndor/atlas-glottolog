import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const DATA_DIR = path.resolve('public/data');

/** Changes whenever any dataset file changes, so browsers never pair a new app with old data. */
function hashDataset(): string {
  const hash = createHash('sha256');
  const files = readdirSync(DATA_DIR, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.json'))
    .sort();
  for (const file of files) {
    hash.update(file).update(readFileSync(path.join(DATA_DIR, file)));
  }
  return hash.digest('hex').slice(0, 12);
}

const dataVersion = hashDataset();

/** Writes .br and .gz copies once at build time, so the server never compresses on each visit. */
function precompress(): Plugin {
  const brotli = promisify(brotliCompress);
  const gz = promisify(gzip);
  let outDir = 'dist';
  return {
    name: 'atlas-precompress',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    async closeBundle() {
      await writeFile(path.join(outDir, 'data-version.txt'), dataVersion);
      const files = (await readdir(outDir, { recursive: true })).filter((file) =>
        /\.(html|js|css|json|svg)$/.test(file),
      );
      await Promise.all(
        files.map(async (file) => {
          const target = path.join(outDir, file);
          const source = await readFile(target);
          if (source.length < 1024) return;
          const [br, zipped] = await Promise.all([
            brotli(source, {
              params: {
                [constants.BROTLI_PARAM_QUALITY]: 11,
                [constants.BROTLI_PARAM_SIZE_HINT]: source.length,
              },
            }),
            gz(source, { level: 9 }),
          ]);
          await Promise.all([writeFile(`${target}.br`, br), writeFile(`${target}.gz`, zipped)]);
        }),
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), precompress()],
  define: {
    __DATA_VERSION__: JSON.stringify(dataVersion),
  },
  server: {
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
});
