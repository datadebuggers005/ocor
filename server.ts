import express from 'express';
import https from 'https';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const UPSTREAM_HOST = 'better-urban-production.up.railway.app';
const PORT = Number(process.env.PORT || 3000);

function proxyToUpstream(req: express.Request, res: express.Response) {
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
      if (v !== undefined && k.toLowerCase() !== 'transfer-encoding') {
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

  // Proxy /api and /uploads directly to the Railway OCOR backend (avoids browser CORS blocks)
  app.use('/api', proxyToUpstream);
  app.use('/uploads', proxyToUpstream);

  app.get('/local-health', (_req, res) => {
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
    console.log(`OCOR server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
