import { randomUUID } from 'node:crypto';
import { normalizeUuid, readJsonBody, sendJson, setNoStoreHeaders, getSupabaseConfig, supabaseRest } from '../lib/analytics-server.js';
import { createR2UploadUrl } from '../lib/r2-storage.js';

const MAX_APK_SIZE = 50 * 1024 * 1024;
const APK_MIME = 'application/vnd.android.package-archive';

async function requireAdmin(req) {
  const header = String(req.headers?.authorization || '');
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) return null;
  const token = match[1].trim();
  const cfg = getSupabaseConfig();
  if (!cfg.anonKey || !cfg.url) return null;

  const response = await fetch(new URL('/auth/v1/user', cfg.url), {
    headers: { apikey: cfg.anonKey, Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) return null;
  const user = await response.json();
  const userId = normalizeUuid(user?.id);
  if (!userId) return null;

  const profiles = await supabaseRest(
    `profiles?select=user_id,role&user_id=eq.${encodeURIComponent(userId)}&limit=1`
  );
  return Array.isArray(profiles) && profiles[0]?.role === 'admin' ? user : null;
}

export default async function handler(req, res) {
  setNoStoreHeaders(res);
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed' }, { Allow: 'POST' });
    return;
  }

  try {
    const admin = await requireAdmin(req);
    if (!admin) {
      sendJson(res, 401, { ok: false, error: 'Admin authentication required' });
      return;
    }

    const { data } = await readJsonBody(req, 4096);
    const appId = normalizeUuid(data?.app_id);
    const fileSize = Number(data?.file_size);
    const contentType = String(data?.content_type || APK_MIME);
    const fileName = String(data?.file_name || 'application.apk');
    const version = String(data?.version || 'release').toLowerCase();

    if (!appId || !Number.isSafeInteger(fileSize) || fileSize <= 0 || fileSize > MAX_APK_SIZE) {
      sendJson(res, 400, { ok: false, error: 'Invalid app_id or APK file size (maximum 50 MB)' });
      return;
    }
    if (contentType !== APK_MIME && contentType !== 'application/octet-stream') {
      sendJson(res, 400, { ok: false, error: 'Invalid APK content type' });
      return;
    }

    const safeVersion = version.replace(/[^a-z0-9._-]/g, '').slice(0, 40) || 'release';
    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100) || 'application.apk';
    const requestedKey = typeof data?.key === 'string' ? data.key : '';
    let key;

    if (requestedKey) {
      const safeKeyPattern = new RegExp(`^${appId}/[A-Za-z0-9._/-]{1,420}import { randomUUID } from 'node:crypto';
import { normalizeUuid, readJsonBody, sendJson, setNoStoreHeaders, getSupabaseConfig, supabaseRest } from '../lib/analytics-server.js';
import { createR2UploadUrl } from '../lib/r2-storage.js';

const MAX_APK_SIZE = 50 * 1024 * 1024;
const APK_MIME = 'application/vnd.android.package-archive';

async function requireAdmin(req) {
  const header = String(req.headers?.authorization || '');
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) return null;
  const token = match[1].trim();
  const cfg = getSupabaseConfig();
  if (!cfg.anonKey || !cfg.url) return null;

  const response = await fetch(new URL('/auth/v1/user', cfg.url), {
    headers: { apikey: cfg.anonKey, Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) return null;
  const user = await response.json();
  const userId = normalizeUuid(user?.id);
  if (!userId) return null;

  const profiles = await supabaseRest(
    `profiles?select=user_id,role&user_id=eq.${encodeURIComponent(userId)}&limit=1`
  );
  return Array.isArray(profiles) && profiles[0]?.role === 'admin' ? user : null;
}

export default async function handler(req, res) {
  setNoStoreHeaders(res);
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed' }, { Allow: 'POST' });
    return;
  }

  try {
    const admin = await requireAdmin(req);
    if (!admin) {
      sendJson(res, 401, { ok: false, error: 'Admin authentication required' });
      return;
    }

    const { data } = await readJsonBody(req, 4096);
    const appId = normalizeUuid(data?.app_id);
    const fileSize = Number(data?.file_size);
    const contentType = String(data?.content_type || APK_MIME);
    const fileName = String(data?.file_name || 'application.apk');
    const version = String(data?.version || 'release').toLowerCase();

    if (!appId || !Number.isSafeInteger(fileSize) || fileSize <= 0 || fileSize > MAX_APK_SIZE) {
      sendJson(res, 400, { ok: false, error: 'Invalid app_id or APK file size (maximum 50 MB)' });
      return;
    }
    if (contentType !== APK_MIME && contentType !== 'application/octet-stream') {
      sendJson(res, 400, { ok: false, error: 'Invalid APK content type' });
      return;
    }

);
      if (!safeKeyPattern.test(requestedKey) || requestedKey.includes('..') || requestedKey.startsWith('/')) {
        sendJson(res, 400, { ok: false, error: 'Invalid object key' });
        return;
      }
      key = requestedKey;
    } else {
      key = `${appId}/${safeVersion}/${Date.now()}_${randomUUID()}_${safeName}`;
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
      error: status === 503 ? 'R2 storage is not configured' : 'Unable to prepare secure APK upload'
    });
  }
}
