
import crypto from 'crypto';

export const DEFAULT_SUPABASE_URL = 'https://tulspmhqitxaabtpifpx.supabase.co';
export const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_t5ITCAe6Wg6nvRW22YuRHQ_HXsQoay';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HOSTNAME_REGEX = /^(?=.{1,255}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

export const ALLOWED_PAGE_EVENT_TYPES = new Set(['page_view', 'app_details_view']);
export const ALLOWED_DOWNLOAD_SOURCES = new Set([
  'card',
  'modal_bottom',
  'modal_box',
  'version_history',
  'direct',
  'api'
]);
export const ALLOWED_APP_EVENT_TYPES = new Set([
  'first_launch',
  'app_open',
  'update_detected',
  'update_download_started',
  'update_installed'
]);

const BOT_UA_REGEX = /\b(bot|crawler|spider|slurp|bingpreview|headlesschrome|lighthouse|pagespeed|uptime|pingdom|gtmetrix|semrush|ahrefs|mj12bot|dotbot|petalbot|bytespider|gptbot|claudebot|facebookexternalhit|twitterbot|whatsapp|telegrambot|discordbot)\b|^(curl|wget|python-requests|python-urllib|go-http-client|axios|node-fetch|undici|libwww-perl)\b/i;

let warnedInvalidEnvUrl = false;
let warnedMismatchedKey = false;

export function resolveValidSupabaseUrl(rawValue) {
  const trimmed = String(rawValue || '').trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_SUPABASE_URL;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin + parsed.pathname.replace(/\/+$/, '');
    }
  } catch {
    // Invalid URL
  }

  if (!warnedInvalidEnvUrl) {
    warnedInvalidEnvUrl = true;
    console.warn(`Invalid SUPABASE_URL environment value; falling back to default URL.`);
  }

  return DEFAULT_SUPABASE_URL;
}

function isPlaceholderKey(key) {
  return !key || /^(your_|replace_with|<.*>|example|changeme)/i.test(key);
}

function extractJwtProjectRef(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return '';

  try {
    const json = Buffer.from(parts[1], 'base64url').toString('utf8');
    const payload = JSON.parse(json);
    return typeof payload?.ref === 'string'
      ? payload.ref.trim().toLowerCase()
      : '';
  } catch {
    return '';
  }
}

export function isAuthKeyError(err) {
  if (!err) return false;

  // HTTP 403 alone does not prove that the API key is invalid.
  // It may indicate table privileges, RLS or policy denial.
  const message = String(err.message || '');
  const code = String(err.code || '');

  return (
    err.status === 401 ||
    /invalid api key|invalid jwt|jwt.*invalid|api key.*invalid|no api key found|unauthorized/i.test(message) ||
    /invalid_api_key|invalid_jwt/i.test(code)
  );
}

export function isSchemaNotReadyError(err) {
  if (!err) return false;

  const code = String(err.code || '');
  const msg = String(err.message || '');

  return (
    code === 'PGRST202' ||
    code === 'PGRST205' ||
    code === '42P01' ||
    code === '42883' ||
    /could not find the (table|function)|does not exist/i.test(msg)
  );
}

export function getSupabaseConfig() {
  const url = resolveValidSupabaseUrl(process.env.SUPABASE_URL);
  const hostMatch = /^https:\/\/([a-z0-9-]+)\.supabase\.co$/i.exec(url);
  const urlProjectRef = hostMatch ? hostMatch[1].toLowerCase() : '';

  const rawCandidates = [
    {
      name: 'SUPABASE_SECRET_KEY',
      value: process.env.SUPABASE_SECRET_KEY
    },
    {
      name: 'SUPABASE_SERVICE_ROLE_KEY',
      value: process.env.SUPABASE_SERVICE_ROLE_KEY
    }
  ];

  const serviceRoleKeys = [];
  const seenKeys = new Set();

  for (const candidate of rawCandidates) {
    const value = String(candidate.value || '').trim();

    if (isPlaceholderKey(value) || /^sb_publishable_/i.test(value)) {
      continue;
    }

    if (urlProjectRef) {
      const keyRef = extractJwtProjectRef(value);

      if (keyRef && keyRef !== urlProjectRef) {
        if (!warnedMismatchedKey) {
          warnedMismatchedKey = true;
          console.warn(`${candidate.name} belongs to a different Supabase project; ignoring it.`);
        }
        continue;
      }
    }

    if (!seenKeys.has(value)) {
      seenKeys.add(value);
      serviceRoleKeys.push({
        name: candidate.name,
        key: value
      });
    }
  }

  let anonKey = String(process.env.SUPABASE_ANON_KEY || '').trim();

  if (isPlaceholderKey(anonKey)) {
    anonKey = DEFAULT_SUPABASE_ANON_KEY;
  } else if (urlProjectRef) {
    const anonRef = extractJwtProjectRef(anonKey);
    if (anonRef && anonRef !== urlProjectRef) {
      anonKey = DEFAULT_SUPABASE_ANON_KEY;
    }
  }

  return {
    url,
    serviceRoleKey: serviceRoleKeys[0]?.key || '',
    serviceRoleKeys,
    anonKey,
    hasServiceRole: serviceRoleKeys.length > 0
  };
}

