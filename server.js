import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import sitemapHandler from './api/sitemap.js';
import appUpdateHandler from './api/app-update.js';
import downloadHandler from './api/download.js';
import appEventHandler from './api/app-event.js';
import visitAnalyticsHandler from './api/analytics/visit.js';
import r2UploadUrlHandler from './api/r2-upload-url.js';
import r2VerifyHandler from './api/r2-verify.js';
import r2DownloadHandler from './api/r2-download.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.join(__dirname, 'dist');
const indexFile = path.join(distDir, 'index.html');
const adminFile = path.join(distDir, 'admin.html');

if (!existsSync(indexFile) || !existsSync(adminFile)) {
  console.error('Build output is missing. Run "npm run build" before starting the local server.');
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);

function route(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
  };
}

// Keep API request bodies as raw streams. The shared readJsonBody helper
// validates size and parses JSON consistently with Vercel serverless routes.
app.all('/api/sitemap', route(sitemapHandler));
app.all('/sitemap.xml', route(sitemapHandler));
app.all('/api/app-update', route(appUpdateHandler));
app.all('/api/download', route(downloadHandler));
app.all('/api/app-event', route(appEventHandler));
app.all('/api/analytics/visit', route(visitAnalyticsHandler));
app.all('/api/r2-upload-url', route(r2UploadUrlHandler));
app.all('/api/r2-verify', route(r2VerifyHandler));
app.all('/api/r2-download', route(r2DownloadHandler));

// Clean URLs used by the hosted Vercel site.
app.get('/admin', (req, res) => res.sendFile(adminFile));
app.get('/apps/:slug', (req, res) => res.sendFile(indexFile));
app.get('/category/:slug', (req, res) => res.sendFile(indexFile));

app.use(express.static(distDir, {
  dotfiles: 'deny',
  index: 'index.html',
  fallthrough: true
}));

app.use((req, res) => {
  res.status(404).type('text/plain').send('Not Found');
});

app.use((err, req, res, next) => {
  console.error('Local development server error:', err?.stack || err?.message || err);
  if (res.headersSent) {
    next(err);
    return;
  }
  res.status(500).json({
    ok: false,
    error: 'Internal server error'
  });
});

const port = Number.parseInt(process.env.PORT || '3000', 10);
app.listen(port, '0.0.0.0', () => {
  console.log(`Nasser Apps local server listening on http://0.0.0.0:${port}`);
});
