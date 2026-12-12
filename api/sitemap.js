
import {
  DEFAULT_SUPABASE_ANON_KEY,
  DEFAULT_SUPABASE_URL,
  isAuthKeyError,
  setNoStoreHeaders,
  supabaseRest
} from '../lib/analytics-server.js';

const CANONICAL_BASE_URL = 'https://nasser-apps.vercel.app';
const PAGE_SIZE = 500;
const MAX_PAGES = 100;
const MAX_SITEMAP_URLS = 50000;
const QUERY_TIMEOUT_MS = 8000;

function escapeXml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      case "'":
        return '&apos;';
      default:
        return ch;
    }
  });
}

function formatLastMod(rawDate) {
  if (!rawDate) return '';
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().slice(0, 10);
}

function buildUrlEntry({ loc, lastmod = '', changefreq = '', priority = '' }) {
  const parts = ['  <url>', `    <loc>${escapeXml(loc)}</loc>`];

  if (lastmod) {
    parts.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`);
  }

  if (changefreq) {
    parts.push(`    <changefreq>${escapeXml(changefreq)}</changefreq>`);
  }

  if (priority) {
    parts.push(`    <priority>${escapeXml(priority)}</priority>`);
  }

  parts.push('  </url>');
  return parts.join('\n');
}

async function queryPublicPage(pathWithQuery) {
  try {
    const data = await supabaseRest(pathWithQuery, {
      useAnon: true,
      timeoutMs: QUERY_TIMEOUT_MS
    });

    if (!Array.isArray(data)) {
      throw new Error(
        `Unexpected non-array Supabase response for ${pathWithQuery}`
      );
    }

    return data;
  } catch (err) {
    if (!isAuthKeyError(err)) {
      throw err;
    }

    const cleanPath = String(pathWithQuery || '').replace(/^\/+/, '');
    const fallbackUrl = new URL(
      `rest/v1/${cleanPath}`,
      `${DEFAULT_SUPABASE_URL}/`
    ).toString();

    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      QUERY_TIMEOUT_MS
    );

    let res;

    try {
      res = await fetch(fallbackUrl, {
        method: 'GET',
        headers: {
          apikey: DEFAULT_SUPABASE_ANON_KEY,
          Accept: 'application/json'
        },
        signal: controller.signal
      });
    } finally {
      clearTimeout(timer);
    }

    if (!res.ok) {
      throw new Error(
        `Supabase fallback HTTP ${res.status} for ${cleanPath}`
      );
    }

    const data = await res.json();

    if (!Array.isArray(data)) {
      throw new Error(
        `Unexpected non-array Supabase fallback response for ${cleanPath}`
      );
    }

    return data;
  }
}

async function fetchAllPublicRows(basePathAndQuery) {
  const allRows = [];
  const separator = basePathAndQuery.includes('?') ? '&' : '?';

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const offset = page * PAGE_SIZE;

    const pagedQuery =
      `${basePathAndQuery}${separator}limit=${PAGE_SIZE}&offset=${offset}`;

    const batch = await queryPublicPage(pagedQuery);

    allRows.push(...batch);

    if (batch.length < PAGE_SIZE) {
      break;
    }
  }

  return allRows;
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    setNoStoreHeaders(res);
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, HEAD');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Method Not Allowed');
    return;
  }

  try {
    const [appsRows, categoryRows] = await Promise.all([
      fetchAllPublicRows(
        'apps?select=id,slug,category_id,status,updated_at,created_at&status=eq.published&order=featured.desc,sort_order.asc,created_at.desc,id.asc'
      ),

      fetchAllPublicRows(
        'categories?select=id,slug,sort_order&order=sort_order.asc,name.asc,id.asc'
      )
    ]);

    const publishedApps = appsRows.filter(
      (app) =>
        app &&
        app.status === 'published' &&
        (app.slug || app.id)
    );

    const publishedCategoryIds = new Set(
      publishedApps
        .map((app) =>
          app.category_id ? String(app.category_id) : ''
        )
        .filter(Boolean)
    );

    let latestTimestamp = 0;

    for (const app of publishedApps) {
      const dt = new Date(
        app.updated_at || app.created_at || 0
      ).getTime();

      if (Number.isFinite(dt) && dt > latestTimestamp) {
        latestTimestamp = dt;
      }
    }

    const homeLastMod =
      latestTimestamp > 0
        ? new Date(latestTimestamp).toISOString().slice(0, 10)
        : '';

    const entries = [
      buildUrlEntry({
        loc: `${CANONICAL_BASE_URL}/`,
        lastmod: homeLastMod,
        changefreq: 'daily',
        priority: '1.0'
      })
    ];

    const seenLocs = new Set([
      `${CANONICAL_BASE_URL}/`
    ]);

    for (const app of publishedApps) {
      if (entries.length >= MAX_SITEMAP_URLS) break;

      const slugOrId = String(
        app.slug || app.id || ''
      ).trim();

      if (!slugOrId) continue;

      const loc =
        `${CANONICAL_BASE_URL}/apps/${encodeURIComponent(slugOrId)}`;

      if (seenLocs.has(loc)) continue;

      seenLocs.add(loc);

      entries.push(
        buildUrlEntry({
          loc,
          lastmod: formatLastMod(
            app.updated_at || app.created_at
          ),
          changefreq: 'weekly',
          priority: '0.8'
        })
      );
    }

    for (const cat of categoryRows) {
      if (entries.length >= MAX_SITEMAP_URLS) break;

      if (
        !cat ||
        !cat.slug ||
        !publishedCategoryIds.has(String(cat.id))
      ) {
        continue;
      }

      const slug = String(cat.slug).trim();
      if (!slug) continue;

      const loc =
        `${CANONICAL_BASE_URL}/category/${encodeURIComponent(slug)}`;

      if (seenLocs.has(loc)) continue;

      seenLocs.add(loc);

      entries.push(
        buildUrlEntry({
          loc,
          lastmod: homeLastMod,
          changefreq: 'weekly',
          priority: '0.6'
        })
      );
    }

    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...entries,
      '</urlset>',
      ''
    ].join('\n');

    res.statusCode = 200;
    res.setHeader(
      'Content-Type',
      'application/xml; charset=utf-8'
    );
    res.setHeader(
      'Cache-Control',
      'public, s-maxage=300, stale-while-revalidate=600'
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    res.end(xml);

  } catch (err) {
    console.error(
      'Sitemap generation error:',
      err?.stack || err?.message || err
    );

    setNoStoreHeaders(res);

    res.statusCode = 500;
    res.setHeader(
      'Content-Type',
      'text/plain; charset=utf-8'
    );

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    res.end('Failed to generate sitemap');
  }
}
