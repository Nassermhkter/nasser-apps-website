import {
  getQueryParams,
  isAuthKeyError,
  normalizeUuid,
  sanitizeHttpUrl,
  sanitizeText,
  sendJson,
  setNoStoreHeaders,
  supabaseRest
} from '../lib/analytics-server.js';

const CANONICAL_BASE_URL = 'https://nasser-apps.vercel.app';
const QUERY_TIMEOUT_MS = 4500;
const MAX_ANDROID_VERSION_CODE = 2147483647;

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PACKAGE_NAME_REGEX = /^[a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z][a-zA-Z0-9_]*)+$/;
const VERSION_NAME_REGEX = /^v?(\d+(?:\.\d+){0,3})(?:[-+][0-9a-zA-Z.-]+)?$/i;

const DEFAULT_ANDROID_APP_REGISTRY = Object.freeze({
  'eden-s-ears': Object.freeze({
    appId: 'acb0db7b-874c-464f-870a-a6f091271878',
    packageName: 'com.aistudio.adhanaden.yemxkp'
  }),
  'masroofi': Object.freeze({
    appId: '7fa4e5d1-77a5-4bed-b947-c4800f17b78b',
    packageName: 'com.aistudio.masroofi.q7k9mx'
  }),
  'rasd': Object.freeze({
    appId: '9bfd936b-d188-422e-9c21-9c3f6e3bfbe3',
    packageName: 'com.aistudio.rasdfit.qwmzpk'
  }),
  // DASH BLADE resolves its appId from the existing apps table after registration.
  'dash-blade': Object.freeze({
    appId: null,
    packageName: 'com.aistudio.vanguardslash.kxrqmt'
  })
});

function isValidSlug(value) {
  return typeof value === 'string' &&
    value.length >= 1 &&
    value.length <= 100 &&
    SLUG_REGEX.test(value);
}

function isValidPackageName(value) {
  return (
    typeof value === 'string' &&
    value.length >= 3 &&
    value.length <= 150 &&
    PACKAGE_NAME_REGEX.test(value)
  );
}

export function getTrustedAndroidAppRegistry() {
  const registry = new Map();

  for (const [slug, entry] of Object.entries(DEFAULT_ANDROID_APP_REGISTRY)) {
    registry.set(slug, {
      appId: entry.appId ? entry.appId.toLowerCase() : null,
      packageName: entry.packageName
    });
  }

  const rawEnvRegistry = String(
    process.env.ANDROID_APP_REGISTRY_JSON || ''
  ).trim();

  if (rawEnvRegistry) {
    try {
      const parsed = JSON.parse(rawEnvRegistry);

      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        for (const [rawSlug, rawEntry] of Object.entries(parsed)) {
          const slug = typeof rawSlug === 'string'
            ? rawSlug.trim().toLowerCase()
            : '';

          if (!isValidSlug(slug)) continue;

          if (typeof rawEntry === 'string') {
            const pkg = rawEntry.trim();

            if (isValidPackageName(pkg)) {
              registry.set(slug, {
                appId: null,
                packageName: pkg
              });
            }
          } else if (
            rawEntry &&
            typeof rawEntry === 'object' &&
            !Array.isArray(rawEntry)
          ) {
            const pkg = typeof rawEntry.packageName === 'string'
              ? rawEntry.packageName.trim()
              : '';

            if (!isValidPackageName(pkg)) continue;

            const hasAppId =
              rawEntry.appId !== undefined &&
              rawEntry.appId !== null &&
              rawEntry.appId !== '';

            const appId = hasAppId
              ? normalizeUuid(String(rawEntry.appId))
              : null;

            if (hasAppId && !appId) continue;

            registry.set(slug, {
              appId,
              packageName: pkg
            });
          }
        }
      }
    } catch {
      console.warn(
        'Ignoring malformed ANDROID_APP_REGISTRY_JSON configuration'
      );
    }
  }

  return registry;
}

