import 'dotenv/config';

import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import visitHandler from './api/analytics/visit.js';
import downloadHandler from './api/download.js';
import appEventHandler from './api/app-event.js';
import appUpdateHandler from './api/app-update.js';
import sitemapHandler from './api/sitemap.js';
import r2UploadUrlHandler from './api/r2-upload-url.js';
import r2VerifyHandler from './api/r2-verify.js';
import r2DownloadHandler from './api/r2-download.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const PORT = Number.parseInt(process.env.PORT || '3000', 10);

app.disable('x-powered-by');
app.set('trust proxy', true);

const STATIC_FILES = {
  indexHtml: path.join(__dirname, 'index.html'),
  adminHtml: path.join(__dirname, 'admin.html'),
  adminJs: path.join(__dirname, 'admin.js'),
  storeJs: path.join(__dirname, 'store.js'),
  iconsJs: path.join(__dirname, 'icons.js'),
  stylesCss: path.join(__dirname, 'styles.css'),
  storefrontCss: path.join(__dirname, 'storefront.css'),
  adminCss: path.join(__dirname, 'admin.css'),
  supabasePublicJs: path.join(__dirname, 'supabase-public.js'),
  supabaseClientJs: path.join(__dirname, 'supabase-client.js'),
  robotsTxt: path.join(__dirname, 'robots.txt')
};

function route(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
  };
}

// Mount the same API handlers used by Vercel. Do not add a JSON body parser:
// readJsonBody() and telemetry signature validation consume the raw request stream.
app.all('/api/analytics/visit', route(visitHandler));
app.all('/api/download', route(downloadHandler));
app.all('/api/app-event', route(appEventHandler));
app.all('/api/app-update', route(appUpdateHandler));
app.all(['/sitemap.xml', '/api/sitemap'], route(sitemapHandler));
app.all('/api/r2-upload-url', route(r2UploadUrlHandler));
app.all('/api/r2-verify', route(r2VerifyHandler));
app.all('/api/r2-download', route(r2DownloadHandler));

app.get('/robots.txt', (req, res) => {
  res.type('text/plain; charset=utf-8').sendFile(STATIC_FILES.robotsTxt);
});

// SPA routes mirror the Vercel rewrites. The storefront resolves the slug client-side.
app.get(['/apps/:slug', '/category/:slug'], (req, res) => {
  res.type('text/html; charset=utf-8').sendFile(STATIC_FILES.indexHtml);
});

app.get(['/', '/index.html'], (req, res) => {
  res.type('text/html; charset=utf-8').sendFile(STATIC_FILES.indexHtml);
});

app.get(['/admin', '/admin.html'], (req, res) => {
  res.type('text/html; charset=utf-8').sendFile(STATIC_FILES.adminHtml);
});

app.get('/admin.js', (req, res) => {
  res.type('application/javascript; charset=utf-8').sendFile(STATIC_FILES.adminJs);
});

app.get('/store.js', (req, res) => {
  res.type('application/javascript; charset=utf-8').sendFile(STATIC_FILES.storeJs);
});

app.get('/icons.js', (req, res) => {
  res.type('application/javascript; charset=utf-8').sendFile(STATIC_FILES.iconsJs);
});

app.get('/styles.css', (req, res) => {
  res.type('text/css; charset=utf-8').sendFile(STATIC_FILES.stylesCss);
});

app.get('/storefront.css', (req, res) => {
  res.type('text/css; charset=utf-8').sendFile(STATIC_FILES.storefrontCss);
});

app.get('/admin.css', (req, res) => {
  res.type('text/css; charset=utf-8').sendFile(STATIC_FILES.adminCss);
});

app.get('/supabase-public.js', (req, res) => {
  res.type('application/javascript; charset=utf-8').sendFile(STATIC_FILES.supabasePublicJs);
});

app.get('/supabase-client.js', (req, res) => {
  res.type('application/javascript; charset=utf-8').sendFile(STATIC_FILES.supabaseClientJs);
});

app.use(['/lib', '/api', '/dist'], (req, res) => {
  res.status(404).type('application/json; charset=utf-8').json({
    ok: false,
    error: 'Not Found'
  });
});

// Do not expose dotfiles, project metadata, or local environment files.
app.use((req, res, next) => {
  const base = path.basename(req.path || '').toLowerCase();
  const blocked = [
    'server.js',
    'package.json',
    'package-lock.json',
    'bun.lock',
    'vercel.json',
    'metadata.json',
    'readme.md',
    'debug.keystore'
  ];

  if (base.startsWith('.') || blocked.includes(base)) {
    res.status(404).type('text/plain; charset=utf-8').send('Not Found');
    return;
  }

  next();
});

app.use(express.static(__dirname, {
  dotfiles: 'deny',
  index: false,
  fallthrough: true
}));

app.use((req, res) => {
  if (/\.[a-z0-9]+$/i.test(req.path)) {
    res.status(404).type('text/plain; charset=utf-8').send('Not Found');
    return;
  }
  res.type('text/html; charset=utf-8').sendFile(STATIC_FILES.indexHtml);
});

app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err?.stack || err?.message || err);
  if (res.headersSent) {
    next(err);
    return;
  }

  if (String(req.path || '').startsWith('/api/')) {
    res.status(500).type('application/json; charset=utf-8').json({
      ok: false,
      error: 'Internal Server Error'
    });
    return;
  }

  res.status(500).type('text/plain; charset=utf-8').send('Internal Server Error');
});

if (!process.env.VERCEL) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Nasser Apps local server running at http://0.0.0.0:${PORT}`);
  });
}

export default app;