export function setNoStoreHeaders(res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
}

export function sendJson(res, statusCode, payload, extraHeaders = {}) {
  setNoStoreHeaders(res);

  for (const [k, v] of Object.entries(extraHeaders)) {
    if (v !== undefined && v !== null) {
      res.setHeader(k, String(v));
    }
  }

  const body = JSON.stringify(payload);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(body);
}

export function normalizeUuid(value) {
  if (typeof value !== 'string') return null;

  const trimmed = value.trim().toLowerCase();
  return UUID_REGEX.test(trimmed) ? trimmed : null;
}

export function sanitizeText(value, maxLen = 255) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') return null;

  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (!cleaned) return null;

  return cleaned.slice(0, maxLen);
}

export function sanitizePagePath(value) {
  if (typeof value !== 'string') return null;

  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, '').trim();

  if (!cleaned || cleaned.length > 255) return null;
  if (!cleaned.startsWith('/') || cleaned.startsWith('//')) return null;
  if (cleaned.includes('..')) return null;

  const hashIdx = cleaned.indexOf('#');
  const withoutHash = hashIdx >= 0 ? cleaned.slice(0, hashIdx) : cleaned;

  return withoutHash || '/';
}

export function isExcludedAdminPath(pagePath) {
  if (!pagePath) return false;

  const lower = pagePath.toLowerCase().split('?')[0];

  return (
    lower === '/admin' ||
    lower === '/admin.html' ||
    lower.startsWith('/admin/') ||
    lower.startsWith('/api/')
  );
}

export function sanitizeReferrerDomain(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') return null;

  const trimmed = value.replace(/[\u0000-\u001f\u007f]/g, '').trim().toLowerCase();
  if (!trimmed) return null;

  let host = trimmed;

  if (trimmed.includes('://')) {
    try {
      host = new URL(trimmed).hostname.toLowerCase();
    } catch {
      return null;
    }
  } else {
    host = host.split('/')[0].split(':')[0];
  }

  host = host.replace(/^\.+|\.+$/g, '');

  if (!host || host.length > 255) return null;
  if (host === 'localhost') return 'localhost';

  return HOSTNAME_REGEX.test(host) ? host : null;
}

export function sanitizeHttpUrl(value) {
  if (typeof value !== 'string') return null;

  const trimmed = value.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
      ? parsed.href
      : null;
  } catch {
    return null;
  }
}

export function getQueryParams(req) {
  try {
    const rawUrl = req.originalUrl || req.url || '/';
    const parsed = new URL(rawUrl, 'http://localhost');
    return parsed.searchParams;
  } catch {
    return new URLSearchParams();
  }
}

export function getHeader(req, name) {
  if (!req || !req.headers) return '';

  const val = req.headers[String(name).toLowerCase()];

  if (Array.isArray(val)) return String(val[0] || '');
  return typeof val === 'string' ? val : '';
}

export function getClientIp(req) {
  const xff = getHeader(req, 'x-forwarded-for');
  let rawIp = '';

  if (xff) {
    rawIp = xff.split(',')[0].trim();
  } else {
    rawIp =
      getHeader(req, 'x-real-ip').trim() ||
      getHeader(req, 'cf-connecting-ip').trim() ||
      String(req?.socket?.remoteAddress || req?.connection?.remoteAddress || '').trim();
  }

  if (rawIp.startsWith('::ffff:')) {
    rawIp = rawIp.slice(7);
  }

  return rawIp || '0.0.0.0';
}