export function parseVersion(rawVersion) {
  if (typeof rawVersion !== 'string') return null;

  const trimmed = rawVersion.trim();

  if (
    !trimmed ||
    trimmed.length > 64 ||
    !VERSION_NAME_REGEX.test(trimmed)
  ) {
    return null;
  }

  const normalized = trimmed.replace(/^v/i, '');
  const withoutBuild = normalized.split('+')[0];
  const dashIdx = withoutBuild.indexOf('-');

  const coreStr = dashIdx >= 0
    ? withoutBuild.slice(0, dashIdx)
    : withoutBuild;

  const preStr = dashIdx >= 0
    ? withoutBuild.slice(dashIdx + 1)
    : '';

  const coreParts = coreStr
    .split('.')
    .map((part) => Number.parseInt(part, 10));

  if (coreParts.some((n) => !Number.isFinite(n) || n < 0)) {
    return null;
  }

  const preParts = preStr
    ? preStr.split('.').filter((p) => p.length > 0)
    : [];

  return { coreParts, preParts };
}

export function compareVersions(versionA, versionB) {
  const a = parseVersion(versionA);
  const b = parseVersion(versionB);

  if (!a || !b) return null;

  const maxLen = Math.max(
    a.coreParts.length,
    b.coreParts.length
  );

  for (let i = 0; i < maxLen; i += 1) {
    const numA = a.coreParts[i] ?? 0;
    const numB = b.coreParts[i] ?? 0;

    if (numA !== numB) {
      return numA > numB ? 1 : -1;
    }
  }

  if (a.preParts.length === 0 && b.preParts.length === 0) {
    return 0;
  }

  if (a.preParts.length === 0) return 1;
  if (b.preParts.length === 0) return -1;

  const maxPre = Math.max(
    a.preParts.length,
    b.preParts.length
  );

  for (let i = 0; i < maxPre; i += 1) {
    const partA = a.preParts[i];
    const partB = b.preParts[i];

    if (partA === undefined) return -1;
    if (partB === undefined) return 1;

    const isNumA = /^\d+$/.test(partA);
    const isNumB = /^\d+$/.test(partB);

    if (isNumA && isNumB) {
      const nA = Number.parseInt(partA, 10);
      const nB = Number.parseInt(partB, 10);

      if (nA !== nB) {
        return nA > nB ? 1 : -1;
      }
    } else if (isNumA !== isNumB) {
      return isNumA ? -1 : 1;
    } else {
      const cmp = partA.localeCompare(partB, 'en');

      if (cmp !== 0) {
        return cmp > 0 ? 1 : -1;
      }
    }
  }

  return 0;
}

export function isUpdateAvailable({
  latestVersion,
  latestBuild,
  currentVersion,
  currentBuild
}) {
  if (!Number.isInteger(latestBuild) || latestBuild <= 0) {
    return false;
  }

  if (!Number.isInteger(currentBuild) || currentBuild <= 0) {
    return false;
  }

  const versionComparison = compareVersions(
    latestVersion,
    currentVersion
  );

  if (versionComparison === null) return false;

  return (
    versionComparison > 0 &&
    latestBuild > currentBuild
  );
}

function buildOfficialDownloadUrl(appId, versionId) {
  const url = new URL('/api/download', CANONICAL_BASE_URL);

  url.searchParams.set('app_id', String(appId));
  url.searchParams.set('version_id', String(versionId));
  url.searchParams.set('source', 'api');

  return url.toString();
}

async function runReadQuery(pathAndQuery, preferAnon) {
  try {
    return await supabaseRest(pathAndQuery, {
      useAnon: preferAnon,
      timeoutMs: QUERY_TIMEOUT_MS
    });
  } catch (err) {
    if (!preferAnon && isAuthKeyError(err)) {
      return supabaseRest(pathAndQuery, {
        useAnon: true,
        timeoutMs: QUERY_TIMEOUT_MS
      });
    }

    throw err;
  }
}

