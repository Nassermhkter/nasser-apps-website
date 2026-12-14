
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
    // Analytics logging must never block an APK download.
    console.warn(
      'Non-fatal download logging error:',
      err?.message || err
    );
  }
}

async function getPublishedApp(appId) {
  // Public read only: do not depend on the server secret key.
  const rows = await supabaseRest(
    `apps?select=id,status&id=eq.${encodeURIComponent(appId)}&status=eq.published&limit=1`,
    { useAnon: true }
  );

  return Array.isArray(rows) && rows.length > 0
    ? rows[0]
    : null;
}

async function getPublishedVersion(appId, versionId) {
  let query;

  if (versionId) {
    query =
      `app_versions?select=id,app_id,is_published,download_url` +
      `&id=eq.${encodeURIComponent(versionId)}` +
      `&app_id=eq.${encodeURIComponent(appId)}` +
      `&is_published=eq.true&limit=1`;
  } else {
    query =
      `app_versions?select=id,app_id,is_published,download_url` +
      `&app_id=eq.${encodeURIComponent(appId)}` +
      `&is_published=eq.true` +
      `&order=is_latest.desc,published_at.desc.nullslast,build_number.desc&limit=1`;
  }

  // Public RLS allows published versions to be read.
  const rows = await supabaseRest(query, { useAnon: true });

  return Array.isArray(rows) && rows.length > 0
    ? rows[0]
    : null;
}

export default async function handler(req, res) {
  setNoStoreHeaders(res);

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(
      res,
      405,
      { ok: false, error: 'Method not allowed' },
      { Allow: 'GET, HEAD' }
    );
    return;
  }

  const params = getQueryParams(req);

  const appId = normalizeUuid(params.get('app_id'));

  if (!appId) {
    sendJson(res, 400, {
      ok: false,
      error: 'Invalid or missing app_id'
    });
    return;
  }

  const rawVersionId = params.get('version_id');
  const versionId = rawVersionId
    ? normalizeUuid(rawVersionId)
    : null;

  if (rawVersionId && !versionId) {
    sendJson(res, 400, {
      ok: false,
      error: 'Invalid version_id'
    });
    return;
  }

  const rawEventId = params.get('event_id');
  const eventId = rawEventId
    ? normalizeUuid(rawEventId)
    : null;

  if (rawEventId && !eventId) {
    sendJson(res, 400, {
      ok: false,
      error: 'Invalid event_id'
    });
    return;
  }

  const rawVisitorId = params.get('visitor_id');
  const visitorId = rawVisitorId
    ? normalizeUuid(rawVisitorId)
    : null;

  if (rawVisitorId && !visitorId) {
    sendJson(res, 400, {
      ok: false,
      error: 'Invalid visitor_id'
    });
    return;
  }

  const rawSessionId = params.get('session_id');
  const sessionId = rawSessionId
    ? normalizeUuid(rawSessionId)
    : null;

  if (rawSessionId && !sessionId) {
    sendJson(res, 400, {
      ok: false,
      error: 'Invalid session_id'
    });
    return;
  }

  const rawSource = params.get('source');
  const source = rawSource
    ? rawSource.trim()
    : 'direct';

  if (!ALLOWED_DOWNLOAD_SOURCES.has(source)) {
    sendJson(res, 400, {
      ok: false,
      error: 'Invalid source'
    });
    return;
  }

  const cfg = getSupabaseConfig();
  const ua = getHeader(req, 'user-agent');
  const ipHmac = dailyHmac(getClientIp(req));
  const uaDigest = sha256Hex(ua.slice(0, 512));

  const {
    device_type: deviceType,
    browser_family: browserFamily
  } = parseUserAgent(ua);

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

  // Analytics is optional. Downloads must work without the service key.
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
          ? Math.max(
              1,
              Math.ceil(
                (new Date(rl.reset_at).getTime() - Date.now()) / 1000
              )
            )
          : 60;

        // Logging is optional; the rate limit still applies.
        sendJson(
          res,
          429,
          {
            ok: false,
            error: 'Too many download requests. Please retry shortly.'
          },
          { 'Retry-After': retryAfter }
        );
        return;
      }
    } catch (rlErr) {
      if (
        isAuthKeyError(rlErr) ||
        isSchemaNotReadyError(rlErr)
      ) {
        canLogAnalytics = false;

        console.warn(
          'Download analytics disabled:',
          rlErr?.message || rlErr?.code
        );
      } else {
        // A rate-limit database problem must not stop downloads.
        console.warn(
          'Download rate limit unavailable:',
          rlErr?.message || rlErr
        );
      }
    }
  }

  // STEP 1: Verify the app using the public Supabase key.
  // This is independent of SUPABASE_SECRET_KEY.
  let appRow = null;

  try {
    appRow = await getPublishedApp(appId);
  } catch (err) {
    console.error(
      'Public app lookup failed:',
      err?.message || err
    );

    sendJson(res, 503, {
      ok: false,
      error: 'Unable to verify app. Please retry later.'
    });
    return;
  }

  if (!appRow) {
    sendJson(res, 404, {
      ok: false,
      error: 'App or published version not found'
    });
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

    sendJson(res, 404, {
      ok: false,
      error: 'App or published version not found'
    });
    return;
  }

  // STEP 2: Verify the requested published version.
  let versionRow = null;

  try {
    versionRow = await getPublishedVersion(
      appId,
      versionId
    );
  } catch (err) {
    console.error(
      'Public version lookup failed:',
      err?.message || err
    );

    sendJson(res, 503, {
      ok: false,
      error: 'Unable to verify app version. Please retry later.'
    });
    return;
  }

  if (!versionRow) {
    if (canLogAnalytics) {
      await safeRecordDownloadRequest({
        ...baseAudit,
        version_id: null,
        status: versionId
          ? 'rejected_invalid'
          : 'rejected_unpublished'
      });
    }

    sendJson(res, 404, {
      ok: false,
      error: 'App or published version not found'
    });
    return;
  }

  if (
    String(versionRow.app_id).toLowerCase() !== appId ||
    versionRow.is_published !== true
  ) {
    if (canLogAnalytics) {
      await safeRecordDownloadRequest({
        ...baseAudit,
        version_id: null,
        status: 'rejected_invalid'
      });
    }

    sendJson(res, 404, {
      ok: false,
      error: 'App or published version not found'
    });
    return;
  }

  // STEP 3: Validate the stored APK URL.
  const downloadUrl = sanitizeHttpUrl(
    versionRow.download_url
  );

  if (!downloadUrl) {
    if (canLogAnalytics) {
      await safeRecordDownloadRequest({
        ...baseAudit,
        version_id: versionRow.id,
        status: 'rejected_invalid'
      });
    }

    sendJson(res, 404, {
      ok: false,
      error: 'Published APK URL is invalid'
    });
    return;
  }

  // STEP 4: Record download analytics without blocking the redirect.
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
      console.warn(
        'Download deduplication unavailable:',
        dedupErr?.message || dedupErr
      );
    }

    await safeRecordDownloadRequest({
      ...baseAudit,
      version_id: versionRow.id,
      status: downloadStatus
    });
  }

  // STEP 5: Redirect directly to the original APK in Supabase Storage.
  setNoStoreHeaders(res);

  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Location', downloadUrl);
  res.statusCode = 302;
  res.end();
}
