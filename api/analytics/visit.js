
import {
  ALLOWED_PAGE_EVENT_TYPES,
  consumeRateLimit,
  dailyHmac,
  getClientIp,
  getHeader,
  getSupabaseConfig,
  isAuthKeyError,
  isBotUserAgent,
  isExcludedAdminPath,
  isSchemaNotReadyError,
  normalizeUuid,
  parseUserAgent,
  readJsonBody,
  sanitizePagePath,
  sanitizeReferrerDomain,
  sendJson,
  setNoStoreHeaders,
  supabaseRest
} from '../../lib/analytics-server.js';

const MAX_BODY_BYTES = 4096;
const POPULAR_WINDOW_DAYS = 30;
const POPULAR_LIMIT = 8;
const POPULAR_CACHE_TTL_MS = 30 * 1000;

let popularAnalyticsCache = null;

function cachePopularAnalytics(payload) {
  popularAnalyticsCache = {
    payload,
    expiresAt: Date.now() + POPULAR_CACHE_TTL_MS
  };
}

function sendHead(res, statusCode = 200) {
  setNoStoreHeaders(res);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Allow', 'GET, HEAD, POST, OPTIONS');
  res.end();
}

function sendUnavailable(res) {
  const payload = {
    ok: true,
    available: false,
    items: []
  };
  cachePopularAnalytics(payload);
  sendJson(res, 200, payload);
}

async function handleGetPopular(req, res) {
  const cfg = getSupabaseConfig();

  if (!cfg.hasServiceRole) {
    sendUnavailable(res);
    return;
  }

  try {
    const ipHmac = dailyHmac(getClientIp(req));

    const rl = await consumeRateLimit({
      bucketKey: dailyHmac(`popular_rl:${ipHmac}`),
      windowSeconds: 60,
      maxHits: 60
    });

    if (!rl.allowed) {
      sendJson(
        res,
        429,
        { ok: false, error: 'Too many analytics requests' },
        {
          'Retry-After': rl.reset_at
            ? Math.max(
                1,
                Math.ceil(
                  (new Date(rl.reset_at).getTime() - Date.now()) / 1000
                )
              )
            : 60
        }
      );
      return;
    }
  } catch (err) {
    if (isAuthKeyError(err) || isSchemaNotReadyError(err)) {
      sendUnavailable(res);
      return;
    }

    console.warn(
      'Popular analytics rate limit unavailable:',
      err?.message || err
    );
  }

  if (
    popularAnalyticsCache &&
    popularAnalyticsCache.expiresAt > Date.now()
  ) {
    sendJson(res, 200, popularAnalyticsCache.payload);
    return;
  }

  try {
    const now = new Date();

    const start = new Date(
      now.getTime() -
      POPULAR_WINDOW_DAYS * 24 * 60 * 60 * 1000
    );

    const startFilter = encodeURIComponent(start.toISOString());

    const [apps, viewEvents, downloadEvents] = await Promise.all([
      supabaseRest(
        'apps?select=id,name,slug,status&status=eq.published&limit=200',
        { useAnon: true }
      ),

      supabaseRest(
        `analytics_page_events?select=app_id&event_type=eq.app_details_view&app_id=not.is.null&created_at=gte.${startFilter}&limit=10000`
      ),

      supabaseRest(
        `download_requests?select=app_id&status=eq.redirected&created_at=gte.${startFilter}&limit=10000`
      )
    ]);

    if (
      !Array.isArray(apps) ||
      !Array.isArray(viewEvents) ||
      !Array.isArray(downloadEvents)
    ) {
      sendUnavailable(res);
      return;
    }

    const viewsByApp = new Map();

    for (const event of viewEvents) {
      if (event?.app_id) {
        viewsByApp.set(
          event.app_id,
          (viewsByApp.get(event.app_id) || 0) + 1
        );
      }
    }

    const downloadsByApp = new Map();

    for (const event of downloadEvents) {
      if (event?.app_id) {
        downloadsByApp.set(
          event.app_id,
          (downloadsByApp.get(event.app_id) || 0) + 1
        );
      }
    }

    const items = apps
      .map((app) => {
        const detailsViews = viewsByApp.get(app.id) || 0;
        const redirectedDownloads = downloadsByApp.get(app.id) || 0;

        return {
          app_id: app.id,
          app_name: app.name,
          slug: app.slug,
          views: detailsViews,
          details_views: detailsViews,
          downloads: redirectedDownloads,
          redirected_downloads: redirectedDownloads
        };
      })
      .filter((item) => item.views > 0 || item.downloads > 0)
      .sort((a, b) =>
        (b.downloads - a.downloads) ||
        (b.views - a.views) ||
        String(a.app_name || '').localeCompare(
          String(b.app_name || '')
        )
      )
      .slice(0, POPULAR_LIMIT);

    const payload = {
      ok: true,
      available: items.length > 0,
      window_days: POPULAR_WINDOW_DAYS,
      items
    };

    cachePopularAnalytics(payload);
    sendJson(res, 200, payload);
  } catch (err) {
    if (isAuthKeyError(err) || isSchemaNotReadyError(err)) {
      sendUnavailable(res);
      return;
    }

    console.error(
      'Popular analytics error:',
      err?.message || err
    );

    sendUnavailable(res);
  }
}

