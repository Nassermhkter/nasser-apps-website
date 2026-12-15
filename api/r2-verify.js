import { normalizeUuid, readJsonBody, sendJson, setNoStoreHeaders, getSupabaseConfig, supabaseRest } from '../lib/analytics-server.js';
import { verifyR2Object } from '../lib/r2-storage.js';

const MAX_APK_SIZE = 50 * 1024 * 1024;

async function requireAdmin(req) {
  const header = String(req.headers?.authorization || '');
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) return false;
  const cfg = getSupabaseConfig();
  const response = await fetch(new URL('/auth/v1/user', cfg.url), {
    headers: { apikey: cfg.anonKey, Authorization: `Bearer ${match[1].trim()}` },
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) return false;
  const user = await response.json();
  const userId = normalizeUuid(user?.id);
  if (!userId) return false;
  const profiles = await supabaseRest(
    `profiles?select=role&user_id=eq.${encodeURIComponent(userId)}&limit=1`
  );
  return Array.isArray(profiles) && profiles[0]?.role === 'admin';
}

export default async function handler(req, res) {
  setNoStoreHeaders(res);
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed' }, { Allow: 'POST' });
    return;
  }
  try {
    if (!await requireAdmin(req)) {
      sendJson(res, 401, { ok: false, error: 'Admin authentication required' });
      return;
    }
    const { data } = await readJsonBody(req, 4096);
    const key = typeof data?.key === 'string' ? data.key : '';
    const appId = normalizeUuid(data?.app_id);
    const expectedSize = Number(data?.file_size);
    if (!appId || !Number.isSafeInteger(expectedSize) || expectedSize <= 0 || expectedSize > MAX_APK_SIZE ||
        !key.startsWith(`${appId}/`) || key.includes('..') || key.startsWith('/')) {
      sendJson(res, 400, { ok: false, error: 'Invalid object verification request' });
      return;
    }
    const object = await verifyR2Object(key);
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