export function isBotUserAgent(ua) {
  if (!ua || typeof ua !== 'string') return false;
  return BOT_UA_REGEX.test(ua);
}

export function parseUserAgent(uaRaw) {
  const ua = typeof uaRaw === 'string' ? uaRaw.trim() : '';

  if (!ua) {
    return {
      device_type: 'unknown',
      browser_family: 'Unknown'
    };
  }

  let deviceType = 'desktop';

  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) {
    deviceType = 'tablet';
  } else if (/mobile|iphone|ipod|android.*mobile|windows phone|blackberry|opera mini|iemobile/i.test(ua)) {
    deviceType = 'mobile';
  } else if (!/(windows|macintosh|mac os|linux|x11|cros)/i.test(ua)) {
    deviceType = 'unknown';
  }

  let browserFamily = 'Other';

  if (/samsungbrowser/i.test(ua)) {
    browserFamily = 'Samsung Internet';
  } else if (/edg\/|edga\/|edgios\//i.test(ua)) {
    browserFamily = 'Edge';
  } else if (/opr\/|opera/i.test(ua)) {
    browserFamily = 'Opera';
  } else if (/firefox|fxios/i.test(ua)) {
    browserFamily = 'Firefox';
  } else if (/wv\)|; wv\)/i.test(ua) && /android/i.test(ua)) {
    browserFamily = 'Android WebView';
  } else if (/chrome|crios/i.test(ua) && !/edg|opr/i.test(ua)) {
    browserFamily = 'Chrome';
  } else if (/safari/i.test(ua) && !/chrome|crios|android/i.test(ua)) {
    browserFamily = 'Safari';
  } else if (/okhttp|dalvik|cfnetwork/i.test(ua)) {
    browserFamily = 'Native App';
  } else if (/curl|wget|python|node|go-http/i.test(ua)) {
    browserFamily = 'CLI/HTTP Client';
  }

  return {
    device_type: deviceType,
    browser_family: browserFamily.slice(0, 64)
  };
}

function getDailySaltPeriod() {
  return new Date().toISOString().slice(0, 10);
}

function getAnalyticsPepper() {
  const explicit = String(process.env.ANALYTICS_HASH_PEPPER || '').trim();

  if (explicit) return explicit;

  const { serviceRoleKey } = getSupabaseConfig();

  if (serviceRoleKey) {
    return crypto
      .createHash('sha256')
      .update(`nasser-pepper:${serviceRoleKey}`)
      .digest('hex');
  }

  return 'nasser-apps-fallback-pepper';
}

export function dailyHmac(value) {
  const secret = `${getAnalyticsPepper()}:${getDailySaltPeriod()}`;

  return crypto
    .createHmac('sha256', secret)
    .update(String(value || ''))
    .digest('hex');
}

export function sha256Hex(value) {
  return crypto
    .createHash('sha256')
    .update(String(value || ''))
    .digest('hex');
}

