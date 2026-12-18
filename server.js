import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import visitHandler from './api/analytics/visit.js';
import downloadHandler from './api/download.js';
import appEventHandler from './api/app-event.js';
import appUpdateHandler from './api/app-update.js';
import sitemapHandler from './api/sitemap.js';
import appPageHandler from './api/app-page.js';
import r2DownloadHandler from './api/r2-download.js';
import r2UploadUrlHandler from './api/r2-upload-url.js';
import r2VerifyHandler from './api/r2-verify.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', true);
const PORT = Number(process.env.PORT) || 3000;

const STATIC_FILES = {
  indexHtml: path.join(__dirname, 'index.html'),
  projectsHtml: path.join(__dirname, 'projects.html'),
  projectsJs: path.join(__dirname, 'projects.js'),
  projectsCss: path.join(__dirname, 'projects.css'),
  adminHtml: path.join(__dirname, 'admin.html'),
  adminJs: path.join(__dirname, 'admin.js'),
  storeJs: path.join(__dirname, 'store.js'),
  iconsJs: path.join(__dirname, 'icons.js'),
  socialIconsJs: path.join(__dirname, 'social-icons.js'),
  platformThemeJs: path.join(__dirname, 'platform-theme.js'),
  stylesCss: path.join(__dirname, 'styles.css'),
  storefrontCss: path.join(__dirname, 'storefront.css'),
  adminCss: path.join(__dirname, 'admin.css'),
  supabasePublicJs: path.join(__dirname, 'supabase-public.js'),
  supabaseClientJs: path.join(__dirname, 'supabase-client.js'),
  robotsTxt: path.join(__dirname, 'robots.txt')
};

app.all('/api/analytics/visit', (req, res, next) => {
  Promise.resolve(visitHandler(req, res)).catch(next);
});

app.all('/api/download', (req, res, next) => {
  Promise.resolve(downloadHandler(req, res)).catch(next);
});

app.all('/api/app-event', (req, res, next) => {
  Promise.resolve(appEventHandler(req, res)).catch(next);
});

app.all('/api/app-update', (req, res, next) => {
  Promise.resolve(appUpdateHandler(req, res)).catch(next);
});

app.all('/api/r2-download', (req, res, next) => {
  Promise.resolve(r2DownloadHandler(req, res)).catch(next);
});

app.all('/api/r2-upload-url', (req, res, next) => {
  Promise.resolve(r2UploadUrlHandler(req, res)).catch(next);
});

app.all('/api/r2-verify', (req, res, next) => {
  Promise.resolve(r2VerifyHandler(req, res)).catch(next);
});

app.all(['/sitemap.xml', '/api/sitemap'], (req, res, next) => {
  Promise.resolve(sitemapHandler(req, res)).catch(next);
});

app.get('/robots.txt', (req, res) => {
  res.type('text/plain; charset=utf-8').sendFile(STATIC_FILES.robotsTxt);
});

app.use(['/lib', '/api', '/dist'], (req, res) => {
  res.status(404).type('application/json; charset=utf-8').send(JSON.stringify({ ok: false, error: 'Not Found' }));
});

app.use((req, res, next) => {
  const base = path.basename(req.path || '').toLowerCase();
  if (base.startsWith('.') || ['server.js', 'package.json', 'package-lock.json', 'bun.lock', 'vercel.json', 'metadata.json', 'readme.md', 'debug.keystore'].includes(base)) {
    res.status(404).type('text/plain; charset=utf-8').send('Not Found');
    return;
  }
  next();
});

app.get('/apps/:slug', (req, res, next) => {
  Promise.resolve(appPageHandler(req, res)).catch(next);
});

app.get(['/', '/index.html'], (req, res, next) => {
  if (req.query && typeof req.query.app === 'string' && req.query.app.trim()) {
    Promise.resolve(appPageHandler(req, res)).catch(next);
    return;
  }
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

app.get('/social-icons.js', (req, res) => {
  res.type('application/javascript; charset=utf-8').sendFile(STATIC_FILES.socialIconsJs);
});

app.get('/platform-theme.js', (req, res) => {
  res.type('application/javascript; charset=utf-8').sendFile(STATIC_FILES.platformThemeJs);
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

app.get('/projects', (req, res) => res.sendFile(STATIC_FILES.projectsHtml));
app.get('/projects.js', (req, res) => res.type('application/javascript; charset=utf-8').sendFile(STATIC_FILES.projectsJs));
app.get('/projects.css', (req, res) => res.type('text/css; charset=utf-8').sendFile(STATIC_FILES.projectsCss));

app.use(express.static(__dirname, { dotfiles: 'ignore' }));

app.use((req, res) => {
  if (/\.[a-z0-9]+$/i.test(req.path)) {
    res.status(404).type('text/plain; charset=utf-8').send('Not Found');
    return;
  }
  res.type('text/html; charset=utf-8').sendFile(STATIC_FILES.indexHtml);
});

app.use((err, req, res, _next) => {
  console.error('Unhandled server error:', err?.message || err);
  if (res.headersSent) return;
  if (String(req.path || '').startsWith('/api/')) {
    res.status(500).type('application/json; charset=utf-8').send(JSON.stringify({ ok: false, error: 'Internal Server Error' }));
    return;
  }
  res.status(500).type('text/plain; charset=utf-8').send('Internal Server Error');
});

if (!process.env.VERCEL) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

export default app;
