import { randomUUID } from 'node:crypto';
import {
  normalizeUuid,
  consumeRateLimit,
  dailyHmac,
  getClientIp,
  readJsonBody,
  sendJson,
  setNoStoreHeaders,
  getSupabaseConfig,
  supabaseRest
} from '../lib/analytics-server.js';
import { createR2UploadUrl, isSafeApkObjectKey } from '../lib/r2-storage.js';

const MAX_APK_SIZE = 50 * 1024 * 1024;
const APK_MIME = 'application/vnd.android.package-archive';

async function requireAdmin(req) {
  const header = String(req.headers?.authorization || '');
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) return false;

  const cfg = getSupabaseConfig();
  if (!cfg.anonKey || !cfg.url) return false;
  const token = match[1].trim();

  const authResponse = await fetch(new URL('/auth/v1/user', cfg.url), {
    headers: {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${token}`
    },
    signal: AbortSignal.timeout(8000)
  });
  if (!authResponse.ok) return false;

  const user = await authResponse.json();
  const userId = normalizeUuid(user?.id);
  if (!userId) return false;

  // Match the same user-scoped RLS query used by the admin dashboard.
  const profileUrl = new URL('/rest/v1/profiles', cfg.url);
  profileUrl.searchParams.set('select', 'user_id,role');
  profileUrl.searchParams.set('user_id', `eq.${userId}`);
  profileUrl.searchParams.set('limit', '1');

  const profileResponse = await fetch(profileUrl, {
    headers: {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${token}`,
      Accept: 'application/json'
    },
    signal: AbortSignal.timeout(8000)
  });
  if (!profileResponse.ok) return false;

  const profiles = await profileResponse.json();
  return Array.isArray(profiles) && profiles[0]?.role === 'admin' ? userId : null;
}

export default async function handler(req, res) {
  setNoStoreHeaders(res);

  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed' }, { Allow: 'POST' });
    return;
  }

  try {
    const adminUserId = await requireAdmin(req);
    if (!adminUserId) {
      sendJson(res, 401, { ok: false, error: 'Admin authentication required' });
      return;
    }

    // Bound privileged upload-ticket issuance to reduce abuse if an admin session is compromised.
    const uploadBucket = dailyHmac(`r2_upload:${adminUserId}:${getClientIp(req)}`);
    let uploadLimit;
    try {
      uploadLimit = await consumeRateLimit({
        bucketKey: uploadBucket,
        windowSeconds: 600,
        maxHits: 10
      });
    } catch (rateError) {
      console.error('R2 upload rate-limit service unavailable:', rateError?.code || rateError?.message || rateError);
      sendJson(res, 503, { ok: false, error: 'Secure upload service is temporarily unavailable' });
      return;
    }
    if (!uploadLimit.allowed) {
      const retryAfter = uploadLimit.reset_at
        ? Math.max(1, Math.ceil((new Date(uploadLimit.reset_at).getTime() - Date.now()) / 1000))
        : 600;
      sendJson(res, 429, { ok: false, error: 'Too many upload requests' }, { 'Retry-After': retryAfter });
      return;
    }

    const { data } = await readJsonBody(req, 4096);
    const appId = normalizeUuid(data?.app_id);
    const fileSize = Number(data?.file_size);
    const contentType = String(data?.content_type || APK_MIME);
    const fileName = String(data?.file_name || 'application.apk');
    const version = String(data?.version || 'release').toLowerCase();

    if (
      !appId ||
      !Number.isSafeInteger(fileSize) ||
      fileSize <= 0 ||
      fileSize > MAX_APK_SIZE
    ) {
      sendJson(res, 400, {
        ok: false,
        error: 'Invalid app_id or APK file size (maximum 50 MB)'
      });
      return;
    }

    if (contentType !== APK_MIME && contentType !== 'application/octet-stream') {
      sendJson(res, 400, { ok: false, error: 'Invalid APK content type' });
      return;
    }

    const safeVersion = version.replace(/[^a-z0-9_-]/g, '').slice(0, 40) || 'release';
    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100) || 'application.apk';
    if (!safeName.toLowerCase().endsWith('.apk')) {
      sendJson(res, 400, { ok: false, error: 'Only APK files can be uploaded' });
      return;
    }
    const requestedKey = typeof data?.key === 'string' ? data.key : '';
    let key;

    if (requestedKey) {
      const allowedPrefix = `${appId}/`;
      const safeKey = requestedKey.startsWith(allowedPrefix) &&
        requestedKey.length <= 500 &&
        /^[A-Za-z0-9._/-]+$/.test(requestedKey) &&
        !requestedKey.includes('..') &&
        !requestedKey.startsWith('/');
      if (!safeKey || !isSafeApkObjectKey(requestedKey, appId)) {
        sendJson(res, 400, { ok: false, error: 'Invalid object key' });
        return;
      }
      key = requestedKey;
    } else {
      key = `${appId}/${safeVersion}/${Date.now()}_${randomUUID()}_${safeName}`;
    }

    if (!isSafeApkObjectKey(key, appId)) {
      sendJson(res, 400, { ok: false, error: 'Invalid APK object key format' });
      return;
    }

    // Never issue a new PUT ticket for an object already referenced by a published version.
    const publishedMarker = `https://nasser-apps.vercel.app/api/r2-download?key=${encodeURIComponent(key)}`;
    const publishedRows = await supabaseRest(
      `app_versions?select=id&app_id=eq.${encodeURIComponent(appId)}&is_published=eq.true&download_url=eq.${encodeURIComponent(publishedMarker)}&limit=1`,
      { useAnon: true }
    );
    if (Array.isArray(publishedRows) && publishedRows.length > 0) {
      sendJson(res, 409, { ok: false, error: 'Published APK objects cannot be overwritten. Upload a new version instead.' });
      return;
    }

    const uploadUrl = await createR2UploadUrl({ key, contentType });
    const downloadUrl = `https://nasser-apps.vercel.app/api/r2-download?key=${encodeURIComponent(key)}`;

    sendJson(res, 200, {
      ok: true,
      key,
      upload_url: uploadUrl,
      download_url: downloadUrl,
      expires_in: 600
    });
  } catch (error) {
    console.error('R2 upload URL error:', error?.code || error?.message || error);
    const status = error?.code === 'R2_NOT_CONFIGURED' ? 503 : 500;
    sendJson(res, status, {
      ok: false,
      error: status === 503
        ? 'R2 storage is not configured'
        : 'Unable to prepare secure APK upload'
    });
  }
}
