import express from 'express';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const distDir = path.join(__dirname, 'dist');
const indexHtmlPath = path.join(distDir, 'index.html');
const hasBuild = fs.existsSync(indexHtmlPath);

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

const ONE_YEAR = 'public, max-age=31536000, immutable';
const PAGE_LANGS = ['en', 'es', 'ru'];
const ENCODINGS = [
  ['br', '.br'],
  ['gzip', '.gz'],
];

// `vite build` leaves a .br and a .gz next to every large text file
const distFiles = new Set(
  hasBuild
    ? fs
        .readdirSync(distDir, { recursive: true })
        .map((file) => `/${String(file).split(path.sep).join('/')}`)
    : [],
);
const dataVersion = distFiles.has('/data-version.txt')
  ? fs.readFileSync(path.join(distDir, 'data-version.txt'), 'utf8').trim()
  : null;

// The theme script in index.html runs inline; allowing its exact hash keeps every other one blocked
const inlineScriptHashes = hasBuild
  ? [...fs.readFileSync(indexHtmlPath, 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
      ([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`,
    )
  : [];

const SECURITY_HEADERS = {
  'Content-Security-Policy': [
    "default-src 'self'",
    ["script-src 'self'", ...inlineScriptHashes].join(' '),
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=31536000',
};

const app = express();
app.disable('x-powered-by');

app.use((_req, res, next) => {
  res.set(SECURITY_HEADERS);
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', dataset: 'Glottolog 5.4' });
});

/** Points the request at the precompressed copy the browser accepts, if there is one. */
function usePrecompressed(req, res, next) {
  const [pathname, query] = req.url.split('?');
  if (!ENCODINGS.some(([, ext]) => distFiles.has(pathname + ext))) {
    next();
    return;
  }
  res.vary('Accept-Encoding');
  const match = ENCODINGS.find(
    ([encoding, ext]) => distFiles.has(pathname + ext) && req.acceptsEncodings(encoding),
  );
  if (match) {
    const [encoding, ext] = match;
    res.set('Content-Encoding', encoding);
    res.type(path.extname(pathname));
    req.url = pathname + ext + (query === undefined ? '' : `?${query}`);
  }
  next();
}

/** The page in the language of the link or, failing that, of the browser. */
function pageFor(req) {
  const wanted = PAGE_LANGS.includes(req.query.lang) ? req.query.lang : req.acceptsLanguages(PAGE_LANGS);
  const page = `/index.${wanted}.html`;
  return distFiles.has(page) ? page : '/index.html';
}

function cacheControlFor(req) {
  if (req.path.startsWith('/assets/')) return ONE_YEAR;
  if (req.path.startsWith('/data/')) {
    // An open tab can outlive a deploy: only keep for good what matches the version it asked for
    return dataVersion && req.query.v === dataVersion ? ONE_YEAR : 'no-cache';
  }
  return 'public, max-age=3600';
}

app.use(
  (req, res, next) => {
    // index.html and its translations are answered below, always revalidated
    if (/^\/index(\.\w+)?\.html$/.test(req.path)) req.url = '/';
    next();
  },
  usePrecompressed,
  express.static(distDir, {
    index: false,
    redirect: false,
    cacheControl: false,
    setHeaders(res) {
      res.set('Cache-Control', cacheControlFor(res.req));
    },
  }),
);

// Always return JSON 404 for missing /api/* or /data/* routes, never HTML.
app.use(['/api', '/data'], (_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Missing files (stale hashed chunks, robots.txt…) must be real 404s: answering index.html
// with a 200 breaks lazy imports and makes crawlers index pages that do not exist.
app.use((req, res, next) => {
  if (req.path.startsWith('/assets/') || /\.[^/]*$/.test(req.path)) {
    res.status(404).set('Cache-Control', 'no-store').type('text/plain').send('Not found');
    return;
  }
  next();
});

// Express also routes HEAD requests through GET handlers.
app.get(
  '*',
  (req, res, next) => {
    if (!hasBuild) {
      res.status(503).json({ error: 'Build not found. Run npm run build first.' });
      return;
    }
    res.vary('Accept-Language');
    req.url = pageFor(req);
    usePrecompressed(req, res, next);
  },
  (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(distDir, req.url));
  },
);

app.listen(port, host, () => {
  console.log(`Atlas Filogenético de Lenguas disponible en http://localhost:${port}`);
});
