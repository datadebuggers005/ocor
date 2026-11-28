import express from 'express';
import https from 'https';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveUpstreamHost(rawUrl?: string): string {
  const value = (rawUrl || 'https://better-urban-production.up.railway.app').trim();
  try {
    return new URL(value.startsWith('http') ? value : `https://${value}`).hostname;
  } catch {
    return 'better-urban-production.up.railway.app';
  }
}

const UPSTREAM_HOST = resolveUpstreamHost(process.env.OCOR_BACKEND_URL);
const PORT = Number(process.env.PORT || 3000);
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGIN || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

function applyCorsHeaders(req: express.Request, res: express.Response): boolean {
  const origin = req.headers.origin;
  if (!origin || ALLOWED_ORIGINS.length === 0) return false;
  if (ALLOWED_ORIGINS.includes('*') || ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization,Content-Type');
    return true;
  }
  return false;
}

function proxyToUpstream(req: express.Request, res: express.Response) {
  applyCorsHeaders(req, res);
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  const headers: Record<string, string | string[]> = {};
  for (const [key, value] of Object.entries(req.headers)) {
    if (!value) continue;
    const lower = key.toLowerCase();
    if (lower === 'host' || lower === 'connection' || lower === 'origin' || lower === 'referer') {
      continue;
    }
    headers[key] = value;
  }
  headers['host'] = UPSTREAM_HOST;

  const options: https.RequestOptions = {
    hostname: UPSTREAM_HOST,
    port: 443,
    path: req.originalUrl,
    method: req.method,
    headers,
  };

  const upstreamReq = https.request(options, (upstreamRes) => {
    const status = upstreamRes.statusCode || 502;
    const resHeaders: Record<string, string | string[]> = {};
    for (const [k, v] of Object.entries(upstreamRes.headers)) {
      if (
        v !== undefined &&
        k.toLowerCase() !== 'transfer-encoding' &&
        !k.toLowerCase().startsWith('access-control-')
      ) {
        resHeaders[k] = v;
      }
    }
    res.writeHead(status, resHeaders);
    upstreamRes.pipe(res);
  });

  upstreamReq.on('error', (err) => {
    console.error('Upstream proxy error:', err.message);
    if (!res.headersSent) {
      res.status(502).json({ detail: 'Unable to reach civic API server.' });
    } else {
      res.end();
    }
  });

  req.pipe(upstreamReq);
}

async function startServer() {
  const app = express();

  // Proxy /api and /uploads directly to the OCOR backend (avoids browser CORS blocks)
  app.use('/api', proxyToUpstream);
  app.use('/uploads', proxyToUpstream);

  app.get('/local-health', (req, res) => {
    applyCorsHeaders(req, res);
    res.json({ ok: true, upstream: UPSTREAM_HOST });
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OCOR server listening on http://0.0.0.0:${PORT} -> upstream ${UPSTREAM_HOST}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