export function selectLatestPublishedVersion(rows, expectedAppId) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return null;
  }

  const valid = rows.filter((row) => {
    if (!row || row.is_published !== true) return false;

    if (
      String(row.app_id || '').toLowerCase() !== expectedAppId
    ) {
      return false;
    }

    if (!normalizeUuid(String(row.id || ''))) return false;
    if (!parseVersion(row.version)) return false;

    const buildNum = Number(row.build_number);

    if (
      !Number.isInteger(buildNum) ||
      buildNum <= 0 ||
      buildNum > MAX_ANDROID_VERSION_CODE
    ) {
      return false;
    }

    return Boolean(sanitizeHttpUrl(row.download_url));
  });

  if (valid.length === 0) return null;

  valid.sort((a, b) => {
    const verCmp = compareVersions(b.version, a.version);

    if (verCmp !== null && verCmp !== 0) {
      return verCmp;
    }

    const buildDiff =
      Number(b.build_number) - Number(a.build_number);

    if (buildDiff !== 0) return buildDiff;

    const latestDiff =
      (b.is_latest === true ? 1 : 0) -
      (a.is_latest === true ? 1 : 0);

    if (latestDiff !== 0) return latestDiff;

    const pubA = a.published_at
      ? Date.parse(a.published_at) || 0
      : 0;

    const pubB = b.published_at
      ? Date.parse(b.published_at) || 0
      : 0;

    return pubB - pubA;
  });

  return valid[0];
}

