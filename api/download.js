import {
  ALLOWED_DOWNLOAD_SOURCES,
  consumeRateLimit,
  dailyHmac,
  getClientIp,
  getHeader,
  getQueryParams,
  getSupabaseConfig,
  isAuthKeyError,
  isSchemaNotReadyError,
  normalizeUuid,
  parseUserAgent,
  sanitizeHttpUrl,
  sendJson,
  setNoStoreHeaders,
  sha256Hex,
  supabaseRest
} from '../lib/analytics-server.js';

async function safeRecordDownloadRequest(payload) {
  try {
    const query = payload.event_id
      ? 'download_requests?on_conflict=event_id'
      : 'download_requests';
    const prefer = payload.event_id
      ? 'resolution=ignore-duplicates,return=minimal'
      : 'return=minimal';

    await supabaseRest(query, {
      method: 'POST',
      prefer,
      body: payload
    });
  } catch (err) {
    console.error('Non-fatal download_requests logging error:', err?.message || err);
  }
}

export default async function handler(req, res) {
  setNoStoreHeaders(res);

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed' }, { Allow: 'GET, HEAD' });
    return;
  }

  const params = getQueryParams(req);
  const appId = normalizeUuid(params.get('app_id'));
  if (!appId) {
    sendJson(res, 400, { ok: false, error: 'Invalid or missing app_id' });
    return;
  }

  const rawVersionId = params.get('version_id');
  const versionId = rawVersionId ? normalizeUuid(rawVersionId) : null;
  if (rawVersionId && !versionId) {
    sendJson(res, 400, { ok: false, error: 'Invalid version_id' });
    return;
  }

  const rawEventId = params.get('event_id');
  const eventId = rawEventId ? normalizeUuid(rawEventId) : null;
  if (rawEventId && !eventId) {
    sendJson(res, 400, { ok: false, error: 'Invalid event_id' });
    return;
  }

  const rawVisitorId = params.get('visitor_id');
  const visitorId = rawVisitorId ? normalizeUuid(rawVisitorId) : null;
  if (rawVisitorId && !visitorId) {
    sendJson(res, 400, { ok: false, error: 'Invalid visitor_id' });
    return;
  }

  const rawSessionId = params.get('session_id');
  const sessionId = rawSessionId ? normalizeUuid(rawSessionId) : null;
  if (rawSessionId && !sessionId) {
    sendJson(res, 400, { ok: false, error: 'Invalid session_id' });
    return;
  }

  const rawSource = params.get('source');
  const source = rawSource ? rawSource.trim() : 'direct';
  if (!ALLOWED_DOWNLOAD_SOURCES.has(source)) {
    sendJson(res, 400, { ok: false, error: 'Invalid source' });
    return;
  }

  const cfg = getSupabaseConfig();
  const ua = getHeader(req, 'user-agent');
  const ipHmac = dailyHmac(getClientIp(req));
  const uaDigest = sha256Hex(ua.slice(0, 512));
  const { device_type: deviceType, browser_family: browserFamily } = parseUserAgent(ua);

  const baseAudit = {
    app_id: appId,
    version_id: null,
    event_id: eventId,
    visitor_id: visitorId,
    session_id: sessionId,
    source,
    ip_hmac: ipHmac,
    ua_hash: uaDigest,
    device_type: deviceType,
    browser_family: browserFamily
  };

  let canLogAnalytics = cfg.hasServiceRole;

  if (canLogAnalytics) {
    try {
      const rlBucket = dailyHmac(`dl_rl:${ipHmac}`);
      const rl = await consumeRateLimit({
        bucketKey: rlBucket,
        windowSeconds: 60,
        maxHits: 20
      });
      if (!rl.allowed) {
        const retryAfter = rl.reset_at
          ? Math.max(1, Math.ceil((new Date(rl.reset_at).getTime() - Date.now()) / 1000))
          : 60;
        const appCheck = await supabaseRest(
          `apps?select=id&id=eq.${encodeURIComponent(appId)}&limit=1`
        ).catch(() => []);
        if (Array.isArray(appCheck) && appCheck.length > 0) {
          await safeRecordDownloadRequest({
            ...baseAudit,
            version_id: null,
            status: 'rate_limited'
          });
        }
        sendJson(
          res,
          429,
          { ok: false, error: 'Too many download requests. Please retry shortly.' },
          { 'Retry-After': retryAfter }
        );
        return;
      }
    } catch (rlErr) {
      if (isAuthKeyError(rlErr) || isSchemaNotReadyError(rlErr)) {
        canLogAnalytics = false;
        console.warn('Download analytics skipped:', rlErr?.message || rlErr?.code);
      } else {
        console.error('Download rate limit warning:', rlErr?.message || rlErr);
      }
    }
  } else {
    console.warn('SUPABASE_SERVICE_ROLE_KEY missing: using public RLS published check without analytics logging');
  }

  let appRow = null;
  try {
    const queryApp = (useAnon) =>
      supabaseRest(
        useAnon
          ? `apps?select=id,status&id=eq.${encodeURIComponent(appId)}&status=eq.published&limit=1`
          : `apps?select=id,status&id=eq.${encodeURIComponent(appId)}&limit=1`,
        { useAnon }
      );

    let apps;
    try {
      apps = await queryApp(!canLogAnalytics);
    } catch (firstErr) {
      if (canLogAnalytics && isAuthKeyError(firstErr)) {
        canLogAnalytics = false;
        console.warn('Download service key rejected by Supabase; falling back to public published check');
        apps = await queryApp(true);
      } else {
        throw firstErr;
      }
    }
    appRow = Array.isArray(apps) && apps.length > 0 ? apps[0] : null;
  } catch (err) {
    console.error('App lookup failed during download:', err?.message || err);
    sendJson(res, 503, { ok: false, error: 'Download service temporarily unavailable' });
    return;
  }

  if (!appRow) {
    sendJson(res, 404, { ok: false, error: 'App or published version not found' });
    return;
  }

  if (appRow.status !== 'published') {
    if (canLogAnalytics) {
      await safeRecordDownloadRequest({
        ...baseAudit,
        version_id: null,
        status: 'rejected_unpublished'
      });
    }
    sendJson(res, 404, { ok: false, error: 'App or published version not found' });
    return;
  }

  let versionRow = null;
  try {
    const queryVersion = (useAnon) => {
      let verQuery;
      if (versionId) {
        verQuery = useAnon
          ? `app_versions?select=id,app_id,is_published,download_url&id=eq.${encodeURIComponent(versionId)}&app_id=eq.${encodeURIComponent(appId)}&is_published=eq.true&limit=1`
          : `app_versions?select=id,app_id,is_published,download_url&id=eq.${encodeURIComponent(versionId)}&limit=1`;
      } else {
        verQuery = `app_versions?select=id,app_id,is_published,download_url&app_id=eq.${encodeURIComponent(appId)}&is_published=eq.true&order=is_latest.desc,published_at.desc.nullslast,build_number.desc&limit=1`;
      }
      return supabaseRest(verQuery, { useAnon });
    };

    let versions;
    try {
      versions = await queryVersion(!canLogAnalytics);
    } catch (firstErr) {
      if (canLogAnalytics && isAuthKeyError(firstErr)) {
        canLogAnalytics = false;
        console.warn('Download service key rejected on version lookup; falling back to public published check');
        versions = await queryVersion(true);
      } else {
        throw firstErr;
      }
    }
    versionRow = Array.isArray(versions) && versions.length > 0 ? versions[0] : null;
  } catch (err) {
    console.error('Version lookup failed during download:', err?.message || err);
    sendJson(res, 503, { ok: false, error: 'Download service temporarily unavailable' });
    return;
  }

  if (!versionRow) {
    if (canLogAnalytics) {
      await safeRecordDownloadRequest({
        ...baseAudit,
        version_id: null,
        status: versionId ? 'rejected_invalid' : 'rejected_unpublished'
      });
    }
    sendJson(res, 404, { ok: false, error: 'App or published version not found' });
    return;
  }

  if (String(versionRow.app_id).toLowerCase() !== appId) {
    if (canLogAnalytics) {
      await safeRecordDownloadRequest({
        ...baseAudit,
        version_id: null,
        status: 'rejected_invalid'
      });
    }
    sendJson(res, 404, { ok: false, error: 'App or published version not found' });
    return;
  }

  if (versionRow.is_published !== true) {
    if (canLogAnalytics) {
      await safeRecordDownloadRequest({
        ...baseAudit,
        version_id: versionRow.id,
        status: 'rejected_unpublished'
      });
    }
    sendJson(res, 404, { ok: false, error: 'App or published version not found' });
    return;
  }

  const downloadUrl = sanitizeHttpUrl(versionRow.download_url);
  if (!downloadUrl) {
    if (canLogAnalytics) {
      await safeRecordDownloadRequest({
        ...baseAudit,
        version_id: versionRow.id,
        status: 'rejected_invalid'
      });
    }
    sendJson(res, 404, { ok: false, error: 'App or published version not found' });
    return;
  }

  if (canLogAnalytics && req.method === 'GET') {
    let downloadStatus = 'redirected';
    try {
      const dedupSubject = visitorId || uaDigest;
      const dedupBucket = dailyHmac(
        `dl_dedup:${ipHmac}:${dedupSubject}:${appId}:${versionRow.id}`
      );
      const dedup = await consumeRateLimit({
        bucketKey: dedupBucket,
        windowSeconds: 15,
        maxHits: 1
      });
      if (!dedup.allowed) {
        downloadStatus = 'deduplicated';
      }
    } catch (dedupErr) {
      console.error('Download dedup check warning:', dedupErr?.message || dedupErr);
    }

    await safeRecordDownloadRequest({
      ...baseAudit,
      version_id: versionRow.id,
      status: downloadStatus
    });
  }

  setNoStoreHeaders(res);
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Location', downloadUrl);
  res.statusCode = 302;
  res.end();
}
