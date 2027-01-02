import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { get, type IncomingMessage } from 'node:http';
import { fileURLToPath } from 'node:url';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { PAGE_META } from '../src/lib/pageMeta';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = 20000 + Math.floor(Math.random() * 20000);
let server: ChildProcess;

interface Reply {
  status: number;
  headers: IncomingMessage['headers'];
  body: Buffer;
}

// node:http instead of fetch: it neither decompresses nor normalizes paths
function request(path: string, headers: Record<string, string> = {}): Promise<Reply> {
  return new Promise((resolve, reject) => {
    get({ host: '127.0.0.1', port, path, headers }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () =>
        resolve({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks) }),
      );
    }).on('error', reject);
  });
}

if (!existsSync(`${root}dist/index.html`)) {
  test.skip('server (needs `bun run build` first)', () => {});
} else {
  describe('server', () => {
    beforeAll(async () => {
      server = spawn('node', ['server.js'], {
        cwd: root,
        env: { ...process.env, PORT: String(port) },
      });
      for (let i = 0; i < 50; i += 1) {
        if (await request('/api/health').then(({ status }) => status === 200, () => false)) return;
        await Bun.sleep(100);
      }
      throw new Error('The server did not start');
    });
    afterAll(() => {
      server.kill();
    });

    const version = readFileSync(`${root}dist/data-version.txt`, 'utf8');
    const overview = readFileSync(`${root}public/data/overview.json`, 'utf8');

    test('serves the copy each browser accepts, all with the same content', async () => {
      const url = `/data/overview.json?v=${version}`;
      const br = await request(url, { 'accept-encoding': 'gzip, deflate, br, zstd' });
      const gz = await request(url, { 'accept-encoding': 'gzip' });
      const plain = await request(url);
      expect(br.headers['content-encoding']).toBe('br');
      expect(gz.headers['content-encoding']).toBe('gzip');
      expect(plain.headers['content-encoding']).toBeUndefined();
      expect(brotliDecompressSync(br.body).toString()).toBe(overview);
      expect(gunzipSync(gz.body).toString()).toBe(overview);
      expect(plain.body.toString()).toBe(overview);
      for (const reply of [br, gz, plain]) {
        expect(reply.headers['content-type']?.toLowerCase()).toBe('application/json; charset=utf-8');
        expect(reply.headers.vary).toContain('Accept-Encoding');
      }
    });

    test('keeps data for good only under the version it belongs to', async () => {
      const cache = async (url: string) => (await request(url)).headers['cache-control'];
      expect(await cache(`/data/overview.json?v=${version}`)).toContain('immutable');
      expect(await cache('/data/overview.json?v=old')).toBe('no-cache');
      expect(await cache('/data/overview.json')).toBe('no-cache');
      expect(await cache('/')).toBe('no-cache');
    });

    test('answers pages with HTML and missing files with a real 404', async () => {
      for (const path of ['/', '/index.html', '/?view=tree3d&family=indo1319', '/some/page']) {
        const page = await request(path, { 'accept-encoding': 'br' });
        expect(page.status).toBe(200);
        expect(page.headers['content-type']?.toLowerCase()).toBe('text/html; charset=utf-8');
        expect(brotliDecompressSync(page.body).toString()).toContain('<div id="root">');
      }
      for (const path of ['/data/nope.json', '/api/nope', '/assets/nope.js', '/nope.txt']) {
        expect((await request(path)).status).toBe(404);
      }
      for (const path of ['/../package.json', '/%2e%2e/package.json', '/data/../../server.js', '/%']) {
        expect((await request(path)).status).toBeGreaterThanOrEqual(400);
      }
    });

    test('gives shared links the title, text and picture of their language', async () => {
      const pages = [
        ['/?lang=es', {}, 'es'],
        ['/', { 'accept-language': 'es-PE,es;q=0.9,en;q=0.8' }, 'es'],
        ['/?lang=ru', { 'accept-language': 'es' }, 'ru'],
        ['/', { 'accept-language': 'de' }, 'en'],
        ['/?lang=../x', {}, 'en'],
      ] as const;
      for (const [path, headers, lang] of pages) {
        const page = await request(path, headers);
        const html = page.body.toString();
        expect(html).toContain(`<html lang="${lang}">`);
        expect(html).toContain(`<title>${PAGE_META[lang].title}</title>`);
        expect(html).toContain(`/og/${lang}.jpg`);
        expect(page.headers.vary).toContain('Accept-Language');
        expect((await request(`/og/${lang}.jpg`)).headers['content-type']).toBe('image/jpeg');
      }
    });

    test('sends the security headers, and the policy allows the theme script', async () => {
      const { headers, body } = await request('/');
      const policy = String(headers['content-security-policy']);
      const inline = [...body.toString().matchAll(/<script>([\s\S]*?)<\/script>/g)];
      expect(inline).toHaveLength(1);
      const hash = new Bun.CryptoHasher('sha256').update(inline[0][1]).digest('base64');
      expect(policy).toContain(`'sha256-${hash}'`);
      expect(policy).not.toContain('unsafe-eval');
      expect(headers['x-content-type-options']).toBe('nosniff');
      expect(headers['x-powered-by']).toBeUndefined();
    });
  });
}