export default async function handler(req, res) {
  setNoStoreHeaders(res);
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(
      res,
      405,
      { success: false, error: 'Method not allowed' },
      { Allow: 'GET, HEAD' }
    );

    return;
  }

  const sendReply = (statusCode, payload) => {
    if (req.method === 'HEAD') {
      setNoStoreHeaders(res);
      res.statusCode = statusCode;
      res.setHeader(
        'Content-Type',
        'application/json; charset=utf-8'
      );
      res.end();
      return;
    }

    sendJson(res, statusCode, payload);
  };

  const params = getQueryParams(req);

  const slug = sanitizeText(params.get('slug'), 100);

  if (!slug || !isValidSlug(slug)) {
    sendReply(400, {
      success: false,
      error: 'Invalid or missing slug parameter'
    });
    return;
  }

  const currentVersion = sanitizeText(
    params.get('currentVersion'),
    64
  );

  if (!currentVersion || !parseVersion(currentVersion)) {
    sendReply(400, {
      success: false,
      error: 'Invalid or missing currentVersion parameter'
    });
    return;
  }

  const rawCurrentBuild = sanitizeText(
    params.get('currentBuild'),
    16
  );

  if (!rawCurrentBuild || !/^\d+$/.test(rawCurrentBuild)) {
    sendReply(400, {
      success: false,
      error: 'Invalid or missing currentBuild parameter'
    });
    return;
  }

  const currentBuild = Number.parseInt(
    rawCurrentBuild,
    10
  );

  if (
    !Number.isInteger(currentBuild) ||
    currentBuild <= 0 ||
    currentBuild > MAX_ANDROID_VERSION_CODE
  ) {
    sendReply(400, {
      success: false,
      error: 'currentBuild must be a positive integer'
    });
    return;
  }

  const packageName = sanitizeText(
    params.get('packageName'),
    150
  );

  if (!packageName || !isValidPackageName(packageName)) {
    sendReply(400, {
      success: false,
      error: 'Invalid or missing packageName parameter'
    });
    return;
  }

  const trustedRegistry = getTrustedAndroidAppRegistry();
  const trustedApp = trustedRegistry.get(slug);

  if (!trustedApp) {
    sendReply(404, {
      success: false,
      error: 'App not found'
    });
    return;
  }

  if (packageName !== trustedApp.packageName) {
    sendReply(403, {
      success: false,
      error: 'Package name verification failed'
    });
    return;
  }

  // Update checks only read publicly published app/version data.
  // Always use the public anon/publishable key so a missing or rejected
  // server secret cannot disable automatic updates for installed apps.
  const preferAnon = true;

  let appRow = null;

  try {
    const apps = await runReadQuery(
      `apps?select=id,name,name_en,slug,platform,status&slug=eq.${encodeURIComponent(slug)}&status=eq.published&limit=1`,
      preferAnon
    );

    appRow = Array.isArray(apps) && apps.length > 0
      ? apps[0]
      : null;
  } catch (err) {
    console.error(
      'App lookup failed during update check:',
      err?.message || err
    );

    sendReply(503, {
      success: false,
      error: 'Update check service temporarily unavailable'
    });

    return;
  }

  if (!appRow) {
    sendReply(404, {
      success: false,
      error: 'App not found'
    });
    return;
  }

  const normalizedPlatform = String(
    appRow.platform || ''
  ).trim().toLowerCase();

  if (
    appRow.status !== 'published' ||
    normalizedPlatform !== 'android'
  ) {
    sendReply(404, {
      success: false,
      error: 'App not found'
    });
    return;
  }

  const resolvedAppId = normalizeUuid(
    String(appRow.id || '')
  );

  if (
    !resolvedAppId ||
    (trustedApp.appId && resolvedAppId !== trustedApp.appId)
  ) {
    console.warn(
      `Trusted appId mismatch for slug "${slug}"`
    );

    sendReply(403, {
      success: false,
      error: 'Application identity verification failed'
    });

    return;
  }

  let versionRows = [];

  try {
    const rows = await runReadQuery(
      `app_versions?select=id,app_id,version,build_number,release_notes,download_url,file_size_bytes,min_android_version,is_latest,is_published,published_at,created_at&app_id=eq.${encodeURIComponent(resolvedAppId)}&is_published=eq.true&order=is_latest.desc,build_number.desc,published_at.desc.nullslast&limit=10`,
      preferAnon
    );

    versionRows = Array.isArray(rows) ? rows : [];
  } catch (err) {
    console.error(
      'Version lookup failed during update check:',
      err?.message || err
    );

    sendReply(503, {
      success: false,
      error: 'Update check service temporarily unavailable'
    });

    return;
  }

  const latestVersion = selectLatestPublishedVersion(
    versionRows,
    resolvedAppId
  );

  if (!latestVersion) {
    sendReply(200, {
      success: true,
      updateAvailable: false,
      message: 'You are using the latest version.'
    });

    return;
  }

  const latestBuildNumber = Number(
    latestVersion.build_number
  );

  const latestVersionName = String(
    latestVersion.version
  ).trim();

  if (
    !isUpdateAvailable({
      latestVersion: latestVersionName,
      latestBuild: latestBuildNumber,
      currentVersion,
      currentBuild
    })
  ) {
    sendReply(200, {
      success: true,
      updateAvailable: false,
      message: 'You are using the latest version.'
    });

    return;
  }

  const fileSizeNum = Number(
    latestVersion.file_size_bytes
  );

  const fileSizeBytes =
    Number.isFinite(fileSizeNum) && fileSizeNum >= 0
      ? Math.trunc(fileSizeNum)
      : null;

  const minAndroid =
    typeof latestVersion.min_android_version === 'string' &&
    latestVersion.min_android_version.trim()
      ? latestVersion.min_android_version.trim()
      : null;

  sendReply(200, {
    success: true,
    updateAvailable: true,

    app: {
      name: String(
        appRow.name || appRow.name_en || appRow.slug
      ).trim(),
      slug: String(appRow.slug).trim()
    },

    update: {
      version: latestVersionName,
      buildNumber: latestBuildNumber,
      releaseNotes:
        typeof latestVersion.release_notes === 'string'
          ? latestVersion.release_notes
          : '',
      fileSizeBytes,
      minimumAndroidVersion: minAndroid,
      downloadUrl: buildOfficialDownloadUrl(
        resolvedAppId,
        latestVersion.id
      ),
      publishedAt:
        latestVersion.published_at ||
        latestVersion.created_at ||
        null
    }
  });
}