async function handlePostVisit(req, res) {
  let body;

  try {
    ({ data: body } = await readJsonBody(
      req,
      MAX_BODY_BYTES
    ));
  } catch (err) {
    sendJson(
      res,
      err.status || 400,
      {
        ok: false,
        error: err.message || 'Invalid JSON body'
      }
    );
    return;
  }

  const eventId = normalizeUuid(body.event_id);
  const visitorId = normalizeUuid(body.visitor_id);
  const sessionId = normalizeUuid(body.session_id);

  const eventType =
    typeof body.event_type === 'string'
      ? body.event_type.trim()
      : '';

  const pagePath = sanitizePagePath(body.page_path);

  const referrerInput =
    body.referrer_domain ?? body.referrer;

  const referrerDomain =
    sanitizeReferrerDomain(referrerInput);

  if (!eventId || !visitorId || !sessionId) {
    sendJson(res, 400, {
      ok: false,
      error: 'Invalid or missing event_id, visitor_id, or session_id'
    });
    return;
  }

  if (!ALLOWED_PAGE_EVENT_TYPES.has(eventType)) {
    sendJson(res, 400, {
      ok: false,
      error: 'Invalid event_type'
    });
    return;
  }

  if (!pagePath) {
    sendJson(res, 400, {
      ok: false,
      error: 'Invalid or missing page_path'
    });
    return;
  }

  let appId = null;

  if (eventType === 'app_details_view') {
    appId = normalizeUuid(body.app_id);

    if (!appId) {
      sendJson(res, 400, {
        ok: false,
        error: 'app_id is required for app_details_view'
      });
      return;
    }
  } else if (
    body.app_id !== undefined &&
    body.app_id !== null &&
    body.app_id !== ''
  ) {
    sendJson(res, 400, {
      ok: false,
      error: 'app_id must be null for page_view'
    });
    return;
  }

  if (
    referrerInput !== undefined &&
    referrerInput !== null &&
    referrerInput !== '' &&
    !referrerDomain
  ) {
    sendJson(res, 400, {
      ok: false,
      error: 'Invalid referrer_domain'
    });
    return;
  }

  if (isExcludedAdminPath(pagePath)) {
    sendJson(res, 202, {
      ok: true,
      ignored: true,
      reason: 'excluded_path'
    });
    return;
  }

  const ua = getHeader(req, 'user-agent');

  if (isBotUserAgent(ua)) {
    sendJson(res, 202, {
      ok: true,
      ignored: true,
      reason: 'bot'
    });
    return;
  }

  const cfg = getSupabaseConfig();

  if (!cfg.hasServiceRole) {
    sendJson(res, 503, {
      ok: false,
      error: 'Analytics service not configured'
    });
    return;
  }

  const ipHmac = dailyHmac(getClientIp(req));

  const {
    device_type: deviceType,
    browser_family: browserFamily
  } = parseUserAgent(ua);

  try {
    const rlBucket = dailyHmac(`visit_rl:${ipHmac}`);

    const rl = await consumeRateLimit({
      bucketKey: rlBucket,
      windowSeconds: 60,
      maxHits: 40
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

      sendJson(
        res,
        429,
        {
          ok: false,
          error: 'Too many analytics requests'
        },
        {
          'Retry-After': retryAfter
        }
      );

      return;
    }
  } catch (rlErr) {
    if (isAuthKeyError(rlErr)) {
      console.warn(
        'Visit analytics disabled: Supabase rejected service key'
      );

      sendJson(res, 503, {
        ok: false,
        error: 'Analytics service key invalid or mismatched'
      });

      return;
    }

    if (isSchemaNotReadyError(rlErr)) {
      console.warn(
        'Visit analytics skipped (schema not initialized yet):',
        rlErr?.message || rlErr?.code
      );

      sendJson(res, 503, {
        ok: false,
        error: 'Analytics schema not initialized yet'
      });

      return;
    }

    console.error(
      'Visit rate limit error:',
      rlErr?.message || rlErr
    );
  }

  try {
    // Verify that the app exists and is published.
    // Use the public key for this read-only check.
    if (eventType === 'app_details_view' && appId) {
      const apps = await supabaseRest(
        `apps?select=id,status&id=eq.${encodeURIComponent(appId)}&status=eq.published&limit=1`,
        {
          useAnon: true
        }
      );

      if (!Array.isArray(apps) || apps.length === 0) {
        sendJson(res, 404, {
          ok: false,
          error: 'Published app not found'
        });

        return;
      }
    }

    const nowIso = new Date().toISOString();

    const visitorInsert = await supabaseRest(
      'analytics_visitors?on_conflict=visitor_id',
      {
        method: 'POST',
        prefer: 'resolution=ignore-duplicates,return=representation',
        body: {
          visitor_id: visitorId,
          first_seen_at: nowIso,
          last_seen_at: nowIso,
          first_referrer_domain: referrerDomain,
          device_type: deviceType,
          browser_family: browserFamily
        }
      }
    );

    if (
      Array.isArray(visitorInsert) &&
      visitorInsert.length === 0
    ) {
      await supabaseRest(
        `analytics_visitors?visitor_id=eq.${encodeURIComponent(visitorId)}`,
        {
          method: 'PATCH',
          prefer: 'return=minimal',
          body: {
            last_seen_at: nowIso,
            device_type: deviceType,
            browser_family: browserFamily
          }
        }
      );
    }

    const sessionInsert = await supabaseRest(
      'analytics_sessions?on_conflict=session_id',
      {
        method: 'POST',
        prefer: 'resolution=ignore-duplicates,return=representation',
        body: {
          session_id: sessionId,
          visitor_id: visitorId,
          started_at: nowIso,
          last_activity_at: nowIso,
          entry_path: pagePath,
          referrer_domain: referrerDomain,
          device_type: deviceType,
          browser_family: browserFamily,
          ip_hmac: ipHmac
        }
      }
    );

    if (
      Array.isArray(sessionInsert) &&
      sessionInsert.length === 0
    ) {
      await supabaseRest(
        `analytics_sessions?session_id=eq.${encodeURIComponent(sessionId)}`,
        {
          method: 'PATCH',
          prefer: 'return=minimal',
          body: {
            last_activity_at: nowIso,
            device_type: deviceType,
            browser_family: browserFamily
          }
        }
      );
    }

    await supabaseRest(
      'analytics_page_events?on_conflict=event_id',
      {
        method: 'POST',
        prefer: 'resolution=ignore-duplicates,return=minimal',
        body: {
          event_id: eventId,
          visitor_id: visitorId,
          session_id: sessionId,
          event_type: eventType,
          page_path: pagePath,
          app_id: appId,
          referrer_domain: referrerDomain,
          device_type: deviceType,
          browser_family: browserFamily
        }
      }
    );

    sendJson(res, 201, {
      ok: true,
      event_id: eventId
    });
  } catch (err) {
    if (isAuthKeyError(err)) {
      console.warn(
        'Visit analytics authentication error:',
        err?.message || err
      );

      sendJson(res, 503, {
        ok: false,
        error: 'Analytics authentication failed'
      });

      return;
    }

    if (isSchemaNotReadyError(err)) {
      console.warn(
        'Visit analytics schema error:',
        err?.message || err?.code
      );

      sendJson(res, 503, {
        ok: false,
        error: 'Analytics schema not initialized yet'
      });

      return;
    }

    console.error(
      'Visit analytics error:',
      err?.message || err
    );

    sendJson(res, 500, {
      ok: false,
      error: 'Failed to record analytics visit'
    });
  }
}

export default async function handler(req, res) {
  setNoStoreHeaders(res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Allow', 'GET, HEAD, POST, OPTIONS');
    res.end();
    return;
  }

  if (req.method === 'HEAD') {
    sendHead(res, req.query?.popular === '1' ? 200 : 400);
    return;
  }

  if (req.method === 'GET') {
    if (req.query?.popular === '1') {
      await handleGetPopular(req, res);
      return;
    }

    sendJson(res, 400, {
      ok: false,
      error: 'Unsupported analytics query'
    });

    return;
  }

  if (req.method !== 'POST') {
    sendJson(
      res,
      405,
      {
        ok: false,
        error: 'Method not allowed'
      },
      {
        Allow: 'GET, HEAD, POST, OPTIONS'
      }
    );

    return;
  }

  await handlePostVisit(req, res);
}
