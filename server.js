import compression from 'compression';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const distDir = path.join(__dirname, 'dist');
const dataDir = path.join(distDir, 'data');
const indexHtmlPath = path.join(distDir, 'index.html');

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

const app = express();
app.disable('x-powered-by');
app.use(compression());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', dataset: 'Glottolog 5.4' });
});

app.use(
  '/data',
  express.static(dataDir, {
    maxAge: '1d',
    fallthrough: true,
    setHeaders(res, filePath) {
      if (filePath.endsWith('.json')) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
      }
    },
  }),
);

// Always return JSON 404 for missing /api/* or /data/* routes, never HTML.
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use('/data', (_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use(
  express.static(distDir, {
    maxAge: '1h',
    index: false,
    setHeaders(res, filePath) {
      if (filePath.includes(`${path.sep}assets${path.sep}`)) {
        res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
      }
    },
  }),
);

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
app.get('*', (_req, res) => {
  if (!fs.existsSync(indexHtmlPath)) {
    res.status(503).json({ error: 'Build not found. Run npm run build first.' });
    return;
  }
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(indexHtmlPath);
});

app.listen(port, host, () => {
  console.log(`Atlas Filogenético de Lenguas disponible en http://localhost:${port}`);
});