export async function readJsonBody(req, maxBytes = 4096) {
  const contentLengthHeader = getHeader(req, 'content-length');

  if (contentLengthHeader) {
    const declared = Number.parseInt(contentLengthHeader, 10);

    if (Number.isFinite(declared) && declared > maxBytes) {
      const err = new Error('Payload too large');
      err.status = 413;
      throw err;
    }
  }

  let preParsedBody;

  if (req) {
    try {
      preParsedBody = req.body;
    } catch {
      const err = new Error('Malformed JSON payload');
      err.status = 400;
      throw err;
    }
  }

  if (preParsedBody !== undefined && preParsedBody !== null) {
    let rawText = '';

    if (Buffer.isBuffer(preParsedBody)) {
      if (preParsedBody.length > maxBytes) {
        const err = new Error('Payload too large');
        err.status = 413;
        throw err;
      }

      rawText = preParsedBody.toString('utf8');
    } else if (typeof preParsedBody === 'string') {
      if (Buffer.byteLength(preParsedBody, 'utf8') > maxBytes) {
        const err = new Error('Payload too large');
        err.status = 413;
        throw err;
      }

      rawText = preParsedBody;
    } else if (typeof preParsedBody === 'object') {
      rawText = JSON.stringify(preParsedBody);

      if (Buffer.byteLength(rawText, 'utf8') > maxBytes) {
        const err = new Error('Payload too large');
        err.status = 413;
        throw err;
      }

      if (Array.isArray(preParsedBody)) {
        const err = new Error('Request body must be a JSON object');
        err.status = 400;
        throw err;
      }

      return {
        data: preParsedBody,
        rawText
      };
    }

    try {
      const parsed = JSON.parse(rawText);

      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        const err = new Error('Request body must be a JSON object');
        err.status = 400;
        throw err;
      }

      return {
        data: parsed,
        rawText
      };
    } catch (parseErr) {
      if (parseErr.status) throw parseErr;

      const err = new Error('Malformed JSON payload');
      err.status = 400;
      throw err;
    }
  }

  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;

    if (totalBytes > maxBytes) {
      const err = new Error('Payload too large');
      err.status = 413;
      throw err;
    }

    chunks.push(buf);
  }

  const rawText = Buffer.concat(chunks).toString('utf8').trim();

  if (!rawText) {
    const err = new Error('Empty JSON body');
    err.status = 400;
    throw err;
  }

  let parsed;

  try {
    parsed = JSON.parse(rawText);
  } catch {
    const err = new Error('Malformed JSON payload');
    err.status = 400;
    throw err;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    const err = new Error('Request body must be a JSON object');
    err.status = 400;
    throw err;
  }

  return {
    data: parsed,
    rawText
  };
}

