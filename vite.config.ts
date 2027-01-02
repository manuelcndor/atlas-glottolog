import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { PAGE_META } from './src/lib/pageMeta';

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

const SITE_URL = 'https://atlas-glottolog.cloud.run';
const META_MARK = '<!--page-meta-->';

type PageLang = keyof typeof PAGE_META;

function renderPageMeta(lang: PageLang): string {
  const { title, description, locale } = PAGE_META[lang];
  const image = `${SITE_URL}/og/${lang}.jpg`;
  const property = (name: string, content: string) =>
    `<meta property="og:${name}" content="${content}" />`;
  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    property('type', 'website'),
    property('site_name', title.split(' — ')[0]),
    property('title', title.split(' — ')[0]),
    property('description', description),
    property('url', `${SITE_URL}/?lang=${lang}`),
    property('locale', locale),
    property('image', image),
    property('image:width', '1200'),
    property('image:height', '630'),
    property('image:alt', description),
    '<meta name="twitter:card" content="summary_large_image" />',
    ...Object.keys(PAGE_META).map(
      (other) => `<link rel="alternate" hreflang="${other}" href="${SITE_URL}/?lang=${other}" />`,
    ),
  ].join('\n    ');
}

/**
 * Apps that preview links never run the page's code, so each language gets its own index.html
 * with its title, text and picture. The server picks one.
 */
function localizedPages(): Plugin {
  let outDir = 'dist';
  return {
    name: 'atlas-localized-pages',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    transformIndexHtml: {
      order: 'post',
      // The build keeps the mark until every language has its copy
      handler: (html, { server }) =>
        server ? html.replace(META_MARK, renderPageMeta('en')) : html,
    },
    closeBundle: {
      order: 'pre',
      async handler() {
        const template = await readFile(path.join(outDir, 'index.html'), 'utf8');
        if (!template.includes(META_MARK)) throw new Error('index.html lost its page-meta mark');
        for (const lang of Object.keys(PAGE_META) as PageLang[]) {
          const html = template
            .replace(META_MARK, renderPageMeta(lang))
            .replace('<html lang="en">', `<html lang="${lang}">`);
          const file = lang === 'en' ? 'index.html' : `index.${lang}.html`;
          await writeFile(path.join(outDir, file), html);
        }
      },
    },
  };
}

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
    closeBundle: {
      // After the pages of each language are written
      order: 'post',
      sequential: true,
      async handler() {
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
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localizedPages(), precompress()],
  define: {
    __DATA_VERSION__: JSON.stringify(dataVersion),
  },
  server: {
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
});
