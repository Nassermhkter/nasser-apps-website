import {
  ALLOWED_APP_EVENT_TYPES,
  consumeRateLimit,
  dailyHmac,
  getClientIp,
  getHeader,
  getSupabaseConfig,
  getTelemetrySecretForApp,
  isAuthKeyError,
  isSchemaNotReadyError,
  normalizeUuid,
  readJsonBody,
  sanitizeText,
  sendJson,
  setNoStoreHeaders,
  supabaseRest,
  verifyAppTelemetrySignature
} from '../lib/analytics-server.js';

const MAX_BODY_BYTES = 2048;

export default async function handler(req, res) {
  setNoStoreHeaders(res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Allow', 'POST, OPTIONS');
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed' }, { Allow: 'POST, OPTIONS' });
    return;
  }

  let body;
  let rawText;
  try {
    ({ data: body, rawText } = await readJsonBody(req, MAX_BODY_BYTES));
  } catch (err) {
    sendJson(res, err.status || 400, { ok: false, error: err.message || 'Invalid JSON body' });
    return;
  }

  const eventId = normalizeUuid(body.event_id);
  const appId = normalizeUuid(body.app_id);
  const installId = normalizeUuid(body.install_id);
  const eventType = typeof body.event_type === 'string' ? body.event_type.trim() : '';

  if (!eventId || !appId || !installId) {
    sendJson(res, 400, { ok: false, error: 'Invalid or missing event_id, app_id, or install_id' });
    return;
  }

  if (!ALLOWED_APP_EVENT_TYPES.has(eventType)) {
    sendJson(res, 400, { ok: false, error: 'Invalid event_type' });
    return;
  }

  let versionId = null;
  if (body.version_id !== undefined && body.version_id !== null && body.version_id !== '') {
    versionId = normalizeUuid(body.version_id);
    if (!versionId) {
      sendJson(res, 400, { ok: false, error: 'Invalid version_id' });
      return;
    }
  }

  let appVersionCode = null;
  if (body.app_version_code !== undefined && body.app_version_code !== null && body.app_version_code !== '') {
    const num = Number(body.app_version_code);
    if (!Number.isInteger(num) || num <= 0 || num > 2147483647) {
      sendJson(res, 400, { ok: false, error: 'Invalid app_version_code' });
      return;
    }
    appVersionCode = num;
  }

  const appVersionName = sanitizeText(body.app_version_name, 64);
  const osVersion = sanitizeText(body.os_version, 64);
  const deviceModel = sanitizeText(body.device_model, 128);

  // Auxiliary browser header hints only (never a sole 403 block, since WebView/Hybrid APKs may send them)
  const originHeader = getHeader(req, 'origin');
  const secFetchSite = getHeader(req, 'sec-fetch-site');
  const secFetchMode = getHeader(req, 'sec-fetch-mode');
  const hasBrowserFetchHints = Boolean(originHeader || secFetchSite || secFetchMode);

  const signingSecret = getTelemetrySecretForApp(appId);
  if (signingSecret) {
    const sigCheck = verifyAppTelemetrySignature({
      secret: signingSecret,
      signatureHex: getHeader(req, 'x-app-signature'),
      timestampRaw: getHeader(req, 'x-app-timestamp'),
      rawBody: rawText
    });
    if (!sigCheck.valid) {
      sendJson(res, 401, { ok: false, error: 'Invalid telemetry signature' });
      return;
    }
  }

  const cfg = getSupabaseConfig();
  if (!cfg.hasServiceRole) {
    sendJson(res, 503, { ok: false, error: 'App telemetry service not configured' });
    return;
  }

  const ipHmac = dailyHmac(getClientIp(req));
  const rateLimitMax = hasBrowserFetchHints ? 15 : 30;

  try {
    const rlBucket = dailyHmac(`app_evt_rl:${ipHmac}:${appId}`);
    const rl = await consumeRateLimit({
      bucketKey: rlBucket,
      windowSeconds: 60,
      maxHits: rateLimitMax
    });
    if (!rl.allowed) {
      const retryAfter = rl.reset_at
        ? Math.max(1, Math.ceil((new Date(rl.reset_at).getTime() - Date.now()) / 1000))
        : 60;
      sendJson(res, 429, { ok: false, error: 'Too many app telemetry requests' }, { 'Retry-After': retryAfter });
      return;
    }
  } catch (rlErr) {
    if (isAuthKeyError(rlErr)) {
      console.warn('App telemetry disabled: Supabase rejected SUPABASE_SERVICE_ROLE_KEY (Invalid API key)');
      sendJson(res, 503, { ok: false, error: 'Analytics service key invalid or mismatched' });
      return;
    }
    if (isSchemaNotReadyError(rlErr)) {
      console.warn('App telemetry skipped (schema not initialized yet):', rlErr?.message || rlErr?.code);
      sendJson(res, 503, { ok: false, error: 'Analytics schema not initialized yet' });
      return;
    }
    console.error('App telemetry rate limit warning:', rlErr?.message || rlErr);
  }

  try {
    const apps = await supabaseRest(
      `apps?select=id,status&id=eq.${encodeURIComponent(appId)}&limit=1`
    );
    const appRow = Array.isArray(apps) && apps.length > 0 ? apps[0] : null;
    if (!appRow || appRow.status !== 'published') {
      sendJson(res, 404, { ok: false, error: 'Published app not found' });
      return;
    }

    if (versionId) {
      const versions = await supabaseRest(
        `app_versions?select=id,app_id,is_published&id=eq.${encodeURIComponent(versionId)}&limit=1`
      );
      const verRow = Array.isArray(versions) && versions.length > 0 ? versions[0] : null;
      if (!verRow || String(verRow.app_id).toLowerCase() !== appId || verRow.is_published !== true) {
        sendJson(res, 400, { ok: false, error: 'Invalid or unpublished version_id for app_id' });
        return;
      }
    }

    await supabaseRest('app_install_events?on_conflict=event_id', {
      method: 'POST',
      prefer: 'resolution=ignore-duplicates,return=minimal',
      body: {
        event_id: eventId,
        app_id: appId,
        version_id: versionId,
        install_id: installId,
        event_type: eventType,
        app_version_code: appVersionCode,
        app_version_name: appVersionName,
        os_version: osVersion,
        device_model: deviceModel,
        verification_tier: 'client_signed'
      }
    });

    sendJson(res, 201, {
      ok: true,
      event_id: eventId,
      verification_tier: 'client_signed'
    });
  } catch (err) {
    if (err && err.code === '23505' && eventType === 'first_launch') {
      sendJson(res, 200, {
        ok: true,
        deduplicated: true,
        event_id: eventId,
        verification_tier: 'client_signed'
      });
      return;
    }

    if (isAuthKeyError(err)) {
      console.warn('App telemetry disabled: Supabase rejected SUPABASE_SERVICE_ROLE_KEY (Invalid API key)');
      sendJson(res, 503, { ok: false, error: 'Analytics service key invalid or mismatched' });
      return;
    }
    if (isSchemaNotReadyError(err)) {
      console.warn('App telemetry skipped (schema not initialized yet):', err?.message || err?.code);
      sendJson(res, 503, { ok: false, error: 'Analytics schema not initialized yet' });
      return;
    }

    console.error('App telemetry insert error:', err?.message || err);
    sendJson(res, 500, { ok: false, error: 'Failed to record app telemetry event' });
  }
}