export async function supabaseRest(
  pathAndQuery,
  {
    method = 'GET',
    body,
    prefer,
    useAnon = false,
    timeoutMs = 12000
  } = {}
) {
  const cfg = getSupabaseConfig();

  const candidates = useAnon
    ? (cfg.anonKey
        ? [{ name: 'SUPABASE_ANON_KEY', key: cfg.anonKey }]
        : [])
    : cfg.serviceRoleKeys;

  if (!candidates.length) {
    const err = new Error(
      useAnon
        ? 'Supabase publishable/anon key is not configured'
        : 'Supabase secret/service-role key is not configured'
    );

    err.status = 503;
    throw err;
  }

  const cleanPath = String(pathAndQuery || '').replace(/^\/+/, '');

  if (!cleanPath) {
    const err = new Error('Supabase REST path is empty');
    err.status = 400;
    throw err;
  }

  const url = new URL(
    `rest/v1/${cleanPath}`,
    `${cfg.url.replace(/\/+$/, '')}/`
  ).toString();

  const requestBody = body !== undefined
    ? JSON.stringify(body)
    : undefined;

  let lastAuthError = null;

  for (let index = 0; index < candidates.length; index += 1) {
    const candidate = candidates[index];
    const key = candidate.key;

    const headers = {
      apikey: key,
      Accept: 'application/json'
    };

    const isOpaqueApiKey = /^(sb_publishable_|sb_secret_)/i.test(key);

    if (!isOpaqueApiKey) {
      headers.Authorization = `Bearer ${key}`;
    }

    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    if (prefer) {
      headers.Prefer = prefer;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let response;

    try {
      response = await fetch(url, {
        method,
        headers,
        body: requestBody,
        signal: controller.signal
      });
    } catch (fetchErr) {
      const cause = fetchErr?.cause;

      const detail = [
        fetchErr?.name || 'FetchError',
        fetchErr?.message || 'Supabase network request failed',
        cause?.code,
        cause?.message
      ].filter(Boolean).join(' | ');

      const err = new Error(`Supabase network request failed: ${detail}`);
      err.code = cause?.code || fetchErr?.code;
      err.cause = fetchErr;
      err.urlHost = new URL(url).host;

      throw err;
    } finally {
      clearTimeout(timer);
    }

    const responseText = await response.text();
    let json = null;

    if (responseText) {
      try {
        json = JSON.parse(responseText);
      } catch {
        json = null;
      }
    }

    if (response.ok) {
      return json;
    }

    const message =
      (json && (
        json.message ||
        json.error_description ||
        json.error ||
        json.hint
      )) ||
      (responseText ? responseText.slice(0, 500) : '') ||
      `Supabase HTTP ${response.status}`;

    const err = new Error(String(message));

    err.status = response.status;
    err.code = json && json.code ? String(json.code) : undefined;
    err.details = json && json.details ? String(json.details) : undefined;
    err.hint = json && json.hint ? String(json.hint) : undefined;

    // Retry only explicit authentication failures with another configured key.
    const isCredentialFailure =
      response.status === 401 ||
      /invalid api key|invalid jwt|api key.*invalid|unauthorized/i.test(String(message));

    if (!useAnon && isCredentialFailure && index < candidates.length - 1) {
      lastAuthError = err;
      console.warn(`Supabase rejected ${candidate.name}; trying the other configured server key.`);
      continue;
    }

    // Never log API keys or authorization headers.
    console.error(
      'Supabase REST request failed:',
      JSON.stringify({
        status: response.status,
        key_source: candidate.name,
        key_type: isOpaqueApiKey ? 'opaque' : 'jwt',
        path: cleanPath,
        code: err.code || null,
        message: String(err.message || '').slice(0, 700),
        details: err.details || null,
        hint: err.hint || null
      })
    );

    throw err;
  }

  throw lastAuthError ||
    new Error('Supabase authentication failed for all configured server keys');
}

export async function supabaseRpc(
  fnName,
  params = {},
  { timeoutMs = 6000 } = {}
) {
  return supabaseRest(`rpc/${encodeURIComponent(fnName)}`, {
    method: 'POST',
    body: params,
    timeoutMs
  });
}

export async function consumeRateLimit({
  bucketKey,
  windowSeconds,
  maxHits
}) {
  const result = await supabaseRpc('consume_analytics_rate_limit', {
    p_bucket_key: bucketKey,
    p_window_seconds: windowSeconds,
    p_max_hits: maxHits
  });

  const row = Array.isArray(result) ? result[0] : result;

  if (!row || typeof row.allowed !== 'boolean') {
    throw new Error('Unexpected response from consume_analytics_rate_limit');
  }

  return row;
}

export function getTelemetrySecretForApp(appId) {
  const mapRaw = String(process.env.APP_TELEMETRY_SIGNING_KEYS || '').trim();

  if (mapRaw) {
    try {
      const parsed = JSON.parse(mapRaw);

      if (
        parsed &&
        typeof parsed === 'object' &&
        typeof parsed[appId] === 'string' &&
        parsed[appId].trim()
      ) {
        return parsed[appId].trim();
      }
    } catch {
      // Ignore malformed map and check fallback secret.
    }
  }

  const single = String(process.env.APP_TELEMETRY_SIGNING_SECRET || '').trim();

  return single || '';
}

export function verifyAppTelemetrySignature({
  secret,
  signatureHex,
  timestampRaw,
  rawBody
}) {
  if (!secret) {
    return {
      configured: false,
      valid: true
    };
  }

  if (!signatureHex || !timestampRaw) {
    return {
      configured: true,
      valid: false,
      reason: 'missing_signature_headers'
    };
  }

  const tsNum = Number(timestampRaw);

  if (!Number.isFinite(tsNum)) {
    return {
      configured: true,
      valid: false,
      reason: 'invalid_timestamp'
    };
  }

  const tsSeconds = tsNum > 1e12
    ? Math.floor(tsNum / 1000)
    : Math.floor(tsNum);

  const nowSeconds = Math.floor(Date.now() / 1000);

  if (Math.abs(nowSeconds - tsSeconds) > 300) {
    return {
      configured: true,
      valid: false,
      reason: 'timestamp_expired'
    };
  }

  const cleanSig = String(signatureHex)
    .trim()
    .replace(/^sha256=/i, '')
    .toLowerCase();

  if (!/^[0-9a-f]{64}$/.test(cleanSig)) {
    return {
      configured: true,
      valid: false,
      reason: 'invalid_signature_format'
    };
  }

  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${tsSeconds}.${rawBody}`)
    .digest('hex');

  const a = Buffer.from(cleanSig, 'hex');
  const b = Buffer.from(expected, 'hex');

  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return {
      configured: true,
      valid: false,
      reason: 'signature_mismatch'
    };
  }

  return {
    configured: true,
    valid: true
  };
}
