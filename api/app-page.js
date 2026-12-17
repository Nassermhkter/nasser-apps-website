import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeUuid, sanitizeText, setNoStoreHeaders, supabaseRest } from '../lib/analytics-server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INDEX_PATH = path.join(__dirname, '..', 'index.html');
const BASE_URL = 'https://nasser-apps.vercel.app';
const QUERY_TIMEOUT_MS = 7000;

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);
}

function cleanDescription(value, fallback) {
  const text = sanitizeText(typeof value === 'string' ? value : '', 500);
  return (text || fallback).replace(/\s+/g, ' ').slice(0, 300);
}

function replaceMeta(html, selector, replacement) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp('<meta\\s+[^>]*' + escaped + '[^>]*>', 'i');
  return pattern.test(html) ? html.replace(pattern, replacement) : html.replace('</head>', replacement + '\n</head>');
}

function replacePropertyMeta(html, property, content) {
  const safeProperty = escapeHtml(property);
  const replacement = '<meta property="' + safeProperty + '" content="' + escapeHtml(content) + '">';
  const pattern = new RegExp('<meta\\s+property=["\\']' + safeProperty + '["\\'][^>]*>', 'i');
  return pattern.test(html) ? html.replace(pattern, replacement) : html.replace('</head>', replacement + '\n</head>');
}

function setMeta(html, name, content) {
  const safeName = escapeHtml(name);
  const replacement = '<meta name="' + safeName + '" content="' + escapeHtml(content) + '">';
  const pattern = new RegExp('<meta\\s+name=["\\']' + safeName + '["\\'][^>]*>', 'i');
  return pattern.test(html) ? html.replace(pattern, replacement) : html.replace('</head>', replacement + '\n</head>');
}

async function findPublishedApp(slugOrId) {
  const value = String(slugOrId || '').trim().slice(0, 100);
  if (!value || value.includes('..') || value.includes('/')) return null;
  const filter = normalizeUuid(value)
    ? 'id=eq.' + encodeURIComponent(value.toLowerCase())
    : 'slug=eq.' + encodeURIComponent(value);
  const rows = await supabaseRest(
    'apps?select=id,name,name_en,slug,short_description,description,icon_url,screenshots,platform,category_id,updated_at,status&' +
    filter + '&status=eq.published&limit=1',
    { useAnon: true, timeoutMs: QUERY_TIMEOUT_MS }
  );
  return Array.isArray(rows) ? rows[0] || null : null;
}

async function getCategory(categoryId) {
  if (!categoryId) return null;
  try {
    const rows = await supabaseRest(
      'categories?select=name,name_en,slug&id=eq.' + encodeURIComponent(categoryId) + '&limit=1',
      { useAnon: true, timeoutMs: QUERY_TIMEOUT_MS }
    );
    return Array.isArray(rows) ? rows[0] || null : null;
  } catch {
    return null;
  }
}

function buildAppHtml(template, app, category, canonical) {
  const titleName = app.name_en || app.name || 'Application';
  const title = titleName + ' | Nasser Apps';
  const description = cleanDescription(
    app.short_description || app.description,
    'تعرف على ' + (app.name || titleName) + '، تفاصيل التطبيق وإصداراته الرسمية على Nasser Apps.'
  );
  const image = typeof app.icon_url === 'string' && /^https:\/\//i.test(app.icon_url)
    ? app.icon_url : '';
  const categoryName = category?.name_en || category?.name || '';
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: app.name || titleName,
    alternateName: app.name_en && app.name ? app.name_en : undefined,
    description,
    applicationCategory: categoryName || 'UtilitiesApplication',
    operatingSystem: app.platform || 'Android',
    url: canonical,
    image: image || undefined,
    author: { '@type': 'Person', name: 'Nasser Mokhter' },
    publisher: { '@type': 'Organization', name: 'Nasser Apps', url: BASE_URL }
  };
  let html = template.replace(/<title>[\s\S]*?<\/title>/i, '<title>' + escapeHtml(title) + '</title>');
  html = setMeta(html, 'description', description);
  html = setMeta(html, 'robots', 'index, follow, max-image-preview:large');
  html = setMeta(html, 'twitter:card', image ? 'summary_large_image' : 'summary');
  html = setMeta(html, 'twitter:title', title);
  html = setMeta(html, 'twitter:description', description);
  html = replacePropertyMeta(html, 'og:type', 'website');
  html = replacePropertyMeta(html, 'og:site_name', 'Nasser Apps');
  html = replacePropertyMeta(html, 'og:url', canonical);
  html = replacePropertyMeta(html, 'og:title', title);
  html = replacePropertyMeta(html, 'og:description', description);
  if (image) {
    html = replacePropertyMeta(html, 'og:image', image);
    html = setMeta(html, 'twitter:image', image);
  }
  html = html.replace(/<link\\s+rel=["\\']canonical["\\'][^>]*>/i, '<link rel="canonical" href="' + escapeHtml(canonical) + '">');
  const schema = '<script id="storeSchemaJsonLd" type="application/ld+json">' + JSON.stringify(jsonLd) + '</script>';
  if (/<script id="storeSchemaJsonLd" type="application\/ld\+json">[\s\S]*?<\/script>/i.test(html)) {
    html = html.replace(/<script id="storeSchemaJsonLd" type="application\/ld\+json">[\s\S]*?<\/script>/i, schema);
  } else {
    html = html.replace('</head>', schema + '\n</head>');
  }
  const categoryLabel = categoryName ? '<p>' + escapeHtml(categoryName) + '</p>' : '';
  const fallback = '<section class="seo-app-summary" aria-label="Application information"><h1>' +
    escapeHtml(app.name || titleName) + '</h1>' + categoryLabel + '<p>' +
    escapeHtml(description) + '</p></section>';
  return html.replace('<body>', '<body>\n' + fallback);
}

export default async function handler(req, res) {
  setNoStoreHeaders(res);
  res.setHeader('Vary', 'Accept-Language');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, HEAD');
    res.end('Method Not Allowed');
    return;
  }
  const slug = req.params?.slug || new URL(req.originalUrl || req.url || '/', BASE_URL).searchParams.get('app');
  try {
    const app = await findPublishedApp(slug);
    if (!app) {
      res.statusCode = 404;
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(req.method === 'HEAD' ? undefined : '<!doctype html><html lang="en"><meta charset="utf-8"><title>App not found | Nasser Apps</title><h1>Application not found</h1><a href="/">Browse Nasser Apps</a></html>');
      return;
    }
    const [template, category] = await Promise.all([
      readFile(INDEX_PATH, 'utf8'),
      getCategory(app.category_id)
    ]);
    const canonical = BASE_URL + '/apps/' + encodeURIComponent(app.slug || app.id);
    const html = buildAppHtml(template, app, category, canonical);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=600');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(req.method === 'HEAD' ? undefined : html);
  } catch (error) {
    console.error('App page rendering error:', error?.message || error);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Retry-After', '60');
    res.end(req.method === 'HEAD' ? undefined : '<!doctype html><html lang="en"><meta charset="utf-8"><title>Temporarily unavailable | Nasser Apps</title><h1>Temporarily unavailable</h1><a href="/">Browse Nasser Apps</a></html>');
  }
}
