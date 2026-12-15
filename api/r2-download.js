import { normalizeUuid, getQueryParams, sendJson, setNoStoreHeaders, getSupabaseConfig, supabaseRest } from '../lib/analytics-server.js';
import { createR2DownloadUrl } from '../lib/r2-storage.js';

export default async function handler(req, res) {
  setNoStoreHeaders(res);
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed' }, { Allow: 'GET, HEAD' });
    return;
  }
  try {
    const params = getQueryParams(req);
    const key = params.get('key') || '';
    const appId = normalizeUuid(key.split('/')[0]);
    if (!appId || key.length > 500 || key.includes('..') || key.startsWith('/')) {
      sendJson(res, 400, { ok: false, error: 'Invalid object key' });
      return;
    }
    const apps = await supabaseRest(
      `apps?select=id,status&id=eq.${encodeURIComponent(appId)}&status=eq.published&limit=1`,
      { useAnon: true }
    );
    if (!Array.isArray(apps) || !apps.length) {
      sendJson(res, 404, { ok: false, error: 'Published app not found' });
      return;
    }
    const versions = await supabaseRest(
      `app_versions?select=id,app_id,is_published,download_url&app_id=eq.${encodeURIComponent(appId)}&is_published=eq.true`,
      { useAnon: true }
    );
    const marker = `https://nasser-apps.vercel.app/api/r2-download?key=${encodeURIComponent(key)}`;
    const allowed = Array.isArray(versions) && versions.some(v =>
      v.is_published === true &&
      String(v.app_id).toLowerCase() === appId &&
      String(v.download_url || '') === marker
    );
    if (!allowed) {
      sendJson(res, 404, { ok: false, error: 'Published APK not found' });
      return;
    }
    const url = await createR2DownloadUrl(key, req.method);
    res.setHeader('Location', url);
    res.statusCode = 302;
    res.end();
  } catch (error) {
    console.error('R2 download error:', error?.code || error?.message || error);
    sendJson(res, 503, { ok: false, error: 'APK download is temporarily unavailable' });
  }
}
