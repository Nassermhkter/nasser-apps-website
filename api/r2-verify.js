import { normalizeUuid, readJsonBody, sendJson, setNoStoreHeaders, getSupabaseConfig, consumeRateLimit, dailyHmac, getClientIp } from '../lib/analytics-server.js';
import { verifyR2Object, isSafeApkObjectKey } from '../lib/r2-storage.js';

const MAX_APK_SIZE = 50 * 1024 * 1024;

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

    // Bound privileged verification requests; fail closed if the shared limiter is unavailable.
    const verifyBucket = dailyHmac(`r2_verify:${adminUserId}:${getClientIp(req)}`);
    let verifyLimit;
    try {
      verifyLimit = await consumeRateLimit({
        bucketKey: verifyBucket,
        windowSeconds: 600,
        maxHits: 20
      });
    } catch (rateError) {
      console.error('R2 verification rate-limit service unavailable:', rateError?.code || rateError?.message || rateError);
      sendJson(res, 503, { ok: false, error: 'Secure verification service is temporarily unavailable' });
      return;
    }
    if (!verifyLimit.allowed) {
      const retryAfter = verifyLimit.reset_at
        ? Math.max(1, Math.ceil((new Date(verifyLimit.reset_at).getTime() - Date.now()) / 1000))
        : 600;
      sendJson(res, 429, { ok: false, error: 'Too many verification requests' }, { 'Retry-After': retryAfter });
      return;
    }

    const { data } = await readJsonBody(req, 4096);
    const key = typeof data?.key === 'string' ? data.key : '';
    const appId = normalizeUuid(data?.app_id);
    const expectedSize = Number(data?.file_size);
    if (!appId || !Number.isSafeInteger(expectedSize) || expectedSize <= 0 || expectedSize > MAX_APK_SIZE ||
        !isSafeApkObjectKey(key, appId)) {
      sendJson(res, 400, { ok: false, error: 'Invalid object verification request' });
      return;
    }
    const object = await verifyR2Object(key);
    if (object.contentType !== 'application/vnd.android.package-archive' && object.contentType !== 'application/octet-stream') {
      sendJson(res, 415, { ok: false, error: 'Uploaded object is not an APK content type' });
      return;
    }
    if (object.size !== expectedSize) {
      sendJson(res, 409, { ok: false, error: 'Uploaded object size does not match', actual_size: object.size });
      return;
    }
    sendJson(res, 200, { ok: true, size: object.size, key });
  } catch (error) {
    console.error('R2 verification error:', error?.code || error?.message || error);
    sendJson(res, 404, { ok: false, error: 'Unable to verify uploaded APK object' });
  }
}
