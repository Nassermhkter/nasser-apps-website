import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY } from './supabase-client.js?v=20261218-2';
import { lucideIcon, hydrateLucideIcons } from './icons.js?v=20261218-3';
import {
  SOCIAL_PLATFORMS,
  normalizePlatformKey,
  getSocialPlatformMeta,
  getSocialDisplayLabel,
  renderSocialBrandIcon,
  validateAndFormatSocialValue,
  normalizeSocialLinksData,
  serializeSocialLinksData
} from './social-icons.js?v=20261218-2';
import {
  DEFAULT_PLATFORM_SETTINGS,
  THEME_PRESETS,
  FONT_OPTIONS,
  DESIGN_SECTIONS_META,
  PROPOSED_PLATFORM_SETTINGS_SQL,
  createDefaultPlatformSettings,
  sanitizeHexColor,
  normalizePlatformSettings,
  buildCssVarsForSettings,
  ensureFontLoaded,
  writeCachedPlatformSettings,
  applyPlatformDesignToElement
} from './platform-theme.js?v=20261218-2';

const MAX_APK_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
const MAX_ICON_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
const R2_APK_MIME = 'application/vnd.android.package-archive';
const TUS_CHUNK_SIZE_BYTES = 6 * 1024 * 1024; // Legacy helper retained; APK flow now uploads to R2.
const TUS_STALL_TIMEOUT_MS = 45 * 1000;
const XHR_UPLOAD_TIMEOUT_MS = 15 * 60 * 1000;
const ICON_UPLOAD_TIMEOUT_MS = 60 * 1000;
const ALLOWED_ICON_MIMES = ['image/png', 'image/jpeg', 'image/webp'];
const ALLOWED_PLATFORMS = ['android', 'web', 'ios', 'windows', 'other'];
const PLATFORM_LABELS = {
  android: 'Android',
  web: 'Web',
  ios: 'iOS',
  windows: 'Windows',
  other: 'أخرى'
};

const TAB_META = {
  overview: {
    title: 'نظرة عامة على المنصة',
    subtitle: 'ملخص التطبيقات والتصنيفات وحالة الإصدارات المنشورة'
  },
  analytics: {
    title: 'الإحصائيات والتحليلات',
    subtitle: 'زيارات الموقع وطلبات التنزيل الموثّقة وأحداث تشغيل التطبيقات'
  },
  apps: {
    title: 'إدارة التطبيقات',
    subtitle: 'إضافة وتعديل ونشر وأرشفة التطبيقات ورفع الشعار'
  },
  categories: {
    title: 'إدارة التصنيفات',
    subtitle: 'تنظيم تصنيفات المتجر وأيقوناتها وترتيب ظهورها'
  },
  versions: {
    title: 'الإصدارات',
    subtitle: 'مراجعة سجل الإصدارات والنشر الذري وإدارة المسودات'
  },
  apk: {
    title: 'رفع حزمة APK',
    subtitle: 'رفع ملف APK عبر البروتوكول المستأنف وتعبئة رابط التنزيل تلقائياً'
  },
  updates: {
    title: 'مركز التحديثات',
    subtitle: 'نشر الإصدارات المعلقة ومتابعة آخر تحديث لكل تطبيق'
  },
  platform: {
    title: 'إعدادات تصميم المنصة',
    subtitle: 'ضبط الألوان، الثيم الافتراضي، الخطوط، الأقسام، مكونات الواجهة، وطريقة العرض'
  },
  projects: { title: 'إدارة المشاريع البرمجية', subtitle: 'إضافة وتعديل ونشر المشاريع والمواقع وروابط GitHub والتراخيص' },
  profile: {
    title: 'ملف المطور',
    subtitle: 'إدارة الصورة الشخصية والنبذة وقنوات التواصل وروابط المنصات'
  }
};

const PROPOSED_PROFILE_SQL = `CREATE TABLE IF NOT EXISTS public.developer_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  display_name text NOT NULL DEFAULT 'Nasser Mokhter',
  headline text,
  bio text,
  avatar_url text,
  skills text[] NOT NULL DEFAULT '{}',
  email text,
  phone text,
  whatsapp text,
  social_links jsonb NOT NULL DEFAULT '{}'::jsonb,
  default_view_mode text NOT NULL DEFAULT 'grid' CHECK (default_view_mode IN ('grid', 'list', 'cards')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.developer_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view developer settings" ON public.developer_settings;
CREATE POLICY "Public can view developer settings"
  ON public.developer_settings FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins manage developer settings" ON public.developer_settings;
CREATE POLICY "Admins manage developer settings"
  ON public.developer_settings FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

GRANT SELECT ON TABLE public.developer_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.developer_settings TO authenticated;`;

const PROPOSED_ANALYTICS_SQL = `-- Nasser Apps — Complete Idempotent Analytics & Telemetry Migration
-- Run once in Supabase SQL Editor

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.analytics_visitors (
  visitor_id uuid PRIMARY KEY,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  first_referrer_domain text,
  device_type text NOT NULL DEFAULT 'unknown',
  browser_family text NOT NULL DEFAULT 'Unknown'
);

CREATE TABLE IF NOT EXISTS public.analytics_sessions (
  session_id uuid PRIMARY KEY,
  visitor_id uuid NOT NULL REFERENCES public.analytics_visitors(visitor_id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now(),
  last_activity_at timestamptz NOT NULL DEFAULT now(),
  entry_path text NOT NULL DEFAULT '/',
  referrer_domain text,
  device_type text NOT NULL DEFAULT 'unknown',
  browser_family text NOT NULL DEFAULT 'Unknown',
  ip_hmac text
);

CREATE TABLE IF NOT EXISTS public.analytics_page_events (
  event_id uuid PRIMARY KEY,
  visitor_id uuid NOT NULL REFERENCES public.analytics_visitors(visitor_id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.analytics_sessions(session_id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('page_view', 'app_details_view')),
  page_path text NOT NULL,
  app_id uuid REFERENCES public.apps(id) ON DELETE RESTRICT,
  referrer_domain text,
  device_type text NOT NULL DEFAULT 'unknown',
  browser_family text NOT NULL DEFAULT 'Unknown',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.download_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid UNIQUE,
  app_id uuid NOT NULL REFERENCES public.apps(id) ON DELETE RESTRICT,
  version_id uuid REFERENCES public.app_versions(id) ON DELETE SET NULL,
  visitor_id uuid,
  session_id uuid,
  source text NOT NULL CHECK (source IN ('card', 'modal_bottom', 'modal_box', 'version_history', 'direct', 'api')),
  status text NOT NULL CHECK (status IN ('redirected', 'deduplicated', 'rate_limited', 'rejected_unpublished', 'rejected_invalid')),
  ip_hmac text,
  ua_hash text,
  device_type text NOT NULL DEFAULT 'unknown',
  browser_family text NOT NULL DEFAULT 'Unknown',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.app_install_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL UNIQUE,
  app_id uuid NOT NULL REFERENCES public.apps(id) ON DELETE RESTRICT,
  version_id uuid REFERENCES public.app_versions(id) ON DELETE SET NULL,
  install_id uuid NOT NULL,
  event_type text NOT NULL CHECK (event_type IN ('first_launch', 'app_open', 'update_detected', 'update_download_started', 'update_installed')),
  app_version_code integer,
  app_version_name text,
  os_version text,
  device_model text,
  verification_tier text NOT NULL DEFAULT 'client_signed',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.analytics_rate_limits (
  bucket_key text PRIMARY KEY,
  hit_count integer NOT NULL DEFAULT 1,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  reset_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_analytics_sessions_visitor ON public.analytics_sessions (visitor_id);
CREATE INDEX IF NOT EXISTS idx_analytics_page_events_created ON public.analytics_page_events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_page_events_app_created ON public.analytics_page_events (app_id, created_at DESC) WHERE app_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_download_requests_created ON public.download_requests (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_download_requests_app_status ON public.download_requests (app_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_app_install_events_app_created ON public.app_install_events (app_id, event_type, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_app_install_first_launch_unique ON public.app_install_events (app_id, install_id) WHERE event_type = 'first_launch';
CREATE INDEX IF NOT EXISTS idx_analytics_rate_limits_reset ON public.analytics_rate_limits (reset_at);

ALTER TABLE public.analytics_visitors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_page_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.download_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_install_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.analytics_visitors FROM anon, authenticated;
REVOKE ALL ON TABLE public.analytics_sessions FROM anon, authenticated;
REVOKE ALL ON TABLE public.analytics_page_events FROM anon, authenticated;
REVOKE ALL ON TABLE public.download_requests FROM anon, authenticated;
REVOKE ALL ON TABLE public.app_install_events FROM anon, authenticated;
REVOKE ALL ON TABLE public.analytics_rate_limits FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.consume_analytics_rate_limit(
  p_bucket_key text,
  p_window_seconds integer,
  p_max_hits integer
)
RETURNS TABLE(allowed boolean, remaining integer, reset_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now timestamptz := now();
  v_window interval := make_interval(secs => GREATEST(COALESCE(p_window_seconds, 60), 1));
  v_max integer := GREATEST(COALESCE(p_max_hits, 1), 1);
  v_row public.analytics_rate_limits%ROWTYPE;
BEGIN
  DELETE FROM public.analytics_rate_limits WHERE reset_at < v_now - interval '1 day';

  INSERT INTO public.analytics_rate_limits (bucket_key, hit_count, window_started_at, reset_at)
  VALUES (p_bucket_key, 1, v_now, v_now + v_window)
  ON CONFLICT (bucket_key) DO UPDATE
  SET
    hit_count = CASE
      WHEN public.analytics_rate_limits.reset_at <= v_now THEN 1
      ELSE public.analytics_rate_limits.hit_count + 1
    END,
    window_started_at = CASE
      WHEN public.analytics_rate_limits.reset_at <= v_now THEN v_now
      ELSE public.analytics_rate_limits.window_started_at
    END,
    reset_at = CASE
      WHEN public.analytics_rate_limits.reset_at <= v_now THEN v_now + v_window
      ELSE public.analytics_rate_limits.reset_at
    END
  RETURNING * INTO v_row;

  RETURN QUERY SELECT
    (v_row.hit_count <= v_max) AS allowed,
    GREATEST(0, v_max - v_row.hit_count) AS remaining,
    v_row.reset_at AS reset_at;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_analytics_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_analytics_rate_limit(text, integer, integer) TO service_role;

CREATE OR REPLACE FUNCTION public.get_admin_analytics_summary(
  p_start timestamptz,
  p_end timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_start timestamptz := COALESCE(p_start, now() - interval '30 days');
  v_end timestamptz := COALESCE(p_end, now());
  v_start_day date := (timezone('Asia/Aden', v_start))::date;
  v_end_day date := (timezone('Asia/Aden', v_end))::date;
  v_result jsonb;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE user_id = auth.uid() AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;

  IF (v_end_day - v_start_day) > 366 THEN
    v_start_day := v_end_day - 366;
  END IF;

  SELECT jsonb_build_object(
    'totals', jsonb_build_object(
      'total_page_views', COALESCE((SELECT count(*) FROM public.analytics_page_events WHERE event_type = 'page_view' AND created_at >= v_start AND created_at <= v_end), 0),
      'unique_visitors', COALESCE((SELECT count(DISTINCT visitor_id) FROM public.analytics_page_events WHERE created_at >= v_start AND created_at <= v_end), 0),
      'total_app_details_views', COALESCE((SELECT count(*) FROM public.analytics_page_events WHERE event_type = 'app_details_view' AND created_at >= v_start AND created_at <= v_end), 0),
      'redirected_downloads', COALESCE((SELECT count(*) FROM public.download_requests WHERE status = 'redirected' AND created_at >= v_start AND created_at <= v_end), 0),
      'deduplicated_downloads', COALESCE((SELECT count(*) FROM public.download_requests WHERE status = 'deduplicated' AND created_at >= v_start AND created_at <= v_end), 0),
      'rate_limited_downloads', COALESCE((SELECT count(*) FROM public.download_requests WHERE status = 'rate_limited' AND created_at >= v_start AND created_at <= v_end), 0),
      'first_launch_count', COALESCE((SELECT count(*) FROM public.app_install_events WHERE event_type = 'first_launch' AND created_at >= v_start AND created_at <= v_end), 0),
      'app_open_count', COALESCE((SELECT count(*) FROM public.app_install_events WHERE event_type = 'app_open' AND created_at >= v_start AND created_at <= v_end), 0)
    ),
    'daily', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'day', to_char(d.day, 'YYYY-MM-DD'),
        'page_views', COALESCE(pe.page_views, 0),
        'unique_visitors', COALESCE(pe.unique_visitors, 0),
        'details_views', COALESCE(pe.details_views, 0),
        'redirected_downloads', COALESCE(dl.redirected_downloads, 0),
        'deduplicated_downloads', COALESCE(dl.deduplicated_downloads, 0)
      ) ORDER BY d.day)
      FROM generate_series(v_start_day, v_end_day, interval '1 day') AS d(day)
      LEFT JOIN (
        SELECT
          (timezone('Asia/Aden', created_at))::date AS day,
          count(*) FILTER (WHERE event_type = 'page_view') AS page_views,
          count(DISTINCT visitor_id) AS unique_visitors,
          count(*) FILTER (WHERE event_type = 'app_details_view') AS details_views
        FROM public.analytics_page_events
        WHERE created_at >= v_start AND created_at <= v_end
        GROUP BY 1
      ) pe ON pe.day = d.day
      LEFT JOIN (
        SELECT
          (timezone('Asia/Aden', created_at))::date AS day,
          count(*) FILTER (WHERE status = 'redirected') AS redirected_downloads,
          count(*) FILTER (WHERE status = 'deduplicated') AS deduplicated_downloads
        FROM public.download_requests
        WHERE created_at >= v_start AND created_at <= v_end
        GROUP BY 1
      ) dl ON dl.day = d.day
    ), '[]'::jsonb),
    'devices', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('device_type', device_type, 'count', cnt) ORDER BY cnt DESC)
      FROM (
        SELECT COALESCE(NULLIF(device_type, ''), 'unknown') AS device_type, count(*) AS cnt
        FROM public.analytics_page_events
        WHERE created_at >= v_start AND created_at <= v_end
        GROUP BY 1
      ) s
    ), '[]'::jsonb),
    'browsers', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('browser_family', browser_family, 'count', cnt) ORDER BY cnt DESC)
      FROM (
        SELECT COALESCE(NULLIF(browser_family, ''), 'Unknown') AS browser_family, count(*) AS cnt
        FROM public.analytics_page_events
        WHERE created_at >= v_start AND created_at <= v_end
        GROUP BY 1
        ORDER BY cnt DESC
        LIMIT 10
      ) s
    ), '[]'::jsonb),
    'top_pages', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('page_path', page_path, 'count', cnt) ORDER BY cnt DESC)
      FROM (
        SELECT page_path, count(*) AS cnt
        FROM public.analytics_page_events
        WHERE created_at >= v_start AND created_at <= v_end
        GROUP BY 1
        ORDER BY cnt DESC
        LIMIT 10
      ) s
    ), '[]'::jsonb),
    'download_sources', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('source', source, 'count', cnt) ORDER BY cnt DESC)
      FROM (
        SELECT source, count(*) AS cnt
        FROM public.download_requests
        WHERE status = 'redirected' AND created_at >= v_start AND created_at <= v_end
        GROUP BY 1
      ) s
    ), '[]'::jsonb),
    'top_referrers', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('referrer_domain', referrer_domain, 'count', cnt) ORDER BY cnt DESC)
      FROM (
        SELECT referrer_domain, count(*) AS cnt
        FROM public.analytics_page_events
        WHERE referrer_domain IS NOT NULL AND referrer_domain <> '' AND created_at >= v_start AND created_at <= v_end
        GROUP BY 1
        ORDER BY cnt DESC
        LIMIT 10
      ) s
    ), '[]'::jsonb),
    'apps', COALESCE((
      SELECT jsonb_agg(row_to_json(t) ORDER BY t.redirected_downloads DESC, t.details_views DESC, t.app_name ASC)
      FROM (
        SELECT
          a.id AS app_id,
          a.name AS app_name,
          a.slug,
          a.status,
          COALESCE(pe.details_views, 0) AS details_views,
          COALESCE(dl.redirected_downloads, 0) AS redirected_downloads,
          COALESCE(dl.deduplicated_downloads, 0) AS deduplicated_downloads,
          COALESCE(ie.first_launches, 0) AS first_launches,
          COALESCE(ie.active_opens, 0) AS active_opens
        FROM public.apps a
        LEFT JOIN (
          SELECT app_id, count(*) AS details_views
          FROM public.analytics_page_events
          WHERE event_type = 'app_details_view' AND app_id IS NOT NULL AND created_at >= v_start AND created_at <= v_end
          GROUP BY app_id
        ) pe ON pe.app_id = a.id
        LEFT JOIN (
          SELECT
            app_id,
            count(*) FILTER (WHERE status = 'redirected') AS redirected_downloads,
            count(*) FILTER (WHERE status = 'deduplicated') AS deduplicated_downloads
          FROM public.download_requests
          WHERE created_at >= v_start AND created_at <= v_end
          GROUP BY app_id
        ) dl ON dl.app_id = a.id
        LEFT JOIN (
          SELECT
            app_id,
            count(*) FILTER (WHERE event_type = 'first_launch') AS first_launches,
            count(*) FILTER (WHERE event_type = 'app_open') AS active_opens
          FROM public.app_install_events
          WHERE created_at >= v_start AND created_at <= v_end
          GROUP BY app_id
        ) ie ON ie.app_id = a.id
      ) t
    ), '[]'::jsonb),
    'most_visited', COALESCE((
      SELECT jsonb_agg(row_to_json(mv))
      FROM (
        SELECT
          a.id AS app_id,
          a.name AS app_name,
          a.slug,
          count(*) AS details_views
        FROM public.analytics_page_events pe
        JOIN public.apps a ON a.id = pe.app_id
        WHERE pe.event_type = 'app_details_view' AND pe.created_at >= v_start AND pe.created_at <= v_end
        GROUP BY a.id, a.name, a.slug
        ORDER BY details_views DESC
        LIMIT 8
      ) mv
    ), '[]'::jsonb),
    'recent_events', COALESCE((
      SELECT jsonb_agg(row_to_json(ev))
      FROM (
        SELECT * FROM (
          SELECT
            pe.event_type AS event_kind,
            pe.page_path AS label,
            a.name AS app_name,
            pe.device_type,
            pe.browser_family,
            pe.referrer_domain AS extra,
            pe.created_at
          FROM public.analytics_page_events pe
          LEFT JOIN public.apps a ON a.id = pe.app_id
          WHERE pe.created_at >= v_start AND pe.created_at <= v_end
          UNION ALL
          SELECT
            'download' AS event_kind,
            dr.source AS label,
            a.name AS app_name,
            dr.device_type,
            dr.browser_family,
            dr.status AS extra,
            dr.created_at
          FROM public.download_requests dr
          LEFT JOIN public.apps a ON a.id = dr.app_id
          WHERE dr.created_at >= v_start AND dr.created_at <= v_end
          UNION ALL
          SELECT
            ie.event_type AS event_kind,
            ie.verification_tier AS label,
            a.name AS app_name,
            COALESCE(ie.device_model, 'APK') AS device_type,
            COALESCE(ie.app_version_name, '') AS browser_family,
            ie.os_version AS extra,
            ie.created_at
          FROM public.app_install_events ie
          LEFT JOIN public.apps a ON a.id = ie.app_id
          WHERE ie.created_at >= v_start AND ie.created_at <= v_end
        ) combined
        ORDER BY created_at DESC
        LIMIT 20
      ) ev
    ), '[]'::jsonb)
  ) INTO v_result;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_analytics_summary(timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_analytics_summary(timestamptz, timestamptz) TO authenticated;`;

let authCheckSeq = 0;
let dataLoadSeq = 0;
let isForcingSignOut = false;
let tusModulePromise = null;

const state = {
  session: null,
  profile: null,
  webProjects: [],
  categories: [],
  apps: [],
  versions: [],
  developerSettings: null,
  profileTableMissing: false,
  platformTableMissing: false,
  developerSocialLinks: [],
  editingSocialId: null,
  platformSettings: createDefaultPlatformSettings(),
  draftPlatformSettings: createDefaultPlatformSettings(),
  platformLogoFile: null,
  platformLogoPreviewUrl: '',
  heroPhoneImageFile: null,
  designTab: 'colors',
  designPaletteMode: 'dark',
  previewViewport: 'desktop',
  previewTheme: 'dark',
  activeTab: 'overview',
  listViewMode: 'list',
  selectedVersionAppId: '',
  confirmResolver: null,
  isUploading: false,
  isIconUploading: false,
  isAvatarUploading: false,
  cropTarget: 'app',      // 'app' | 'avatar'
  pendingApkUpload: null, // { fileKey, file, objectPath, publicUrl, uploaded }
  pendingAppIcon: null,   // { blob, fileName, mimeType, previewUrl, objectPath, publicUrl, uploaded }
  pendingAppScreenshots: [], // { file, previewUrl }
  currentAppScreenshots: [], // Existing screenshot URLs and staged replacements
  pendingIconSource: null, // { file, img, mimeType, srcW, srcH, zoom, offsetX, offsetY }
  pendingAvatar: null,
  pendingAvatarSource: null,
  analytics: {
    range: '30d',
    customStart: '',
    customEnd: '',
    loading: false,
    loaded: false,
    schemaMissing: false,
    data: null
  }
};

const els = {
  authGate: document.getElementById('authGate'),
  accessDeniedView: document.getElementById('accessDeniedView'),
  adminShell: document.getElementById('adminShell'),
  adminSidebar: document.getElementById('adminSidebar'),
  sidebarBackdrop: document.getElementById('sidebarBackdrop'),
  mobileMenuBtn: document.getElementById('mobileMenuBtn'),
  sidebarCloseBtn: document.getElementById('sidebarCloseBtn'),
  activeSectionTitle: document.getElementById('activeSectionTitle'),
  activeSectionSubtitle: document.getElementById('activeSectionSubtitle'),
  refreshDataBtn: document.getElementById('refreshDataBtn'),
  quickAddAppBtn: document.getElementById('quickAddAppBtn'),

  adminBadge: document.getElementById('adminBadge'),
  adminEmailDisplay: document.getElementById('adminEmailDisplay'),
  adminWelcomeHeading: document.getElementById('adminWelcomeHeading'),
  signOutBtn: document.getElementById('signOutBtn'),
  deniedSignOutBtn: document.getElementById('deniedSignOutBtn'),
  deniedMessage: document.getElementById('deniedMessage'),
  deniedUserEmail: document.getElementById('deniedUserEmail'),

  loginForm: document.getElementById('loginForm'),
  loginEmail: document.getElementById('loginEmail'),
  loginPassword: document.getElementById('loginPassword'),
  loginSubmitBtn: document.getElementById('loginSubmitBtn'),
  loginMessage: document.getElementById('loginMessage'),

  globalAlert: document.getElementById('globalAlert'),

  navAppsCount: document.getElementById('navAppsCount'),
  navCategoriesCount: document.getElementById('navCategoriesCount'),
  navVersionsCount: document.getElementById('navVersionsCount'),
  navUpdatesCount: document.getElementById('navUpdatesCount'),
  tabVersions: document.getElementById('tab-versions'),
  tabProfile: document.getElementById('tab-profile'),
  toastContainer: document.getElementById('toastContainer'),

  statTotalApps: document.getElementById('statTotalApps'),
  statPublishedApps: document.getElementById('statPublishedApps'),
  statDraftArchivedApps: document.getElementById('statDraftArchivedApps'),
  statCategories: document.getElementById('statCategories'),
  statPublishedVersions: document.getElementById('statPublishedVersions'),
  statDraftVersions: document.getElementById('statDraftVersions'),
  statOverviewDownloads: document.getElementById('statOverviewDownloads'),
  statOverviewPageViews: document.getElementById('statOverviewPageViews'),
  statOverviewVisitors: document.getElementById('statOverviewVisitors'),
  overviewRecentApps: document.getElementById('overviewRecentApps'),
  overviewRecentVersions: document.getElementById('overviewRecentVersions'),

  appForm: document.getElementById('appForm'),
  appEditId: document.getElementById('appEditId'),
  appFormTitle: document.getElementById('appFormTitle'),
  appCancelEditBtn: document.getElementById('appCancelEditBtn'),
  appName: document.getElementById('appName'),
  appNameEn: document.getElementById('appNameEn'),
  appSlug: document.getElementById('appSlug'),
  appCategoryId: document.getElementById('appCategoryId'),
  appPlatform: document.getElementById('appPlatform'),
  appStatus: document.getElementById('appStatus'),
  appSortOrder: document.getElementById('appSortOrder'),
  appIconUrl: document.getElementById('appIconUrl'),
  appIconPreview: document.getElementById('appIconPreview'),
  appIconFileInput: document.getElementById('appIconFileInput'),
  appIconCameraInput: document.getElementById('appIconCameraInput'),
  appIconGalleryBtn: document.getElementById('appIconGalleryBtn'),
  appIconCameraBtn: document.getElementById('appIconCameraBtn'),
  appIconCropBtn: document.getElementById('appIconCropBtn'),
  appIconUploadBtn: document.getElementById('appIconUploadBtn'),
  appIconRemoveBtn: document.getElementById('appIconRemoveBtn'),
  appIconFileInfo: document.getElementById('appIconFileInfo'),
  appIconUploadStatus: document.getElementById('appIconUploadStatus'),
  appShortDesc: document.getElementById('appShortDesc'),
  appDesc: document.getElementById('appDesc'),
  appScreenshots: document.getElementById('appScreenshots'),
  appScreenshotFiles: document.getElementById('appScreenshotFiles'),
  appScreenshotCameraInput: document.getElementById('appScreenshotCameraInput'),
  appScreenshotGalleryBtn: document.getElementById('appScreenshotGalleryBtn'),
  appScreenshotCameraBtn: document.getElementById('appScreenshotCameraBtn'),
  appScreenshotPreview: document.getElementById('appScreenshotPreview'),
  appExistingScreenshotPreview: document.getElementById('appExistingScreenshotPreview'),
  appExistingScreenshotStatus: document.getElementById('appExistingScreenshotStatus'),
  appScreenshotStatus: document.getElementById('appScreenshotStatus'),
  appFeatured: document.getElementById('appFeatured'),
  appSaveBtn: document.getElementById('appSaveBtn'),
  appsSearchInput: document.getElementById('appsSearchInput'),
  appsStatusFilter: document.getElementById('appsStatusFilter'),
  appsCategoryFilter: document.getElementById('appsCategoryFilter'),
  appsListContainer: document.getElementById('appsListContainer'),
  appsCountBadge: document.getElementById('appsCountBadge'),

  categoryForm: document.getElementById('categoryForm'),
  categoryEditId: document.getElementById('categoryEditId'),
  categoryFormTitle: document.getElementById('categoryFormTitle'),
  catCancelEditBtn: document.getElementById('catCancelEditBtn'),
  catName: document.getElementById('catName'),
  catNameEn: document.getElementById('catNameEn'),
  catSlug: document.getElementById('catSlug'),
  catIcon: document.getElementById('catIcon'),
  catSortOrder: document.getElementById('catSortOrder'),
  catDesc: document.getElementById('catDesc'),
  catSaveBtn: document.getElementById('catSaveBtn'),
  categoriesListContainer: document.getElementById('categoriesListContainer'),
  categoriesCountBadge: document.getElementById('categoriesCountBadge'),

  selectedAppBannerIcon: document.getElementById('selectedAppBannerIcon'),
  selectedAppBannerName: document.getElementById('selectedAppBannerName'),
  selectedAppBannerMeta: document.getElementById('selectedAppBannerMeta'),
  apkNoAppNotice: document.getElementById('apkNoAppNotice'),
  apkUploadBox: document.getElementById('apkUploadBox'),
  apkTargetAppText: document.getElementById('apkTargetAppText'),

  versionForm: document.getElementById('versionForm'),
  versionEditId: document.getElementById('versionEditId'),
  versionFormTitle: document.getElementById('versionFormTitle'),
  verCancelEditBtn: document.getElementById('verCancelEditBtn'),
  verAppId: document.getElementById('verAppId'),
  verNumber: document.getElementById('verNumber'),
  verBuildNumber: document.getElementById('verBuildNumber'),
  verBuildNumberHint: document.getElementById('verBuildNumberHint'),
  verMinAndroid: document.getElementById('verMinAndroid'),
  verFileSize: document.getElementById('verFileSize'),
  verFileSizeFormatted: document.getElementById('verFileSizeFormatted'),
  verDownloadUrl: document.getElementById('verDownloadUrl'),
  verDownloadPreview: document.getElementById('verDownloadPreview'),
  verReleaseNotes: document.getElementById('verReleaseNotes'),
  verSaveBtn: document.getElementById('verSaveBtn'),
  versionAppSelect: document.getElementById('versionAppSelect'),
  versionsListContainer: document.getElementById('versionsListContainer'),
  versionsCountBadge: document.getElementById('versionsCountBadge'),

  apkFileInput: document.getElementById('apkFileInput'),
  apkUploadBtn: document.getElementById('apkUploadBtn'),
  apkRetryBtn: document.getElementById('apkRetryBtn'),
  apkFileInfo: document.getElementById('apkFileInfo'),
  apkProgressWrap: document.getElementById('apkProgressWrap'),
  apkProgressStatusLabel: document.getElementById('apkProgressStatusLabel'),
  apkProgressPercent: document.getElementById('apkProgressPercent'),
  apkProgressBar: document.getElementById('apkProgressBar'),
  apkProgressText: document.getElementById('apkProgressText'),
  apkUploadStatus: document.getElementById('apkUploadStatus'),
  apkUploadVerificationNote: document.getElementById('apkUploadVerificationNote'),

  confirmDialog: document.getElementById('confirmDialog'),
  confirmTitle: document.getElementById('confirmTitle'),
  confirmMessage: document.getElementById('confirmMessage'),
  confirmOkBtn: document.getElementById('confirmOkBtn'),
  confirmCancelBtn: document.getElementById('confirmCancelBtn'),

  iconCropDialog: document.getElementById('iconCropDialog'),
  iconCropCanvas: document.getElementById('iconCropCanvas'),
  iconCropZoom: document.getElementById('iconCropZoom'),
  iconCropResetBtn: document.getElementById('iconCropResetBtn'),
  iconCropMeta: document.getElementById('iconCropMeta'),
  iconCropApplyBtn: document.getElementById('iconCropApplyBtn'),
  iconCropCancelBtn: document.getElementById('iconCropCancelBtn'),

  adminAppDetailsDialog: document.getElementById('adminAppDetailsDialog'),
  appDetailsTitle: document.getElementById('appDetailsTitle'),
  appDetailsBody: document.getElementById('appDetailsBody'),
  appDetailsCloseBtn: document.getElementById('appDetailsCloseBtn'),

  appActionsDialog: document.getElementById('appActionsDialog'),
  appActionsAppHeader: document.getElementById('appActionsAppHeader'),
  appActionsBody: document.getElementById('appActionsBody'),
  appActionsCloseBtn: document.getElementById('appActionsCloseBtn'),

  appMediaSection: document.getElementById('appMediaSection'),
  appDescSection: document.getElementById('appDescSection'),
  verNotesSection: document.getElementById('verNotesSection'),
  devBioSection: document.getElementById('devBioSection'),
  devContactsSection: document.getElementById('devContactsSection'),

  profileSchemaNotice: document.getElementById('profileSchemaNotice'),
  copyProfileSqlBtn: document.getElementById('copyProfileSqlBtn'),
  platformDesignSchemaNotice: document.getElementById('platformDesignSchemaNotice'),
  copyPlatformSqlBtn: document.getElementById('copyPlatformSqlBtn'),
  developerProfileForm: document.getElementById('developerProfileForm'),
  devDisplayName: document.getElementById('devDisplayName'),
  devHeadline: document.getElementById('devHeadline'),
  devAvatarPreview: document.getElementById('devAvatarPreview'),
  devAvatarFileInput: document.getElementById('devAvatarFileInput'),
  devAvatarCameraInput: document.getElementById('devAvatarCameraInput'),
  devAvatarGalleryBtn: document.getElementById('devAvatarGalleryBtn'),
  devAvatarCameraBtn: document.getElementById('devAvatarCameraBtn'),
  devAvatarCropBtn: document.getElementById('devAvatarCropBtn'),
  devAvatarUploadBtn: document.getElementById('devAvatarUploadBtn'),
  devAvatarRemoveBtn: document.getElementById('devAvatarRemoveBtn'),
  devAvatarFileInfo: document.getElementById('devAvatarFileInfo'),
  devAvatarUploadStatus: document.getElementById('devAvatarUploadStatus'),
  devAvatarUrl: document.getElementById('devAvatarUrl'),
  devBio: document.getElementById('devBio'),
  devSkills: document.getElementById('devSkills'),
  devEmail: document.getElementById('devEmail'),
  devPhone: document.getElementById('devPhone'),
  devWhatsapp: document.getElementById('devWhatsapp'),
  devDefaultViewMode: document.getElementById('devDefaultViewMode'),
  socialNewPlatformIcon: document.getElementById('socialNewPlatformIcon'),
  socialNewPlatform: document.getElementById('socialNewPlatform'),
  socialNewUrl: document.getElementById('socialNewUrl'),
  socialNewLabel: document.getElementById('socialNewLabel'),
  socialAddOrUpdateBtn: document.getElementById('socialAddOrUpdateBtn'),
  socialCancelEditBtn: document.getElementById('socialCancelEditBtn'),
  socialFormAlert: document.getElementById('socialFormAlert'),
  socialLinksCountBadge: document.getElementById('socialLinksCountBadge'),
  socialLinksList: document.getElementById('socialLinksList'),
  devProfileSaveBtn: document.getElementById('devProfileSaveBtn'),
  platformViewForm: document.getElementById('platformViewForm'),
  platformDefaultViewSelect: document.getElementById('platformDefaultViewSelect'),
  platformViewSaveBtn: document.getElementById('platformViewSaveBtn'),
  platformDesignCard: document.getElementById('platformDesignCard'),
  designControlTabs: document.getElementById('designControlTabs'),
  designCustomizeColors: document.getElementById('designCustomizeColors'),
  designPaletteModeSwitch: document.getElementById('designPaletteModeSwitch'),
  designPresetGrid: document.getElementById('designPresetGrid'),
  designColorInputsGrid: document.getElementById('designColorInputsGrid'),
  designDefaultTheme: document.getElementById('designDefaultTheme'),
  designAllowPublicThemeSwitch: document.getElementById('designAllowPublicThemeSwitch'),
  designMainFont: document.getElementById('designMainFont'),
  designHeadingFont: document.getElementById('designHeadingFont'),
  designBodyFont: document.getElementById('designBodyFont'),
  designBaseFontSize: document.getElementById('designBaseFontSize'),
  designBaseFontSizeVal: document.getElementById('designBaseFontSizeVal'),
  designHeadingWeight: document.getElementById('designHeadingWeight'),
  designBodyWeight: document.getElementById('designBodyWeight'),
  designSectionsList: document.getElementById('designSectionsList'),
  designBorderRadius: document.getElementById('designBorderRadius'),
  designBorderRadiusVal: document.getElementById('designBorderRadiusVal'),
  designRadiusPresets: document.getElementById('designRadiusPresets'),
  designCardStyle: document.getElementById('designCardStyle'),
  designButtonStyle: document.getElementById('designButtonStyle'),
  designCardShadow: document.getElementById('designCardShadow'),
  designSpacingScale: document.getElementById('designSpacingScale'),
  designHeaderStyle: document.getElementById('designHeaderStyle'),
  designNavigationStyle: document.getElementById('designNavigationStyle'),
  designImagePresentation: document.getElementById('designImagePresentation'),
  previewModeButtons: document.getElementById('previewModeButtons'),
  previewThemeToggleButtons: document.getElementById('previewThemeToggleButtons'),
  websiteAppearancePreviewHost: document.getElementById('websiteAppearancePreviewHost'),
  platformDesignAlert: document.getElementById('platformDesignAlert'),
  platformLogoInput: document.getElementById('platformLogoInput'),
  platformLogoPreview: document.getElementById('platformLogoPreview'),
  platformLogoStatus: document.getElementById('platformLogoStatus'),
  removePlatformLogoBtn: document.getElementById('removePlatformLogoBtn'),
  heroPhoneImageInput: document.getElementById('heroPhoneImageInput'),
  heroPhoneSelectBtn: document.getElementById('heroPhoneSelectBtn'),
  heroPhoneImagePreview: document.getElementById('heroPhoneImagePreview'),
  heroPhoneImageStatus: document.getElementById('heroPhoneImageStatus'),
  removeHeroPhoneImageBtn: document.getElementById('removeHeroPhoneImageBtn'),
  heroPhoneImageAltInput: document.getElementById('heroPhoneImageAltInput'),
  heroPhoneModeSwitch: document.getElementById('heroPhoneModeSwitch'),
  heroPhonePanelData: document.getElementById('heroPhonePanelData'),
  heroPhonePanelLogo: document.getElementById('heroPhonePanelLogo'),
  heroPhonePanelImage: document.getElementById('heroPhonePanelImage'),
  heroPhoneTitleArInput: document.getElementById('heroPhoneTitleArInput'),
  heroPhoneTitleEnInput: document.getElementById('heroPhoneTitleEnInput'),
  heroPhoneBadgeArInput: document.getElementById('heroPhoneBadgeArInput'),
  heroPhoneBadgeEnInput: document.getElementById('heroPhoneBadgeEnInput'),
  heroPhoneTaglineEnInput: document.getElementById('heroPhoneTaglineEnInput'),
  heroPhoneVerifiedEnInput: document.getElementById('heroPhoneVerifiedEnInput'),
  heroPhoneLogoUrlInput: document.getElementById('heroPhoneLogoUrlInput'),
  heroPhoneImageUrlInput: document.getElementById('heroPhoneImageUrlInput'),
  heroPhoneImageFitSelect: document.getElementById('heroPhoneImageFitSelect'),
  heroTitlePrefixArInput: document.getElementById('heroTitlePrefixArInput'),
  heroTitleAccentArInput: document.getElementById('heroTitleAccentArInput'),
  heroTitleSuffixArInput: document.getElementById('heroTitleSuffixArInput'),
  heroDescriptionArInput: document.getElementById('heroDescriptionArInput'),
  heroTitlePrefixEnInput: document.getElementById('heroTitlePrefixEnInput'),
  heroTitleAccentEnInput: document.getElementById('heroTitleAccentEnInput'),
  heroTitleSuffixEnInput: document.getElementById('heroTitleSuffixEnInput'),
  heroDescriptionEnInput: document.getElementById('heroDescriptionEnInput'),
  heroPhoneTaglineArInput: document.getElementById('heroPhoneTaglineArInput'),
  heroPhoneVerifiedArInput: document.getElementById('heroPhoneVerifiedArInput'),
  previewPlatformDesignBtn: document.getElementById('previewPlatformDesignBtn'),
  savePlatformDesignBtn: document.getElementById('savePlatformDesignBtn'),
  resetPlatformDesignBtn: document.getElementById('resetPlatformDesignBtn'),
  featuredOrderCount: document.getElementById('featuredOrderCount'),
  featuredOrderList: document.getElementById('featuredOrderList'),
  updatesPendingList: document.getElementById('updatesPendingList'),
  updatesPendingCount: document.getElementById('updatesPendingCount'),
  updatesLatestList: document.getElementById('updatesLatestList'),
  updatesLatestCount: document.getElementById('updatesLatestCount'),

  analyticsSchemaNotice: document.getElementById('analyticsSchemaNotice'),
  copyAnalyticsSqlBtn: document.getElementById('copyAnalyticsSqlBtn'),
  analyticsStatusAlert: document.getElementById('analyticsStatusAlert'),
  analyticsRangeControls: document.getElementById('analyticsRangeControls'),
  analyticsCustomDatesWrap: document.getElementById('analyticsCustomDatesWrap'),
  analyticsStartDate: document.getElementById('analyticsStartDate'),
  analyticsEndDate: document.getElementById('analyticsEndDate'),
  analyticsApplyCustomBtn: document.getElementById('analyticsApplyCustomBtn'),
  analyticsRefreshBtn: document.getElementById('analyticsRefreshBtn'),
  analyticsRangeBadge: document.getElementById('analyticsRangeBadge'),
  kpiPageViews: document.getElementById('kpiPageViews'),
  kpiUniqueVisitors: document.getElementById('kpiUniqueVisitors'),
  kpiDetailsViews: document.getElementById('kpiDetailsViews'),
  kpiRedirectedDownloads: document.getElementById('kpiRedirectedDownloads'),
  kpiDeduplicatedDownloads: document.getElementById('kpiDeduplicatedDownloads'),
  kpiRateLimitedHint: document.getElementById('kpiRateLimitedHint'),
  kpiFirstLaunches: document.getElementById('kpiFirstLaunches'),
  analyticsDailyChart: document.getElementById('analyticsDailyChart'),
  analyticsDevicesList: document.getElementById('analyticsDevicesList'),
  analyticsBrowsersList: document.getElementById('analyticsBrowsersList'),
  analyticsTopPagesList: document.getElementById('analyticsTopPagesList'),
  analyticsDownloadSourcesList: document.getElementById('analyticsDownloadSourcesList'),
  analyticsReferrersList: document.getElementById('analyticsReferrersList'),
  analyticsAppCompareChart: document.getElementById('analyticsAppCompareChart'),
  analyticsMostVisitedList: document.getElementById('analyticsMostVisitedList'),
  analyticsDailySummaryList: document.getElementById('analyticsDailySummaryList'),
  analyticsRecentEventsList: document.getElementById('analyticsRecentEventsList'),
  analyticsAppsCountBadge: document.getElementById('analyticsAppsCountBadge'),
  analyticsAppsTableBody: document.getElementById('analyticsAppsTableBody'),
  analyticsAppsMobileList: document.getElementById('analyticsAppsMobileList')
};

document.querySelectorAll('.year-copy').forEach((el) => {
  el.textContent = String(new Date().getFullYear());
});

const ADMIN_THEME_STORAGE_KEY = 'nasser_apps_theme_v1';

function applyAdminTheme(theme, persist = true) {
  const next = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  if (persist) {
    try {
      localStorage.setItem(ADMIN_THEME_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', next === 'dark' ? '#07090D' : '#F8F9FB');
  }
  const iconName = next === 'dark' ? 'sun' : 'moon';
  document.querySelectorAll('[data-admin-theme-icon]').forEach((node) => {
    node.setAttribute('data-lucide-icon', iconName);
    node.innerHTML = lucideIcon(iconName, { size: 16 });
  });
}

function initAdminTheme() {
  let theme = document.documentElement.getAttribute('data-theme');
  if (theme !== 'dark' && theme !== 'light') {
    try {
      theme = localStorage.getItem(ADMIN_THEME_STORAGE_KEY);
    } catch {
      theme = 'dark';
    }
  }
  hydrateLucideIcons(document);
  applyAdminTheme(theme === 'light' ? 'light' : 'dark', false);
  ['gateThemeToggleBtn', 'adminThemeToggleBtn'].forEach((btnId) => {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    btn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      applyAdminTheme(current === 'dark' ? 'light' : 'dark', true);
    });
  });
}

initAdminTheme();

const ADMIN_VIEW_STORAGE_KEY = 'nasser_admin_list_view_v1';

function getInitialAdminListViewMode() {
  try {
    const saved = localStorage.getItem(ADMIN_VIEW_STORAGE_KEY);
    if (saved === 'list' || saved === 'grid' || saved === 'table') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return typeof window !== 'undefined' && window.innerWidth >= 1024 ? 'table' : 'grid';
}

function applyAdminListViewMode(mode, persist = true) {
  const next = mode === 'list' || mode === 'table' ? mode : 'grid';
  state.listViewMode = next;
  if (persist) {
    try {
      localStorage.setItem(ADMIN_VIEW_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }

  [
    els.appsListContainer,
    els.categoriesListContainer,
    els.versionsListContainer,
    els.updatesPendingList,
    els.updatesLatestList
  ].forEach((container) => {
    if (container) {
      container.classList.toggle('is-grid', next === 'grid');
      container.classList.toggle('is-list', next === 'list');
      container.classList.toggle('is-table', next === 'table');
    }
  });

  document.querySelectorAll('[data-admin-view]').forEach((btn) => {
    const isActive = btn.getAttribute('data-admin-view') === next;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
  });
}

function initAdminListViewMode() {
  applyAdminListViewMode(getInitialAdminListViewMode(), false);
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-admin-view]');
    if (!btn) return;
    applyAdminListViewMode(btn.getAttribute('data-admin-view'), true);
  });
}

initAdminListViewMode();

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[c]);
}

function safeURL(value) {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  try {
    const url = new URL(trimmed);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

function slugify(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizePlatform(value) {
  const normalized = String(value ?? '').trim().toLowerCase();
  return ALLOWED_PLATFORMS.includes(normalized) ? normalized : 'android';
}

function sanitizeFileName(name) {
  return String(name ?? 'app.apk')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_');
}

function formatFileSize(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return 'غير محدد';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  if (num < 1024 * 1024 * 1024) return `${(num / (1024 * 1024)).toFixed(2)} MB`;
  return `${(num / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatDateShort(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('ar-EG-u-nu-latn', { year: 'numeric', month: 'short', day: 'numeric' });
}

function parsePositiveInteger(value) {
  const trimmed = String(value ?? '').trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 1) return null;
  return parsed;
}

function buildVersionPayload({
  appId,
  version,
  buildNumberRaw,
  minAndroidVersion,
  fileSizeRaw,
  downloadUrl,
  releaseNotes,
  existingVersion = null
}) {
  const cleanAppId = String(appId ?? '').trim();
  if (!cleanAppId) {
    throw new Error('يجب اختيار التطبيق الأساسي أولاً قبل حفظ الإصدار.');
  }

  const cleanVersion = String(version ?? '').trim();
  if (!cleanVersion) {
    throw new Error('يرجى إدخال رقم الإصدار (Version).');
  }

  const trimmedBuildRaw = String(buildNumberRaw ?? '').trim();
  let buildNumber = parsePositiveInteger(trimmedBuildRaw);

  if (buildNumber === null && !trimmedBuildRaw && existingVersion) {
    buildNumber = parsePositiveInteger(existingVersion.build_number);
  }

  if (buildNumber === null) {
    throw new Error('رقم البناء (Build Number) إلزامي ويجب أن يكون رقماً صحيحاً موجباً (1 أو أكبر).');
  }

  const safeDownloadUrl = safeURL(downloadUrl);
  if (!safeDownloadUrl) {
    throw new Error('رابط التنزيل غير صالح. ارفع ملف APK أو أدخل رابط https:// صحيح.');
  }

  const trimmedFileSize = String(fileSizeRaw ?? '').trim();
  let fileSizeBytes = null;
  if (trimmedFileSize) {
    if (!/^\d+$/.test(trimmedFileSize)) {
      throw new Error('حجم الملف بالبايت يجب أن يكون رقماً صحيحاً.');
    }
    fileSizeBytes = Number.parseInt(trimmedFileSize, 10);
  }

  return {
    app_id: cleanAppId,
    version: cleanVersion,
    build_number: buildNumber,
    min_android_version: String(minAndroidVersion ?? '').trim() || null,
    file_size_bytes: fileSizeBytes,
    download_url: safeDownloadUrl,
    release_notes: String(releaseNotes ?? '').trim() || null
  };
}

const CATEGORY_ICON_MAP = {
  '\u{1F54C}': 'mosque',
  '\u{262A}': 'crescent-star',
  '\u{262A}\u{FE0F}': 'crescent-star',
  '\u{1F4C1}': 'layers',
  '\u{1F4DA}': 'graduation-cap',
  '\u{1F393}': 'graduation-cap',
  '\u{1F4D6}': 'book-open',
  '\u{1F3AE}': 'gamepad-2',
  '\u{1F4BB}': 'code',
  '\u{1F4F1}': 'smartphone',
  '\u{1F4E6}': 'package',
  '\u{1F4BC}': 'briefcase',
  '\u{1F4C8}': 'trending-up',
  '\u{1F3E2}': 'building-2',
  '\u{26BD}': 'trophy',
  '\u{1F3C6}': 'trophy',
  '\u{1F3CB}': 'dumbbell',
  '\u{1F3CB}\u{FE0F}': 'dumbbell'
};
const CATEGORY_ICON_NAMES = new Set([
  'layers','file-text','zap','code','smartphone','package','globe','shield-check','settings','star','download','home','user','calendar','clock','bar-chart-3',
  'trophy','football','dumbbell','briefcase','trending-up','building-2','graduation-cap','book-open','mosque','crescent-star','gamepad-2'
]);
const CATEGORY_ICON_KEYWORDS = [
  { icon: 'mosque', pattern: /إسلام|اسلام|مسلم|دين|قرآن|قران|أذان|اذان|صلاة|صلاه|مسجد|أذكار|اذكار|دعاء|فقه|سيرة|حديث|رمضان|حج|islam|muslim|quran|athan|adhan|azan|prayer|mosque|dua|athkar|azkar|dhikr|deen|ramadan/i },
  { icon: 'trophy', pattern: /رياض|كرة|كوره|قدم|مبار|بطول|لياق|نادي|تمارين|sport|sports|soccer|football|fitness|gym|workout|athlet|match/i },
  { icon: 'briefcase', pattern: /أعمال|اعمال|إدارة|ادارة|ادار|مالي|محاسب|تجار|مبيعات|شرك|مؤسس|مشروع|مشاريع|وظائف|فواتير|business|manage|management|finance|account|erp|crm|commerce|office|enterprise|sales|invoice/i },
  { icon: 'graduation-cap', pattern: /تعليم|تعلّم|تعلم|دراس|مدرس|جامع|طالب|طلاب|دور[ةه]|دورات|كورس|مناهج|اختبار|أكاديم|اكاديم|edu|education|educational|learn|learning|study|school|course|academy|university|quiz|exam/i },
  { icon: 'book-open', pattern: /كتب|كتاب|قراء|مكتبة|مقال|book|books|reading|library/i },
  { icon: 'gamepad-2', pattern: /ألعاب|العاب|لعبة|لعب|game|games|gaming/i }
];
function inferCategoryIconFromMeta(meta) {
  if (!meta) return '';
  const text = `${meta.name || ''} ${meta.name_en || ''} ${meta.slug || ''} ${meta.description || ''}`;
  for (const rule of CATEGORY_ICON_KEYWORDS) {
    if (rule.pattern.test(text)) return rule.icon;
  }
  return '';
}
function resolveCategoryIcon(value, categoryMeta = null) {
  const key = String(value || '').trim();
  if (CATEGORY_ICON_MAP[key]) return CATEGORY_ICON_MAP[key];
  if (CATEGORY_ICON_NAMES.has(key) && key !== 'layers') return key;
  const inferred = inferCategoryIconFromMeta(categoryMeta);
  if (inferred) return inferred;
  return CATEGORY_ICON_NAMES.has(key) ? key : 'layers';
}

function renderIconMarkup(iconUrl, fallbackIcon = 'smartphone', alt = '') {
  const href = safeURL(iconUrl);
  const safeFallback = lucideIcon(resolveCategoryIcon(fallbackIcon), { size: 22 });
  if (!href) {
    return `<span class="icon-fallback">${safeFallback}</span>`;
  }
  return `
    <img
      src="${escapeHTML(href)}"
      alt="${escapeHTML(alt)}"
      referrerpolicy="no-referrer"
      onerror="this.classList.add('hidden');this.nextElementSibling.classList.remove('hidden');"
    >
    <span class="hidden icon-fallback">${safeFallback}</span>
  `;
}

function showAlert(el, message, type = 'info') {
  if (!message) {
    el.className = 'alert hidden';
    el.textContent = '';
    return;
  }
  el.className = `alert alert-${type}`;
  el.textContent = message;
}

function showToast(message, type = 'info') {
  if (!message || !els.toastContainer) return;
  const toast = document.createElement('div');
  const cls = ['success', 'error', 'warning'].includes(type) ? ` toast-${type}` : '';
  toast.className = `toast-item${cls}`;
  toast.textContent = message;
  els.toastContainer.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('is-visible'));
  setTimeout(() => {
    toast.classList.remove('is-visible');
    setTimeout(() => toast.remove(), 220);
  }, 3400);
}

function showGlobalAlert(message, type = 'info') {
  showAlert(els.globalAlert, message, type);
  if (message) {
    els.globalAlert.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    if (['success', 'error', 'warning'].includes(type)) {
      showToast(message, type);
    }
  }
}

function setMobileSidebarOpen(isOpen) {
  els.adminSidebar.classList.toggle('is-open', isOpen);
  els.sidebarBackdrop.classList.toggle('hidden', !isOpen);
  document.body.classList.toggle('sidebar-open', isOpen);
  if (els.mobileMenuBtn) {
    els.mobileMenuBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  }
}

function setMobileSubview(tabId, subview) {
  const panel = document.getElementById(`tab-${tabId}`);
  if (!panel) return;
  const next = subview === 'form' ? 'form' : 'list';
  panel.setAttribute('data-mobile-subview', next);
  panel.querySelectorAll(`[data-subview-target="${tabId}"][data-subview]`).forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-subview') === next);
  });
}

const WEB_PROJECT_STATUS_LABELS={draft:'مسودة',review:'قيد المراجعة',published:'منشور',archived:'مؤرشف'};
let webProjectSlugTouched = false;
const webProjectPreviewUrls = { logo: '', cover: '' };

function setWebProjectFormMessage(message = '', type = '') {
  const el = document.getElementById('webProjectFormStatus');
  if (!el) return;
  el.textContent = message;
  el.classList.remove('is-loading', 'is-success', 'is-error');
  if (message && type) el.classList.add(`is-${type}`);
}

function updateWebProjectShortDescCounter() {
  const input = document.getElementById('webProjectShortDescription');
  const counter = document.getElementById('webProjectShortDescCount');
  if (!input || !counter) return;
  const max = Number(input.getAttribute('maxlength')) || 220;
  counter.textContent = `${input.value.length} / ${max}`;
}

function renderWebProjectMediaPreview(kind) {
  const isLogo = kind === 'logo';
  const preview = document.getElementById(isLogo ? 'webProjectLogoPreview' : 'webProjectCoverPreview');
  const fileInput = document.getElementById(isLogo ? 'webProjectLogoFile' : 'webProjectCoverFile');
  const urlInput = document.getElementById(isLogo ? 'webProjectLogo' : 'webProjectCover');
  const clearBtn = document.getElementById(isLogo ? 'webProjectLogoClearBtn' : 'webProjectCoverClearBtn');
  if (!preview) return;

  if (webProjectPreviewUrls[kind]) {
    URL.revokeObjectURL(webProjectPreviewUrls[kind]);
    webProjectPreviewUrls[kind] = '';
  }

  let src = '';
  const selectedFile = fileInput?.files?.[0];
  if (selectedFile && ['image/png', 'image/jpeg', 'image/webp'].includes(selectedFile.type)) {
    webProjectPreviewUrls[kind] = URL.createObjectURL(selectedFile);
    src = webProjectPreviewUrls[kind];
  } else if (urlInput?.value?.trim()) {
    src = safeURL(urlInput.value.trim()) || '';
  }

  if (src) {
    preview.classList.add('has-image');
    const img = document.createElement('img');
    img.src = src;
    img.alt = isLogo ? 'معاينة شعار المشروع' : 'معاينة غلاف المشروع';
    img.loading = 'lazy';
    preview.replaceChildren(img);
    clearBtn?.classList.remove('hidden');
  } else {
    preview.classList.remove('has-image');
    const placeholder = document.createElement('span');
    placeholder.className = 'wp-media-placeholder';
    placeholder.textContent = isLogo ? 'شعار' : 'غلاف';
    preview.replaceChildren(placeholder);
    const hasRawValue = Boolean(selectedFile || urlInput?.value?.trim());
    clearBtn?.classList.toggle('hidden', !hasRawValue);
  }
}

function clearWebProjectMedia(kind) {
  const isLogo = kind === 'logo';
  const fileInput = document.getElementById(isLogo ? 'webProjectLogoFile' : 'webProjectCoverFile');
  const urlInput = document.getElementById(isLogo ? 'webProjectLogo' : 'webProjectCover');
  if (fileInput) fileInput.value = '';
  if (urlInput) urlInput.value = '';
  renderWebProjectMediaPreview(kind);
}

async function loadWebProjects(){
  const list=document.getElementById('webProjectsAdminList');
  if(!list||!state.session||state.profile?.role!=='admin')return;
  list.innerHTML='<div class="empty-box">جارٍ تحميل المشاريع...</div>';
  const {data,error}=await supabase.from('web_projects').select('*').order('sort_order',{ascending:true}).order('created_at',{ascending:false});
  if(error){list.innerHTML='<div class="empty-box">تعذر تحميل المشاريع.</div>';return;}
  state.webProjects=data||[];
  const count=document.getElementById('navWebProjectsCount');
  if(count)count.textContent=String(state.webProjects.length);
  const cats=[...new Set(state.webProjects.map(p=>String(p.category||'').trim()).filter(Boolean))].sort();
  const dl=document.getElementById('webProjectCategoryOptions');
  if(dl)dl.innerHTML=cats.map(c=>'<option value="'+escapeHTML(c)+'"></option>').join('');
  const summary=document.getElementById('webProjectStatusSummary');
  if(summary){
    const counts={all:state.webProjects.length,draft:0,review:0,published:0,archived:0};
    state.webProjects.forEach(p=>{if(counts[p.status]!==undefined)counts[p.status]++;});
    summary.innerHTML=[['all','كل المشاريع'],['published','منشورة'],['draft','مسودات'],['review','قيد المراجعة'],['archived','مؤرشفة']]
      .map(([k,label])=>'<div class="web-project-status-stat"><strong>'+counts[k]+'</strong><span>'+label+'</span></div>').join('');
  }
  renderWebProjectsAdminList();
}

function renderWebProjectsAdminList(){
  const list=document.getElementById('webProjectsAdminList');
  if(!list)return;
  const q=(document.getElementById('webProjectsAdminSearch')?.value||'').toLowerCase();
  const filter=document.getElementById('webProjectsAdminFilter')?.value||'all';
  const rows=state.webProjects.filter(p=>(filter==='all'||p.status===filter)&&(!q||[p.name,p.name_en,p.category,p.slug].join(' ').toLowerCase().includes(q)));
  list.innerHTML=rows.length
    ? rows.map(p=>`<article class="admin-project-row"><div class="admin-project-row-thumb">${p.logo_url?`<img src="${escapeHTML(p.logo_url)}" alt="" loading="lazy">`:'⌘'}</div><div class="admin-project-row-main"><div class="admin-project-row-title"><strong>${escapeHTML(p.name)}</strong><span class="web-project-status status-${escapeHTML(p.status)}">${WEB_PROJECT_STATUS_LABELS[p.status]||escapeHTML(p.status)}</span></div><small>${escapeHTML(p.category||'')} · ${escapeHTML(p.license||'')}</small><span>${escapeHTML(p.website_url||p.github_url||'لا يوجد رابط')}</span></div><div class="admin-project-row-actions"><button class="btn btn-secondary btn-sm" data-web-project-edit="${escapeHTML(p.id)}">تعديل</button>${p.status!=='published'?`<button class="btn btn-success btn-sm" data-web-project-status="published" data-web-project-id="${escapeHTML(p.id)}">نشر</button>`:`<button class="btn btn-secondary btn-sm" data-web-project-status="draft" data-web-project-id="${escapeHTML(p.id)}">إيقاف النشر</button>`}${p.status!=='review'?`<button class="btn btn-secondary btn-sm" data-web-project-status="review" data-web-project-id="${escapeHTML(p.id)}">مراجعة</button>`:''}<button class="btn btn-danger btn-sm" data-web-project-delete="${escapeHTML(p.id)}">حذف</button></div></article>`).join('')
    : '<div class="empty-box">لا توجد مشاريع مطابقة.</div>';
}

function resetWebProjectForm(){
  const form=document.getElementById('webProjectForm');
  if(!form)return;
  form.reset();
  webProjectSlugTouched = false;
  document.getElementById('webProjectEditId').value='';
  document.getElementById('webProjectStatus').value='draft';
  document.getElementById('webProjectFormTitle').textContent='إضافة مشروع برمجي';
  document.getElementById('webProjectSaveBtn').textContent='حفظ كمسودة';
  document.getElementById('webProjectLogoFile').value='';
  document.getElementById('webProjectCoverFile').value='';
  const extra = document.getElementById('webProjectExtraDetails');
  if (extra) extra.open = false;
  renderWebProjectMediaPreview('logo');
  renderWebProjectMediaPreview('cover');
  updateWebProjectShortDescCounter();
  setWebProjectFormMessage('');
  setMobileSubview('projects','form');
}

function fillWebProjectForm(project){
  const fields={
    webProjectEditId:'id',
    webProjectName:'name',
    webProjectNameEn:'name_en',
    webProjectSlug:'slug',
    webProjectCategory:'category',
    webProjectShortDescription:'short_description',
    webProjectDescription:'description',
    webProjectWebsite:'website_url',
    webProjectGithub:'github_url',
    webProjectLogo:'logo_url',
    webProjectCover:'cover_url',
    webProjectTechnologies:'technologies',
    webProjectLicense:'license',
    webProjectLicenseUrl:'license_url',
    webProjectSortOrder:'sort_order',
    webProjectStatus:'status',
    webProjectInstallGuide:'install_guide'
  };
  Object.entries(fields).forEach(([id,key])=>{
    const el=document.getElementById(id);
    if(el)el.value=key==='technologies'?(project[key]||[]).join(', '):(project[key]??'');
  });
  webProjectSlugTouched = Boolean(project.slug);
  document.getElementById('webProjectFeatured').checked=Boolean(project.featured);
  document.getElementById('webProjectLogoFile').value='';
  document.getElementById('webProjectCoverFile').value='';
  const extra = document.getElementById('webProjectExtraDetails');
  if (extra) extra.open = Boolean(project.license_url || project.install_guide);
  document.getElementById('webProjectFormTitle').textContent='تعديل: '+project.name;
  document.getElementById('webProjectSaveBtn').textContent='حفظ التعديلات';
  renderWebProjectMediaPreview('logo');
  renderWebProjectMediaPreview('cover');
  updateWebProjectShortDescCounter();
  setWebProjectFormMessage('');
  setMobileSubview('projects','form');
  document.getElementById('webProjectForm').scrollIntoView({behavior:'smooth',block:'start'});
}

async function uploadWebProjectImage(file,kind){
  if(!file)return null;
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size<=0||file.size>2*1024*1024)
    throw new Error('اختر صورة PNG أو JPG أو WEBP بحجم لا يتجاوز 2MB.');
  const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
  const path=`${crypto.randomUUID()}/${kind}.${ext}`;
  const {error}=await supabase.storage.from('project-assets').upload(path,file,{contentType:file.type,cacheControl:'31536000',upsert:false});
  if(error)throw error;
  return supabase.storage.from('project-assets').getPublicUrl(path).data.publicUrl;
}

async function saveWebProject(event){
  event.preventDefault();
  const save=document.getElementById('webProjectSaveBtn');
  const publishBtn=document.getElementById('webProjectPublishBtn');
  const reviewBtn=document.getElementById('webProjectReviewBtn');
  const val=id=>document.getElementById(id)?.value?.trim()||'';
  const link=v=>{if(!v)return null;const u=safeURL(v);if(!u)throw new Error('تحقق من صحة الروابط.');return u;};
  try{
    const payload={
      name:val('webProjectName'),
      name_en:val('webProjectNameEn')||null,
      slug:slugify(val('webProjectSlug')),
      category:val('webProjectCategory'),
      short_description:val('webProjectShortDescription')||null,
      description:val('webProjectDescription')||null,
      website_url:link(val('webProjectWebsite')),
      github_url:link(val('webProjectGithub')),
      logo_url:link(val('webProjectLogo')),
      cover_url:link(val('webProjectCover')),
      technologies:val('webProjectTechnologies').split(',').map(x=>x.trim()).filter(Boolean).slice(0,20),
      license:val('webProjectLicense'),
      license_url:link(val('webProjectLicenseUrl')),
      sort_order:Number(val('webProjectSortOrder'))||0,
      status:val('webProjectStatus'),
      install_guide:val('webProjectInstallGuide')||null,
      featured:document.getElementById('webProjectFeatured').checked,
      updated_at:new Date().toISOString()
    };
    if(!payload.name||!payload.slug||!payload.category)
      throw new Error('أكمل اسم المشروع والرابط المختصر والتصنيف.');
    if (save) save.disabled=true;
    if (publishBtn) publishBtn.disabled=true;
    if (reviewBtn) reviewBtn.disabled=true;
    setWebProjectFormMessage('جارٍ حفظ المشروع...','loading');
    const logo=document.getElementById('webProjectLogoFile').files[0];
    const cover=document.getElementById('webProjectCoverFile').files[0];
    if(logo)payload.logo_url=await uploadWebProjectImage(logo,'logo');
    if(cover)payload.cover_url=await uploadWebProjectImage(cover,'cover');
    const id=val('webProjectEditId');
    const result=id
      ? await supabase.from('web_projects').update(payload).eq('id',id).select().single()
      : await supabase.from('web_projects').insert(payload).select().single();
    if(result.error)throw result.error;
    await loadWebProjects();
    resetWebProjectForm();
    setMobileSubview('projects','list');
    showGlobalAlert(payload.status==='published'?'تم نشر المشروع للزوار.':'تم حفظ المشروع.','success');
  }catch(err){
    setWebProjectFormMessage(err.message||'تعذر الحفظ.','error');
  }finally{
    if (save) save.disabled=false;
    if (publishBtn) publishBtn.disabled=false;
    if (reviewBtn) reviewBtn.disabled=false;
  }
}

async function setWebProjectStatus(id,next){
  const project=state.webProjects.find(p=>p.id===id);
  if(!project)return;
  const ok=await confirmAction('تغيير حالة المشروع',`تغيير حالة «${project.name}» إلى «${WEB_PROJECT_STATUS_LABELS[next]}»؟`,'تأكيد');
  if(!ok)return;
  const {error}=await supabase.from('web_projects').update({status:next,updated_at:new Date().toISOString()}).eq('id',id);
  if(error){showGlobalAlert(error.message,'error');return;}
  await loadWebProjects();
  showGlobalAlert('تم تحديث حالة المشروع.','success');
}

document.getElementById('webProjectForm')?.addEventListener('submit',saveWebProject);
document.getElementById('webProjectResetBtn')?.addEventListener('click',resetWebProjectForm);
document.getElementById('webProjectsAddNewBtn')?.addEventListener('click',()=>{
  resetWebProjectForm();
  document.getElementById('webProjectName')?.focus();
});
document.getElementById('webProjectsRefreshBtn')?.addEventListener('click',loadWebProjects);
document.getElementById('webProjectsAdminSearch')?.addEventListener('input',renderWebProjectsAdminList);
document.getElementById('webProjectsAdminFilter')?.addEventListener('change',renderWebProjectsAdminList);
document.getElementById('webProjectPublishBtn')?.addEventListener('click',()=>{
  document.getElementById('webProjectStatus').value='published';
  document.getElementById('webProjectForm').requestSubmit();
});
document.getElementById('webProjectReviewBtn')?.addEventListener('click',()=>{
  document.getElementById('webProjectStatus').value='review';
  document.getElementById('webProjectForm').requestSubmit();
});
document.getElementById('webProjectSlug')?.addEventListener('input',()=>{
  webProjectSlugTouched = Boolean(document.getElementById('webProjectSlug')?.value?.trim());
});
document.getElementById('webProjectNameEn')?.addEventListener('input',(e)=>{
  if (webProjectSlugTouched || document.getElementById('webProjectEditId')?.value) return;
  const slugInput = document.getElementById('webProjectSlug');
  if (slugInput) slugInput.value = slugify(e.target.value || '');
});
document.getElementById('webProjectShortDescription')?.addEventListener('input',updateWebProjectShortDescCounter);
document.getElementById('webProjectLogoFile')?.addEventListener('change',()=>renderWebProjectMediaPreview('logo'));
document.getElementById('webProjectLogo')?.addEventListener('input',()=>renderWebProjectMediaPreview('logo'));
document.getElementById('webProjectLogoClearBtn')?.addEventListener('click',()=>clearWebProjectMedia('logo'));
document.getElementById('webProjectCoverFile')?.addEventListener('change',()=>renderWebProjectMediaPreview('cover'));
document.getElementById('webProjectCover')?.addEventListener('input',()=>renderWebProjectMediaPreview('cover'));
document.getElementById('webProjectCoverClearBtn')?.addEventListener('click',()=>clearWebProjectMedia('cover'));
document.addEventListener('click',async e=>{
  const edit=e.target.closest('[data-web-project-edit]');
  if(edit){const p=state.webProjects.find(x=>x.id===edit.dataset.webProjectEdit);if(p)fillWebProjectForm(p);return;}
  const status=e.target.closest('[data-web-project-status]');
  if(status){await setWebProjectStatus(status.dataset.webProjectId,status.dataset.webProjectStatus);return;}
  const del=e.target.closest('[data-web-project-delete]');
  if(del){
    const p=state.webProjects.find(x=>x.id===del.dataset.webProjectDelete);
    if(!p)return;
    const ok=await confirmAction('حذف المشروع',`حذف «${p.name}»؟ لا يمكن التراجع.`,'حذف',true);
    if(!ok)return;
    const {error}=await supabase.from('web_projects').delete().eq('id',p.id);
    if(error){showGlobalAlert(error.message,'error');return;}
    await loadWebProjects();
    showGlobalAlert('تم حذف المشروع.','success');
  }
});
function switchTab(tab) {
  if (!TAB_META[tab]) return;
  state.activeTab = tab;

  const targetPanelId =
    tab === 'apk'
      ? 'tab-versions'
      : tab === 'platform' || tab === 'profile'
        ? 'tab-profile'
        : `tab-${tab}`;

  document.querySelectorAll('.tab-btn').forEach((b) => {
    b.classList.toggle('active', b.getAttribute('data-tab') === tab);
  });
  document.querySelectorAll('.tab-panel').forEach((p) => {
    p.classList.toggle('hidden', p.id !== targetPanelId);
  });

  const activeMobileChip = document.querySelector(`.mobile-tab-chip[data-tab="${tab}"]`);
  if (activeMobileChip && typeof activeMobileChip.scrollIntoView === 'function') {
    activeMobileChip.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }

  if (els.tabVersions) {
    els.tabVersions.classList.toggle('mode-apk-only', tab === 'apk');
  }
  if (els.tabProfile) {
    els.tabProfile.classList.toggle('mode-platform-only', tab === 'platform');
    els.tabProfile.classList.toggle('mode-profile-only', tab === 'profile');
  }

  if (tab === 'apk') {
    setMobileSubview('versions', 'form');
  }

  els.activeSectionTitle.textContent = TAB_META[tab].title;
  els.activeSectionSubtitle.textContent = TAB_META[tab].subtitle;
  setMobileSidebarOpen(false);

  if (tab === 'projects') { loadWebProjects(); setMobileSubview('projects','list'); }

  if (tab === 'analytics' && state.session && state.profile?.role === 'admin') {
    if (state.analytics.schemaMissing && els.analyticsSchemaNotice) {
      els.analyticsSchemaNotice.classList.remove('hidden');
    }
    if (!state.analytics.loaded && !state.analytics.loading) {
      loadAnalyticsSummary();
    }
  }
}

function confirmAction(title, message, okLabel = 'تأكيد', danger = false) {
  els.confirmTitle.textContent = title;
  els.confirmMessage.textContent = message;
  els.confirmOkBtn.textContent = okLabel;
  els.confirmOkBtn.className = `btn ${danger ? 'btn-danger' : 'btn-primary'}`;
  els.confirmDialog.showModal();

  return new Promise((resolve) => {
    state.confirmResolver = resolve;
  });
}

els.confirmOkBtn.addEventListener('click', () => {
  els.confirmDialog.close();
  if (state.confirmResolver) {
    state.confirmResolver(true);
    state.confirmResolver = null;
  }
});

els.confirmCancelBtn.addEventListener('click', () => {
  els.confirmDialog.close();
  if (state.confirmResolver) {
    state.confirmResolver(false);
    state.confirmResolver = null;
  }
});

els.confirmDialog.addEventListener('cancel', () => {
  if (state.confirmResolver) {
    state.confirmResolver(false);
    state.confirmResolver = null;
  }
});

function clearPendingAppIcon({ keepSource = false } = {}) {
  if (state.pendingAppIcon && state.pendingAppIcon.previewUrl) {
    try {
      URL.revokeObjectURL(state.pendingAppIcon.previewUrl);
    } catch {
      // ignore revoke errors
    }
  }
  state.pendingAppIcon = null;
  if (!keepSource) {
    state.pendingIconSource = null;
    els.appIconFileInput.value = '';
    els.appIconCameraInput.value = '';
  }
}

function clearPendingAvatar({ keepSource = false } = {}) {
  if (state.pendingAvatar && state.pendingAvatar.previewUrl) {
    try {
      URL.revokeObjectURL(state.pendingAvatar.previewUrl);
    } catch {
      // ignore revoke errors
    }
  }
  state.pendingAvatar = null;
  if (!keepSource) {
    state.pendingAvatarSource = null;
    if (els.devAvatarFileInput) els.devAvatarFileInput.value = '';
    if (els.devAvatarCameraInput) els.devAvatarCameraInput.value = '';
  }
}

function clearPendingApkUpload() {
  state.pendingApkUpload = null;
  els.apkRetryBtn.classList.add('hidden');
  els.apkUploadVerificationNote.classList.add('hidden');
  els.apkUploadVerificationNote.textContent = '';
}

function clearAdminState() {
  state.profile = null;
  state.categories = [];
  state.apps = [];
  state.versions = [];
  state.developerSettings = null;
  state.profileTableMissing = false;
  state.selectedVersionAppId = '';
  clearPendingAppIcon();
  clearPendingAvatar();
  clearPendingApkUpload();
  els.appsListContainer.innerHTML = '';
  els.categoriesListContainer.innerHTML = '';
  els.versionsListContainer.innerHTML = '';
  if (els.updatesPendingList) els.updatesPendingList.innerHTML = '';
  if (els.updatesLatestList) els.updatesLatestList.innerHTML = '';
  if (els.featuredOrderList) els.featuredOrderList.innerHTML = '';
  els.overviewRecentApps.innerHTML = '';
  els.overviewRecentVersions.innerHTML = '';
  els.adminEmailDisplay.textContent = '';
  state.analytics.loaded = false;
  state.analytics.schemaMissing = false;
  state.analytics.data = null;
  if (els.statOverviewDownloads) els.statOverviewDownloads.textContent = '—';
  if (els.statOverviewPageViews) els.statOverviewPageViews.textContent = '—';
  if (els.statOverviewVisitors) els.statOverviewVisitors.textContent = '—';
  if (els.analyticsSchemaNotice) els.analyticsSchemaNotice.classList.add('hidden');
  if (els.analyticsStatusAlert) showAlert(els.analyticsStatusAlert, '');
  showGlobalAlert('');
}

function showView(viewName) {
  els.authGate.classList.toggle('hidden', viewName !== 'auth');
  els.accessDeniedView.classList.toggle('hidden', viewName !== 'denied');
  els.adminShell.classList.toggle('hidden', viewName !== 'admin');

  const showAdminHeaderControls = viewName === 'admin';
  els.adminBadge.classList.toggle('hidden', !showAdminHeaderControls);
  els.signOutBtn.classList.toggle('hidden', !showAdminHeaderControls);

  if (viewName !== 'admin') {
    setMobileSidebarOpen(false);
  }
}

async function verifyAdminAndBoot(session) {
  const currentAuthSeq = ++authCheckSeq;
  state.session = session;

  if (!session || !session.user) {
    dataLoadSeq += 1;
    clearAdminState();
    showView('auth');
    return;
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('user_id, display_name, role')
    .eq('user_id', session.user.id)
    .maybeSingle();

  if (currentAuthSeq !== authCheckSeq) {
    return;
  }

  if (error || !profile || profile.role !== 'admin') {
    dataLoadSeq += 1;
    const userEmail = session.user.email || '';
    const denialReason = error
      ? `تعذر التحقق من صلاحيات المدير من قاعدة البيانات (${error.message}). تم إنهاء الجلسة مؤقتاً لأسباب أمنية.`
      : 'هذا الحساب غير مصرح له بالدخول. يتطلب الوصول أن تكون قيمة profiles.role مساوية لـ admin، وقد تم تسجيل خروجه تلقائياً.';

    clearAdminState();
    state.session = null;
    els.deniedMessage.textContent = denialReason;
    els.deniedUserEmail.textContent = userEmail ? `الحساب الحالي: ${userEmail}` : '';
    showView('denied');

    isForcingSignOut = true;
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch (signOutErr) {
      console.error('Failed to sign out unauthorized session:', signOutErr);
    } finally {
      isForcingSignOut = false;
    }
    return;
  }

  state.profile = profile;
  const adminTitle = profile.display_name || 'مدير النظام';
  els.adminBadge.textContent = adminTitle;
  els.adminEmailDisplay.textContent = session.user.email || '';
  if (els.adminWelcomeHeading) {
    els.adminWelcomeHeading.textContent = profile.display_name
      ? `مرحباً، ${profile.display_name}`
      : 'مرحباً بك في لوحة التحكم';
  }
  showView('admin');
  switchTab(state.activeTab || 'overview');
  await loadAllAdminData(currentAuthSeq);
}

function isMissingRelationError(err) {
  if (!err) return false;
  const code = String(err.code || '');
  const msg = `${err.message || ''} ${err.details || ''}`.toLowerCase();
  return code === '42P01' || code === 'PGRST205' || msg.includes('does not exist') || msg.includes('could not find the table');
}

function renderAdminSkeletons() {
  const skelMarkup = Array.from({ length: 4 }, () => `
    <div class="admin-skel-row" aria-hidden="true">
      <div class="admin-skel-avatar"></div>
      <div class="admin-skel-lines">
        <div class="admin-skel-line w-60"></div>
        <div class="admin-skel-line w-38"></div>
      </div>
    </div>
  `).join('');
  [
    els.overviewRecentApps,
    els.overviewRecentVersions,
    els.appsListContainer,
    els.categoriesListContainer,
    els.versionsListContainer
  ].forEach((el) => {
    if (el) el.innerHTML = skelMarkup;
  });
}

async function loadAllAdminData(expectedAuthSeq = authCheckSeq) {
  const currentDataSeq = ++dataLoadSeq;
  if (!state.apps.length && !state.categories.length) {
    renderAdminSkeletons();
  }

  try {
    const [catRes, appRes, verRes, devRes, platRes] = await Promise.all([
      supabase
        .from('categories')
        .select('id, name, name_en, slug, description, icon, sort_order, created_at')
        .order('sort_order', { ascending: true })
        .order('name', { ascending: true }),
      supabase
        .from('apps')
        .select('id, category_id, name, name_en, slug, short_description, description, icon_url, screenshots, platform, status, featured, sort_order, created_at, updated_at')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false }),
      supabase
        .from('app_versions')
        .select('id, app_id, version, build_number, release_notes, download_url, file_size_bytes, min_android_version, is_latest, is_published, published_at, created_at')
        .order('created_at', { ascending: false }),
      supabase
        .from('developer_settings')
        .select('id, display_name, headline, bio, avatar_url, skills, email, phone, whatsapp, social_links, default_view_mode, updated_at')
        .eq('id', 1)
        .maybeSingle(),
      supabase
        .from('platform_settings')
        .select('id, settings, updated_at')
        .eq('id', 1)
        .maybeSingle()
    ]);

    if (expectedAuthSeq !== authCheckSeq || currentDataSeq !== dataLoadSeq) {
      return;
    }
    if (!state.session || !state.profile || state.profile.role !== 'admin') {
      return;
    }

    if (catRes.error) throw catRes.error;
    if (appRes.error) throw appRes.error;
    if (verRes.error) throw verRes.error;

    if (devRes.error) {
      if (isMissingRelationError(devRes.error)) {
        state.profileTableMissing = true;
        state.developerSettings = null;
      } else {
        console.warn('Developer settings query warning:', devRes.error.message);
        state.profileTableMissing = false;
      }
    } else {
      state.profileTableMissing = false;
      state.developerSettings = devRes.data || null;
    }

    if (platRes.error) {
      if (isMissingRelationError(platRes.error)) {
        state.platformTableMissing = true;
      } else {
        console.warn('Platform settings query warning:', platRes.error.message);
        state.platformTableMissing = false;
      }
      state.platformSettings = createDefaultPlatformSettings();
      state.draftPlatformSettings = createDefaultPlatformSettings();
    } else {
      state.platformTableMissing = false;
      const loaded = normalizePlatformSettings(platRes.data?.settings || DEFAULT_PLATFORM_SETTINGS);
      state.platformSettings = loaded;
      state.draftPlatformSettings = normalizePlatformSettings(loaded);
      writeCachedPlatformSettings(loaded);
    }

    state.categories = catRes.data ?? [];
    state.apps = appRes.data ?? [];
    state.versions = verRes.data ?? [];

    if (!state.selectedVersionAppId && state.apps.length) {
      state.selectedVersionAppId = String(state.apps[0].id);
    } else if (
      state.selectedVersionAppId &&
      !state.apps.some((a) => String(a.id) === String(state.selectedVersionAppId))
    ) {
      state.selectedVersionAppId = state.apps.length ? String(state.apps[0].id) : '';
    }

    renderAll();
    if (state.activeTab === 'analytics') {
      loadAnalyticsSummary();
    } else if (!state.analytics.loaded && !state.analytics.loading) {
      loadAnalyticsSummary({ silentMissing: true });
    }
  } catch (err) {
    if (expectedAuthSeq !== authCheckSeq || currentDataSeq !== dataLoadSeq) {
      return;
    }
    console.error('Admin data load failed:', err);
    showGlobalAlert(`تعذر تحميل بيانات الإدارة: ${err.message || 'خطأ غير معروف'}`, 'error');
  }
}

function applyAdminPlatformBranding(settings = state.platformSettings) {
  const savedLogoUrl = settings?.branding?.logoUrl || '';
  const previewLogoUrl = state.platformLogoPreviewUrl || '';
  const logoUrl = previewLogoUrl || savedLogoUrl;
  const logoAlt = settings?.branding?.logoAlt || 'Nasser Apps';
  document.querySelectorAll('[data-platform-brand-mark]').forEach((node) => {
    if (!node.dataset.defaultBrandMarkup) node.dataset.defaultBrandMarkup = node.innerHTML;
    if (logoUrl && (previewLogoUrl.startsWith('blob:') || /^https:\/\//i.test(logoUrl))) {
      node.replaceChildren();
      const image = document.createElement('img');
      image.src = logoUrl;
      image.alt = logoAlt;
      image.decoding = 'async';
      image.loading = 'eager';
      image.style.cssText = 'display:block;width:100%;height:100%;max-width:42px;max-height:42px;object-fit:contain;border-radius:inherit';
      image.onerror = () => {
        if (node.dataset.defaultBrandMarkup) node.innerHTML = node.dataset.defaultBrandMarkup;
      };
      node.appendChild(image);
      node.classList.add('has-platform-logo');
    } else {
      node.classList.remove('has-platform-logo');
      node.innerHTML = node.dataset.defaultBrandMarkup;
    }
  });
}

function renderAll() {
  const adminTheme = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  applyPlatformDesignToElement(document.documentElement, state.platformSettings, adminTheme, { lang: 'ar', doc: document });
  applyAdminPlatformBranding();
  renderStats();
  renderOverview();
  renderCategorySelects();
  renderCategoriesList();
  renderAppsList();
  renderVersionAppSelects();
  updateVersionUploadState();
  renderVersionsList();
  renderUpdatesCenter();
  updateAppIconPreview();
  updateVersionFileHelpers();
  populateDeveloperProfileForm();
  renderDesignControlCenter();
  renderPlatformLogoSettings();
  renderHeroPhoneSettings();
  renderWebsiteAppearancePreview();
  renderFeaturedOrderList();
  applyAdminListViewMode(state.listViewMode, false);
}

const DEVICE_LABELS = {
  mobile: 'هاتف محمول (Mobile)',
  tablet: 'جهاز لوحي (Tablet)',
  desktop: 'حاسوب (Desktop)',
  unknown: 'غير محدد'
};

const SOURCE_LABELS = {
  card: 'زر التنزيل في البطاقة (card)',
  modal_bottom: 'شريط التنزيل السفلي (modal_bottom)',
  modal_box: 'صندوق تفاصيل التطبيق (modal_box)',
  version_history: 'سجل الإصدارات (version_history)',
  direct: 'رابط مباشر (direct)',
  api: 'واجهة برمجية (api)'
};

function getAdenDateString(date = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Aden',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(date);
  } catch {
    return new Date(date.getTime() + 3 * 3600 * 1000).toISOString().slice(0, 10);
  }
}

function formatAdenDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      timeZone: 'Asia/Aden',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }
}

function computeAnalyticsDateBounds() {
  const now = new Date();
  const range = state.analytics.range || '30d';

  if (range === 'custom') {
    const startStr = (els.analyticsStartDate?.value || state.analytics.customStart || '').trim();
    const endStr = (els.analyticsEndDate?.value || state.analytics.customEnd || '').trim();
    if (!startStr || !endStr) {
      throw new Error('يرجى تحديد تاريخ البداية وتاريخ النهاية للنطاق المخصص.');
    }
    const startDate = new Date(`${startStr}T00:00:00+03:00`);
    const endDate = new Date(`${endStr}T23:59:59.999+03:00`);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      throw new Error('صيغة التاريخ المدخلة غير صالحة.');
    }
    if (startDate > now) {
      throw new Error('لا يمكن أن يكون تاريخ البداية في المستقبل.');
    }
    if (startDate > endDate) {
      throw new Error('تاريخ البداية يجب أن يسبق أو يساوي تاريخ النهاية.');
    }
    const diffDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000));
    if (diffDays > 366) {
      throw new Error('الحد الأقصى للنطاق التحليلي هو 366 يوماً.');
    }
    return {
      p_start: startDate.toISOString(),
      p_end: endDate > now ? now.toISOString() : endDate.toISOString(),
      label: `${startStr} → ${endStr}`
    };
  }

  let days = 30;
  let label = 'آخر 30 يوماً';
  if (range === 'today') {
    const adenToday = getAdenDateString(now);
    const todayStart = new Date(`${adenToday}T00:00:00+03:00`);
    return { p_start: todayStart.toISOString(), p_end: now.toISOString(), label: 'اليوم (توقيت عدن)' };
  }
  if (range === '7d') {
    days = 7;
    label = 'آخر 7 أيام';
  } else if (range === '90d') {
    days = 90;
    label = 'آخر 90 يوماً';
  } else if (range === 'all') {
    days = 365;
    label = 'حتى 366 يوماً';
  }

  const startDay = getAdenDateString(new Date(now.getTime() - (days - 1) * 24 * 60 * 60 * 1000));
  const start = new Date(`${startDay}T00:00:00+03:00`);
  return { p_start: start.toISOString(), p_end: now.toISOString(), label };
}

function formatInt(value) {
  const num = Number(value);
  return Number.isFinite(num) ? Math.max(0, Math.round(num)).toLocaleString('en-US') : '0';
}

function renderBreakdownList(container, items, labelMapper, { gold = false, emptyText = 'لا توجد بيانات مسجلة.' } = {}) {
  if (!container) return;
  const rows = Array.isArray(items) ? items.filter((item) => Number(item?.count ?? item?.views ?? item?.visits ?? 0) > 0) : [];
  if (!rows.length) {
    container.innerHTML = `<div class="empty-box">${escapeHTML(emptyText)}</div>`;
    return;
  }
  const maxVal = Math.max(...rows.map((r) => Number(r.count ?? r.views ?? r.visits ?? 0)), 1);
  container.innerHTML = rows.slice(0, 8).map((row) => {
    const count = Number(row.count ?? row.views ?? row.visits ?? 0);
    const pct = Math.max(4, Math.round((count / maxVal) * 100));
    const rawName = row.device_type ?? row.browser_family ?? row.page_path ?? row.referrer_domain ?? row.source ?? row.label ?? 'غير معروف';
    const label = labelMapper ? labelMapper(String(rawName)) : String(rawName);
    return `
      <div class="analytics-breakdown-row">
        <div class="analytics-breakdown-top">
          <span class="analytics-breakdown-name">${escapeHTML(label)}</span>
          <strong class="tabular">${escapeHTML(formatInt(count))}</strong>
        </div>
        <div class="analytics-breakdown-track">
          <div class="analytics-breakdown-fill ${gold ? 'is-gold' : ''}" style="width:${pct}%"></div>
        </div>
      </div>
    `;
  }).join('');
}

function renderDailyBarChart(series) {
  if (!els.analyticsDailyChart) return;
  const rows = Array.isArray(series) ? series : [];
  if (!rows.length) {
    els.analyticsDailyChart.innerHTML = '<div class="empty-box">لا توجد أحداث يومية مسجلة خلال هذا النطاق الزمني.</div>';
    return;
  }

  const visibleRows = rows.slice(-30);
  const maxVal = Math.max(
    ...visibleRows.map((d) => Math.max(Number(d.page_views ?? d.visits ?? 0), Number(d.redirected_downloads ?? d.downloads ?? d.download_requests ?? 0))),
    1
  );
  const width = Math.max(360, visibleRows.length * 24 + 40);
  const height = 210;
  const plotBottom = 178;
  const plotHeight = 148;
  const stepX = (width - 36) / visibleRows.length;
  const barW = Math.max(5, Math.min(10, Math.floor((stepX - 6) / 2)));

  const labelFontSize = visibleRows.length > 15 ? 11.5 : 12.5;
  const barsSvg = visibleRows.map((d, idx) => {
    const visits = Number(d.page_views ?? d.visits ?? 0);
    const downloads = Number(d.redirected_downloads ?? d.downloads ?? d.download_requests ?? 0);
    const xBase = 24 + idx * stepX;
    const hV = visits > 0 ? Math.max(3, Math.round((visits / maxVal) * plotHeight)) : 0;
    const hD = downloads > 0 ? Math.max(3, Math.round((downloads / maxVal) * plotHeight)) : 0;
    const dayStr = String(d.day || d.date || '').slice(5, 10);
    const showLabel = visibleRows.length <= 8 || idx === 0 || idx === visibleRows.length - 1 || idx % Math.ceil(visibleRows.length / 5) === 0;
    return `
      <g>
        <title>${escapeHTML(`${String(d.day || d.date || '')}: ${formatInt(visits)} زيارة · ${formatInt(downloads)} تنزيل`)}</title>
        <rect x="${xBase}" y="${plotBottom - hV}" width="${barW}" height="${hV}" rx="2" fill="var(--accent)"></rect>
        <rect x="${xBase + barW + 2}" y="${plotBottom - hD}" width="${barW}" height="${hD}" rx="2" fill="var(--gold-bright)"></rect>
        ${showLabel ? `<text x="${xBase + barW}" y="198" text-anchor="middle" font-size="${labelFontSize}" fill="var(--muted)">${escapeHTML(dayStr)}</text>` : ''}
      </g>
    `;
  }).join('');

  els.analyticsDailyChart.innerHTML = `
    <svg class="analytics-bar-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="رسم بياني للزيارات وطلبات التنزيل اليومية">
      <line x1="20" y1="${plotBottom}" x2="${width - 10}" y2="${plotBottom}" stroke="rgba(148,163,184,0.3)" stroke-width="1"></line>
      <line x1="20" y1="${plotBottom - plotHeight / 2}" x2="${width - 10}" y2="${plotBottom - plotHeight / 2}" stroke="rgba(148,163,184,0.2)" stroke-dasharray="3 3" stroke-width="1"></line>
      ${barsSvg}
    </svg>
  `;
}

function renderAppCompareSvgChart(appRows) {
  if (!els.analyticsAppCompareChart) return;
  const rows = (Array.isArray(appRows) ? appRows : [])
    .filter((r) => Number(r.details_views ?? 0) > 0 || Number(r.redirected_downloads ?? 0) > 0)
    .sort(
      (a, b) =>
        Number(b.redirected_downloads ?? 0) + Number(b.details_views ?? 0) -
        (Number(a.redirected_downloads ?? 0) + Number(a.details_views ?? 0))
    )
    .slice(0, 6);

  if (!rows.length) {
    els.analyticsAppCompareChart.innerHTML = '<div class="empty-box">لا توجد معاينات أو تنزيلات تطبيقات للمقارنة بعد.</div>';
    return;
  }

  const maxVal = Math.max(
    ...rows.map((r) => Math.max(Number(r.details_views ?? 0), Number(r.redirected_downloads ?? 0))),
    1
  );
  const width = Math.max(360, rows.length * 64 + 32);
  const height = 210;
  const plotBottom = 172;
  const plotHeight = 142;
  const stepX = (width - 32) / rows.length;
  const barW = Math.min(18, Math.max(10, Math.floor((stepX - 16) / 2)));

  const barsSvg = rows.map((row, idx) => {
    const views = Number(row.details_views ?? 0);
    const dls = Number(row.redirected_downloads ?? 0);
    const xBase = 20 + idx * stepX + (stepX - (barW * 2 + 4)) / 2;
    const hV = views > 0 ? Math.max(4, Math.round((views / maxVal) * plotHeight)) : 0;
    const hD = dls > 0 ? Math.max(4, Math.round((dls / maxVal) * plotHeight)) : 0;
    const rawName = String(row.app_name || row.name || 'تطبيق');
    const shortName = rawName.length > 9 ? `${rawName.slice(0, 8)}…` : rawName;
    return `
      <g>
        <title>${escapeHTML(`${rawName}: ${formatInt(views)} معاينة · ${formatInt(dls)} تنزيل`)}</title>
        <rect x="${xBase}" y="${plotBottom - hV}" width="${barW}" height="${hV}" rx="3" fill="var(--accent)"></rect>
        <rect x="${xBase + barW + 4}" y="${plotBottom - hD}" width="${barW}" height="${hD}" rx="3" fill="var(--gold-bright)"></rect>
        <text x="${xBase + barW + 2}" y="192" text-anchor="middle" font-size="12" fill="var(--muted)">${escapeHTML(shortName)}</text>
      </g>
    `;
  }).join('');

  els.analyticsAppCompareChart.innerHTML = `
    <svg class="analytics-bar-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="مقارنة المعاينات والتنزيلات للتطبيقات">
      <line x1="14" y1="${plotBottom}" x2="${width - 10}" y2="${plotBottom}" stroke="rgba(148,163,184,0.3)" stroke-width="1"></line>
      <line x1="14" y1="${plotBottom - plotHeight / 2}" x2="${width - 10}" y2="${plotBottom - plotHeight / 2}" stroke="rgba(148,163,184,0.2)" stroke-dasharray="3 3" stroke-width="1"></line>
      ${barsSvg}
    </svg>
  `;
}

function renderDailySummaryList(series) {
  if (!els.analyticsDailySummaryList) return;
  const rows = (Array.isArray(series) ? series : [])
    .filter(
      (d) =>
        Number(d.page_views ?? 0) > 0 ||
        Number(d.unique_visitors ?? 0) > 0 ||
        Number(d.details_views ?? 0) > 0 ||
        Number(d.redirected_downloads ?? 0) > 0
    )
    .slice(-14)
    .reverse();

  if (!rows.length) {
    els.analyticsDailySummaryList.innerHTML = '<div class="empty-box">لا توجد أحداث يومية نشطة مسجلة خلال هذه الفترة.</div>';
    return;
  }

  els.analyticsDailySummaryList.innerHTML = rows
    .map((d) => `
      <div class="analytics-daily-row">
        <span class="analytics-daily-day tabular ltr-text">${escapeHTML(String(d.day || d.date || '—'))}</span>
        <div class="analytics-daily-metrics tabular">
          <span>زيارات: <strong>${escapeHTML(formatInt(d.page_views ?? 0))}</strong></span>
          <span>زوار: <strong>${escapeHTML(formatInt(d.unique_visitors ?? 0))}</strong></span>
          <span>معاينات: <strong>${escapeHTML(formatInt(d.details_views ?? 0))}</strong></span>
          <span>تنزيلات: <strong>${escapeHTML(formatInt(d.redirected_downloads ?? 0))}</strong></span>
        </div>
      </div>
    `)
    .join('');
}

const ANALYTICS_EVENT_LABELS = {
  page_view: 'زيارة صفحة',
  app_details_view: 'معاينة تفاصيل تطبيق',
  download: 'طلب تنزيل APK',
  first_launch: 'أول تشغيل للتطبيق (APK)',
  app_open: 'فتح التطبيق',
  update_detected: 'رصد تحديث',
  update_download_started: 'بدء تنزيل تحديث',
  update_installed: 'تثبيت تحديث'
};

function renderRecentEventsList(events) {
  if (!els.analyticsRecentEventsList) return;
  const rows = Array.isArray(events) ? events : [];
  if (!rows.length) {
    els.analyticsRecentEventsList.innerHTML = '<div class="empty-box">لا توجد أحداث تحليلية مسجلة في هذه الفترة.</div>';
    return;
  }

  els.analyticsRecentEventsList.innerHTML = rows.slice(0, 15).map((ev) => {
    const kind = String(ev.event_kind || 'event');
    const title = ANALYTICS_EVENT_LABELS[kind] || kind;
    const appPart = ev.app_name ? ` — ${ev.app_name}` : '';
    const subParts = [
      ev.label,
      ev.device_type ? (DEVICE_LABELS[ev.device_type] || ev.device_type) : '',
      ev.browser_family || '',
      ev.extra || ''
    ].filter(Boolean);

    return `
      <div class="analytics-event-item">
        <div class="analytics-event-main">
          <div class="analytics-event-title">${escapeHTML(title + appPart)}</div>
          <div class="analytics-event-sub">${escapeHTML(subParts.join(' · ') || '—')}</div>
        </div>
        <span class="analytics-event-time tabular">${escapeHTML(formatAdenDateTime(ev.created_at))}</span>
      </div>
    `;
  }).join('');
}

function renderAnalyticsDashboard(payload, rangeLabel = '') {
  const data = payload && typeof payload === 'object' ? payload : {};
  const totals = data.totals || data.kpis || data.summary || data;

  if (els.analyticsRangeBadge && rangeLabel) {
    els.analyticsRangeBadge.textContent = rangeLabel;
  }

  const pageViewsVal = formatInt(totals.total_page_views ?? totals.page_views ?? 0);
  const visitorsVal = formatInt(totals.unique_visitors ?? 0);
  const downloadsVal = formatInt(totals.redirected_downloads ?? totals.total_download_requests ?? 0);

  if (els.kpiPageViews) els.kpiPageViews.textContent = pageViewsVal;
  if (els.kpiUniqueVisitors) els.kpiUniqueVisitors.textContent = visitorsVal;
  if (els.kpiDetailsViews) els.kpiDetailsViews.textContent = formatInt(totals.total_app_details_views ?? totals.app_details_views ?? 0);
  if (els.kpiRedirectedDownloads) els.kpiRedirectedDownloads.textContent = downloadsVal;
  if (els.kpiDeduplicatedDownloads) els.kpiDeduplicatedDownloads.textContent = formatInt(totals.deduplicated_downloads ?? 0);
  if (els.kpiRateLimitedHint) {
    els.kpiRateLimitedHint.textContent = `مكررة دون تضخيم · محظور بالمعدل: ${formatInt(totals.rate_limited_downloads ?? 0)}`;
  }
  if (els.kpiFirstLaunches) els.kpiFirstLaunches.textContent = formatInt(totals.first_launch_count ?? totals.first_launches ?? 0);

  if (els.statOverviewPageViews) {
    els.statOverviewPageViews.textContent = state.analytics.schemaMissing ? '—' : pageViewsVal;
  }
  if (els.statOverviewVisitors) {
    els.statOverviewVisitors.textContent = state.analytics.schemaMissing ? '—' : visitorsVal;
  }
  if (els.statOverviewDownloads) {
    els.statOverviewDownloads.textContent = state.analytics.schemaMissing ? '—' : downloadsVal;
  }

  renderDailyBarChart(data.daily || data.daily_series || data.timeseries || []);
  renderBreakdownList(els.analyticsDevicesList, data.devices || data.device_breakdown || [], (k) => DEVICE_LABELS[k] || k, {
    emptyText: 'لا توجد بيانات أجهزة مسجلة بعد.'
  });
  renderBreakdownList(els.analyticsBrowsersList, data.browsers || data.browser_breakdown || [], null, {
    emptyText: 'لا توجد بيانات متصفحات مسجلة بعد.'
  });
  renderBreakdownList(els.analyticsTopPagesList, data.top_pages || [], null, {
    emptyText: 'لا توجد زيارات صفحات مسجلة بعد.'
  });
  renderBreakdownList(els.analyticsDownloadSourcesList, data.download_sources || [], (k) => SOURCE_LABELS[k] || k, {
    gold: true,
    emptyText: 'لا توجد طلبات تنزيل مسجلة بعد.'
  });
  renderBreakdownList(els.analyticsReferrersList, data.top_referrers || data.referrers || [], null, {
    emptyText: 'لا توجد إحالات خارجية مسجلة في هذه الفترة.'
  });

  const appRows = Array.isArray(data.apps || data.per_app) ? (data.apps || data.per_app) : [];
  renderAppCompareSvgChart(appRows);

  const mostVisitedSource = Array.isArray(data.most_visited) && data.most_visited.length
    ? data.most_visited
    : [...appRows]
        .filter((r) => Number(r.details_views ?? r.app_details_views ?? 0) > 0)
        .sort((a, b) => Number(b.details_views ?? 0) - Number(a.details_views ?? 0));
  renderBreakdownList(
    els.analyticsMostVisitedList,
    mostVisitedSource.map((r) => ({
      label: r.app_name || r.name || 'تطبيق',
      count: Number(r.details_views ?? r.app_details_views ?? 0)
    })),
    null,
    { emptyText: 'لا توجد زيارات معاينة للتطبيقات مسجلة بعد.' }
  );

  renderDailySummaryList(data.daily || data.daily_series || data.timeseries || []);
  renderRecentEventsList(data.recent_events || []);

  if (els.analyticsAppsCountBadge) els.analyticsAppsCountBadge.textContent = String(appRows.length);

  const statusLabels = {
    published: { text: 'منشور', cls: 'status-published' },
    draft: { text: 'مسودة', cls: 'status-draft' },
    archived: { text: 'مؤرشف', cls: 'status-archived' }
  };

  if (els.analyticsAppsTableBody) {
    if (!appRows.length) {
      els.analyticsAppsTableBody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:18px">لا توجد أحداث تطبيقات مسجلة في هذا النطاق.</td></tr>';
    } else {
      els.analyticsAppsTableBody.innerHTML = appRows.map((row) => {
        const appName = row.app_name || row.name || 'تطبيق';
        const st = statusLabels[row.status] || { text: row.status || '—', cls: '' };
        return `
          <tr>
            <td><strong>${escapeHTML(appName)}</strong></td>
            <td><span class="status-tag ${st.cls}">${escapeHTML(st.text)}</span></td>
            <td class="tabular">${escapeHTML(formatInt(row.details_views ?? row.app_details_views ?? 0))}</td>
            <td class="tabular"><strong>${escapeHTML(formatInt(row.redirected_downloads ?? row.downloads ?? 0))}</strong></td>
            <td class="tabular">${escapeHTML(formatInt(row.deduplicated_downloads ?? 0))}</td>
            <td class="tabular">${escapeHTML(formatInt(row.first_launches ?? row.first_launch_count ?? 0))}</td>
            <td class="tabular">${escapeHTML(formatInt(row.active_opens ?? row.app_open_count ?? 0))}</td>
          </tr>
        `;
      }).join('');
    }
  }

  if (els.analyticsAppsMobileList) {
    if (!appRows.length) {
      els.analyticsAppsMobileList.innerHTML = '<div class="empty-box">لا توجد أحداث تطبيقات مسجلة في هذا النطاق.</div>';
    } else {
      els.analyticsAppsMobileList.innerHTML = appRows.map((row) => {
        const appName = row.app_name || row.name || 'تطبيق';
        const st = statusLabels[row.status] || { text: row.status || '—', cls: '' };
        return `
          <div class="analytics-app-mobile-card">
            <div class="analytics-app-mobile-head">
              <strong>${escapeHTML(appName)}</strong>
              <span class="status-tag ${st.cls}">${escapeHTML(st.text)}</span>
            </div>
            <div class="analytics-app-mobile-stats">
              <span>التفاصيل: <strong class="tabular">${escapeHTML(formatInt(row.details_views ?? row.app_details_views ?? 0))}</strong></span>
              <span>التنزيلات: <strong class="tabular">${escapeHTML(formatInt(row.redirected_downloads ?? row.downloads ?? 0))}</strong></span>
              <span>مكرر 15ث: <strong class="tabular">${escapeHTML(formatInt(row.deduplicated_downloads ?? 0))}</strong></span>
              <span>أول تشغيل: <strong class="tabular">${escapeHTML(formatInt(row.first_launches ?? row.first_launch_count ?? 0))}</strong></span>
            </div>
          </div>
        `;
      }).join('');
    }
  }
}

async function loadAnalyticsSummary({ silentMissing = false } = {}) {
  if (!state.session || state.profile?.role !== 'admin') return;
  if (!silentMissing && els.analyticsStatusAlert) showAlert(els.analyticsStatusAlert, '');

  let bounds;
  try {
    bounds = computeAnalyticsDateBounds();
  } catch (validationErr) {
    if (!silentMissing && els.analyticsStatusAlert) {
      showAlert(els.analyticsStatusAlert, validationErr.message, 'warning');
    }
    return;
  }

  state.analytics.loading = true;
  if (!silentMissing && els.analyticsRefreshBtn) {
    els.analyticsRefreshBtn.disabled = true;
    els.analyticsRefreshBtn.textContent = 'جاري التحميل...';
  }

  try {
    const { data, error } = await supabase.rpc('get_admin_analytics_summary', {
      p_start: bounds.p_start,
      p_end: bounds.p_end
    });

    if (error) throw error;

    state.analytics.schemaMissing = false;
    state.analytics.loaded = true;
    state.analytics.data = data || {};
    if (els.analyticsSchemaNotice) els.analyticsSchemaNotice.classList.add('hidden');
    renderAnalyticsDashboard(state.analytics.data, bounds.label);

    const totals = (data && data.totals) || {};
    const totalActivity =
      Number(totals.total_page_views || 0) +
      Number(totals.total_app_details_views || 0) +
      Number(totals.redirected_downloads || 0) +
      Number(totals.first_launch_count || 0);
    if (!silentMissing && totalActivity === 0 && els.analyticsStatusAlert) {
      showAlert(
        els.analyticsStatusAlert,
        'دوال التحليلات مفعّلة بنجاح، ولا توجد أحداث زيارات أو تنزيلات مسجلة ضمن هذا النطاق الزمني بعد.',
        'success'
      );
    }
  } catch (err) {
    const msg = String(err?.message || '');
    const isMissingFn =
      err?.code === 'PGRST202' ||
      err?.code === '42883' ||
      msg.includes('get_admin_analytics_summary') ||
      isMissingRelationError(err);

    if (isMissingFn) {
      state.analytics.schemaMissing = true;
      if (els.analyticsSchemaNotice && (!silentMissing || state.activeTab === 'analytics')) {
        els.analyticsSchemaNotice.classList.remove('hidden');
      }
      renderAnalyticsDashboard({}, bounds.label);
    } else if (!silentMissing) {
      console.error('Analytics load error:', err);
      if (els.analyticsStatusAlert) {
        showAlert(els.analyticsStatusAlert, `تعذر تحميل التحليلات: ${msg || 'خطأ غير معروف'}`, 'error');
      }
    }
  } finally {
    state.analytics.loading = false;
    if (els.analyticsRefreshBtn) {
      els.analyticsRefreshBtn.disabled = false;
      els.analyticsRefreshBtn.textContent = 'تحديث التحليلات';
    }
  }
}

function renderStats() {
  const totalApps = state.apps.length;
  const publishedApps = state.apps.filter((a) => a.status === 'published').length;
  const draftArchivedApps = state.apps.filter((a) => a.status === 'draft' || a.status === 'archived').length;
  const totalCategories = state.categories.length;
  const publishedVersions = state.versions.filter((v) => v.is_published === true).length;
  const draftVersions = state.versions.filter((v) => v.is_published !== true).length;

  els.statTotalApps.textContent = String(totalApps);
  els.statPublishedApps.textContent = String(publishedApps);
  els.statDraftArchivedApps.textContent = String(draftArchivedApps);
  els.statCategories.textContent = String(totalCategories);
  els.statPublishedVersions.textContent = String(publishedVersions);
  els.statDraftVersions.textContent = String(draftVersions);

  els.navAppsCount.textContent = String(totalApps);
  els.navCategoriesCount.textContent = String(totalCategories);
  els.navVersionsCount.textContent = String(state.versions.length);
  if (els.navUpdatesCount) els.navUpdatesCount.textContent = String(draftVersions);
}

function renderOverview() {
  const catMap = new Map(state.categories.map((c) => [String(c.id), c]));
  const appMap = new Map(state.apps.map((a) => [String(a.id), a]));
  const statusLabels = {
    published: { text: 'منشور', cls: 'status-published' },
    draft: { text: 'مسودة', cls: 'status-draft' },
    archived: { text: 'مؤرشف', cls: 'status-archived' }
  };

  const recentApps = state.apps.slice(0, 5);
  if (!recentApps.length) {
    els.overviewRecentApps.innerHTML = '<div class="empty-box">لا توجد تطبيقات مضافة بعد.</div>';
  } else {
    els.overviewRecentApps.innerHTML = recentApps.map((a) => {
      const cat = catMap.get(String(a.category_id));
      const st = statusLabels[a.status] || { text: a.status, cls: '' };
      return `
        <div class="item-row">
          <div class="item-main">
            <div class="item-icon">${renderIconMarkup(a.icon_url, (cat && cat.icon) || 'smartphone', a.name)}</div>
            <div>
              <div class="item-title">${escapeHTML(a.name)}</div>
              <div class="item-meta">
                <span class="status-tag ${st.cls}">${escapeHTML(st.text)}</span>
                <span class="meta-sep">·</span>
                <span>${escapeHTML(PLATFORM_LABELS[normalizePlatform(a.platform)] || a.platform)}</span>
                ${cat ? `<span class="meta-sep">·</span><span>${escapeHTML(cat.name)}</span>` : ''}
              </div>
            </div>
          </div>
          <div class="item-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-overview-app-versions="${escapeHTML(a.id)}">الإصدارات</button>
          </div>
        </div>
      `;
    }).join('');
  }

  const recentVersions = state.versions.slice(0, 5);
  if (!recentVersions.length) {
    els.overviewRecentVersions.innerHTML = '<div class="empty-box">لا توجد إصدارات مسجلة بعد.</div>';
  } else {
    els.overviewRecentVersions.innerHTML = recentVersions.map((v) => {
      const parent = appMap.get(String(v.app_id));
      return `
        <div class="item-row">
          <div class="item-main">
            <div class="item-icon">${lucideIcon('package', { size: 22 })}</div>
            <div>
              <div class="item-title">
                <span>${escapeHTML(parent ? parent.name : 'تطبيق غير معروف')}</span>
                <span class="tabular ltr-text" style="color:var(--blue)">v${escapeHTML(v.version)}</span>
              </div>
              <div class="item-meta">
                <span class="status-tag ${v.is_published ? 'status-published' : 'status-draft'}">${v.is_published ? 'منشور' : 'مسودة'}</span>
                ${v.is_latest ? '<span class="status-tag status-latest">الأحدث</span>' : ''}
                ${v.build_number ? `<span class="meta-sep">·</span><span class="tabular">Build ${escapeHTML(v.build_number)}</span>` : ''}
                <span class="meta-sep">·</span>
                <span class="tabular">${escapeHTML(formatFileSize(v.file_size_bytes))}</span>
              </div>
            </div>
          </div>
          <div class="item-actions">
            ${parent ? `<button type="button" class="btn btn-secondary btn-sm" data-overview-app-versions="${escapeHTML(parent.id)}">فتح</button>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }
}

function renderCategorySelects() {
  const currentAppCat = els.appCategoryId.value;
  const currentFilterCat = els.appsCategoryFilter.value || 'all';

  if (state.categories.length) {
    els.appCategoryId.innerHTML = state.categories
      .map((c) => `<option value="${escapeHTML(c.id)}">${escapeHTML(c.name)}</option>`)
      .join('');
    if (currentAppCat && state.categories.some((c) => String(c.id) === String(currentAppCat))) {
      els.appCategoryId.value = currentAppCat;
    }
  } else {
    els.appCategoryId.innerHTML = '<option value="">أضف تصنيفاً أولاً</option>';
  }

  els.appsCategoryFilter.innerHTML = [
    '<option value="all">كل التصنيفات</option>',
    ...state.categories.map((c) => `<option value="${escapeHTML(c.id)}">${escapeHTML(c.name)}</option>`)
  ].join('');

  if (currentFilterCat === 'all' || state.categories.some((c) => String(c.id) === String(currentFilterCat))) {
    els.appsCategoryFilter.value = currentFilterCat;
  }
}

function renderAppsList() {
  const query = els.appsSearchInput.value.trim().toLowerCase();
  const statusFilter = els.appsStatusFilter.value;
  const categoryFilter = els.appsCategoryFilter.value;
  const catMap = new Map(state.categories.map((c) => [String(c.id), c]));

  const filtered = state.apps.filter((a) => {
    const matchesStatus = statusFilter === 'all' || a.status === statusFilter;
    const matchesCategory = categoryFilter === 'all' || String(a.category_id) === String(categoryFilter);
    const cat = catMap.get(String(a.category_id));
    const text = [
      a.name,
      a.name_en,
      a.slug,
      a.short_description,
      a.platform,
      cat ? cat.name : ''
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return matchesStatus && matchesCategory && text.includes(query);
  });

  els.appsCountBadge.textContent = `${filtered.length} تطبيق`;

  if (!filtered.length) {
    els.appsListContainer.innerHTML = '<div class="empty-box">لا توجد تطبيقات مطابقة لمعايير التصفية الحالية.</div>';
    return;
  }

  const statusLabels = {
    published: { text: 'منشور', cls: 'status-published' },
    draft: { text: 'مسودة', cls: 'status-draft' },
    archived: { text: 'مؤرشف', cls: 'status-archived' }
  };

  const cardsHtml = filtered
    .map((a) => {
      const cat = catMap.get(String(a.category_id));
      const st = statusLabels[a.status] || { text: a.status, cls: '' };
      const appVersionsCount = state.versions.filter((v) => String(v.app_id) === String(a.id)).length;
      const latestVer = state.versions.find(
        (v) => String(v.app_id) === String(a.id) && v.is_published === true && v.is_latest === true
      );
      const platformLabel = PLATFORM_LABELS[normalizePlatform(a.platform)] || a.platform || 'Android';
      const isPublished = a.status === 'published';
      const cardSummary = [cat ? cat.name : '', a.short_description || ''].filter(Boolean).join(' · ');

      return `
        <article class="item-row app-card-row">
          <div class="item-main">
            <div class="app-card-top">
              <div class="app-card-head-row">
                <div class="item-icon" role="button" tabindex="0" data-app-details="${escapeHTML(a.id)}" title="عرض تفاصيل ${escapeHTML(a.name)}">${renderIconMarkup(a.icon_url, (cat && cat.icon) || 'smartphone', a.name)}</div>
                <button
                  type="button"
                  class="app-card-star ${a.featured ? 'is-active' : ''}"
                  data-app-featured-toggle="${escapeHTML(a.id)}"
                  title="${a.featured ? 'إلغاء التمييز' : 'تمييز التطبيق'}"
                  aria-label="${a.featured ? 'إلغاء التمييز' : 'تمييز التطبيق'}"
                  aria-pressed="${a.featured ? 'true' : 'false'}"
                >${lucideIcon('star', { size: 16, fill: a.featured ? 'currentColor' : 'none' })}</button>
              </div>
              <div class="app-card-head-info" role="button" tabindex="0" data-app-details="${escapeHTML(a.id)}">
                <div class="item-title" title="${escapeHTML(a.name)}">${escapeHTML(a.name)}</div>
                ${a.slug ? `<div class="item-sub ltr-text">${escapeHTML(a.slug)}</div>` : ''}
              </div>
            </div>
            <div class="app-card-middle">
              <div class="item-meta">
                <span class="status-tag ${st.cls}">${escapeHTML(st.text)}</span>
                <span class="status-tag status-platform">${escapeHTML(platformLabel)}</span>
                ${
                  latestVer
                    ? `<span class="status-tag status-latest tabular ltr-text">v${escapeHTML(latestVer.version)}</span>`
                    : `<span class="status-tag status-neutral tabular">${appVersionsCount} إصدار</span>`
                }
              </div>
              ${
                cardSummary
                  ? `<div class="app-card-summary" title="${escapeHTML(cardSummary)}">${escapeHTML(cardSummary)}</div>`
                  : ''
              }
            </div>
          </div>
          <div class="item-actions app-card-actions">
            <button
              type="button"
              class="btn app-card-manage-btn"
              data-app-manage="${escapeHTML(a.id)}"
              aria-haspopup="dialog"
              aria-label="إدارة ${escapeHTML(a.name)}"
            >
              ${lucideIcon('sliders-horizontal', { size: 15 })}
              <span>إدارة</span>
              ${lucideIcon('chevron-left', { size: 14, className: 'app-card-manage-chevron' })}
            </button>
            <div class="app-card-inline-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-app-edit="${escapeHTML(a.id)}">
                ${lucideIcon('pencil', { size: 14 })}
                <span>تعديل</span>
              </button>
              <button type="button" class="btn btn-secondary btn-sm" data-app-versions="${escapeHTML(a.id)}">
                ${lucideIcon('package', { size: 14 })}
                <span>الإصدارات</span>
              </button>
              ${
                !isPublished
                  ? `<button type="button" class="btn btn-success btn-sm" data-app-status="published" data-app-id="${escapeHTML(a.id)}" title="نشر التطبيق">${lucideIcon('check', { size: 14 })}<span>نشر</span></button>`
                  : `<button type="button" class="btn btn-secondary btn-sm" data-app-status="draft" data-app-id="${escapeHTML(a.id)}" title="تحويل إلى مسودة">${lucideIcon('archive', { size: 14 })}<span>مسودة</span></button>`
              }
              <button type="button" class="btn btn-secondary btn-sm" data-app-details="${escapeHTML(a.id)}" title="تفاصيل التطبيق">
                ${lucideIcon('eye', { size: 14 })}
                <span>عرض</span>
              </button>
              <button type="button" class="btn btn-danger btn-sm" data-app-delete="${escapeHTML(a.id)}" title="حذف التطبيق">
                ${lucideIcon('trash-2', { size: 14 })}
                <span>حذف</span>
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  const tableRowsHtml = filtered
    .map((a) => {
      const cat = catMap.get(String(a.category_id));
      const st = statusLabels[a.status] || { text: a.status, cls: '' };
      const appVersionsCount = state.versions.filter((v) => String(v.app_id) === String(a.id)).length;
      const latestVer = state.versions.find(
        (v) => String(v.app_id) === String(a.id) && v.is_published === true && v.is_latest === true
      );
      const platformLabel = PLATFORM_LABELS[normalizePlatform(a.platform)] || a.platform || 'Android';
      const isPublished = a.status === 'published';
      const subParts = [a.slug, cat ? cat.name : ''].filter(Boolean).join(' · ');

      return `
        <tr>
          <td>
            <div class="table-app-cell">
              <div class="table-app-icon" role="button" tabindex="0" data-app-details="${escapeHTML(a.id)}" title="عرض تفاصيل ${escapeHTML(a.name)}">${renderIconMarkup(a.icon_url, (cat && cat.icon) || 'smartphone', a.name)}</div>
              <div style="min-width:0">
                <div class="table-app-title" role="button" tabindex="0" data-app-details="${escapeHTML(a.id)}">${escapeHTML(a.name)}</div>
                ${subParts ? `<div class="table-app-sub">${escapeHTML(subParts)}</div>` : ''}
              </div>
            </div>
          </td>
          <td style="white-space:nowrap"><span class="status-tag status-platform">${escapeHTML(platformLabel)}</span></td>
          <td style="white-space:nowrap"><span class="status-tag ${st.cls}">${escapeHTML(st.text)}</span></td>
          <td style="white-space:nowrap">
            ${
              latestVer
                ? `<span class="status-tag status-latest tabular ltr-text">v${escapeHTML(latestVer.version)}</span>`
                : `<span class="tabular" style="color:var(--muted)">${appVersionsCount} إصدار</span>`
            }
          </td>
          <td>
            <button
              type="button"
              class="app-card-star table-star-btn ${a.featured ? 'is-active' : ''}"
              data-app-featured-toggle="${escapeHTML(a.id)}"
              title="${a.featured ? 'إلغاء التمييز' : 'تمييز التطبيق'}"
              aria-label="${a.featured ? 'إلغاء التمييز' : 'تمييز التطبيق'}"
              aria-pressed="${a.featured ? 'true' : 'false'}"
            >${lucideIcon('star', { size: 14, fill: a.featured ? 'currentColor' : 'none' })}</button>
          </td>
          <td style="text-align:end">
            <div class="table-row-actions">
              <button type="button" class="btn btn-secondary btn-sm table-icon-btn" data-app-edit="${escapeHTML(a.id)}" title="تعديل ${escapeHTML(a.name)}" aria-label="تعديل ${escapeHTML(a.name)}">${lucideIcon('pencil', { size: 14 })}</button>
              <button type="button" class="btn btn-secondary btn-sm table-icon-btn" data-app-versions="${escapeHTML(a.id)}" title="إدارة الإصدارات" aria-label="إدارة الإصدارات">${lucideIcon('package', { size: 14 })}</button>
              ${
                !isPublished
                  ? `<button type="button" class="btn btn-success btn-sm table-icon-btn" data-app-status="published" data-app-id="${escapeHTML(a.id)}" title="نشر التطبيق" aria-label="نشر التطبيق">${lucideIcon('check', { size: 14 })}</button>`
                  : `<button type="button" class="btn btn-secondary btn-sm table-icon-btn" data-app-status="draft" data-app-id="${escapeHTML(a.id)}" title="تحويل إلى مسودة" aria-label="تحويل إلى مسودة">${lucideIcon('archive', { size: 14 })}</button>`
              }
              <button type="button" class="btn btn-danger btn-sm table-icon-btn" data-app-delete="${escapeHTML(a.id)}" title="حذف التطبيق" aria-label="حذف التطبيق">${lucideIcon('trash-2', { size: 14 })}</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  els.appsListContainer.innerHTML = `
    <div class="admin-cards-host">${cardsHtml}</div>
    <div class="admin-table-desktop">
      <div class="admin-table-wrap">
        <table class="admin-data-table">
          <thead>
            <tr>
              <th>التطبيق</th>
              <th>المنصة</th>
              <th>الحالة</th>
              <th>الإصدار</th>
              <th>مميز</th>
              <th style="text-align:end">الإجراءات</th>
            </tr>
          </thead>
          <tbody>${tableRowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}

function openAppActionsMenu(appId) {
  if (!els.appActionsDialog || !els.appActionsBody || !els.appActionsAppHeader) return;
  const app = state.apps.find((a) => String(a.id) === String(appId));
  if (!app) return;

  const catMap = new Map(state.categories.map((c) => [String(c.id), c]));
  const cat = catMap.get(String(app.category_id));
  const statusLabels = {
    published: { text: 'منشور', cls: 'status-published' },
    draft: { text: 'مسودة', cls: 'status-draft' },
    archived: { text: 'مؤرشف', cls: 'status-archived' }
  };
  const st = statusLabels[app.status] || { text: app.status, cls: '' };
  const appVersionsCount = state.versions.filter((v) => String(v.app_id) === String(app.id)).length;
  const latestVer = state.versions.find(
    (v) => String(v.app_id) === String(app.id) && v.is_published === true && v.is_latest === true
  );
  const platformLabel = PLATFORM_LABELS[normalizePlatform(app.platform)] || app.platform || 'Android';
  const isPublished = app.status === 'published';
  const nextStatus = isPublished ? 'draft' : 'published';
  const nextStatusTitle = isPublished ? 'تحويل إلى مسودة' : 'نشر التطبيق';
  const nextStatusSub = isPublished
    ? 'إخفاء التطبيق مؤقتاً من الواجهة العامة'
    : 'إتاحة التطبيق للزوار في المتجر العام';

  els.appActionsAppHeader.innerHTML = `
    <div class="app-actions-app-icon">${renderIconMarkup(app.icon_url, (cat && cat.icon) || 'smartphone', app.name)}</div>
    <div class="app-actions-app-info">
      <h3 id="appActionsTitle">${escapeHTML(app.name)}</h3>
      <div class="app-actions-app-meta">
        <span class="status-tag ${st.cls}">${escapeHTML(st.text)}</span>
        <span class="status-tag status-platform">${escapeHTML(platformLabel)}</span>
        ${latestVer ? `<span class="status-tag status-latest tabular ltr-text">v${escapeHTML(latestVer.version)}</span>` : ''}
      </div>
    </div>
  `;

  els.appActionsBody.innerHTML = `
    <div class="app-actions-menu-list" role="menu">
      <button type="button" class="app-action-menu-item" role="menuitem" data-menu-edit="${escapeHTML(app.id)}">
        <span class="app-action-menu-icon">${lucideIcon('pencil', { size: 17 })}</span>
        <span class="app-action-menu-copy">
          <strong>تعديل التطبيق</strong>
          <small>تحديث الاسم والوصف والأيقونة والبيانات</small>
        </span>
        <span class="app-action-menu-arrow">${lucideIcon('chevron-left', { size: 16 })}</span>
      </button>

      <button type="button" class="app-action-menu-item" role="menuitem" data-menu-versions="${escapeHTML(app.id)}">
        <span class="app-action-menu-icon">${lucideIcon('package', { size: 17 })}</span>
        <span class="app-action-menu-copy">
          <strong>إدارة الإصدارات</strong>
          <small class="tabular">${appVersionsCount} إصدار مسجل لهذا التطبيق</small>
        </span>
        <span class="app-action-menu-arrow">${lucideIcon('chevron-left', { size: 16 })}</span>
      </button>

      <button type="button" class="app-action-menu-item" role="menuitem" data-menu-details="${escapeHTML(app.id)}">
        <span class="app-action-menu-icon">${lucideIcon('eye', { size: 17 })}</span>
        <span class="app-action-menu-copy">
          <strong>معاينة التطبيق</strong>
          <small>عرض البطاقة الكاملة والروابط والبيانات</small>
        </span>
        <span class="app-action-menu-arrow">${lucideIcon('chevron-left', { size: 16 })}</span>
      </button>

      <button type="button" class="app-action-menu-item ${!isPublished ? 'is-publish' : ''}" role="menuitem" data-menu-status="${escapeHTML(nextStatus)}" data-app-id="${escapeHTML(app.id)}">
        <span class="app-action-menu-icon">${lucideIcon(isPublished ? 'archive' : 'check', { size: 17 })}</span>
        <span class="app-action-menu-copy">
          <strong>تغيير حالة النشر · ${escapeHTML(nextStatusTitle)}</strong>
          <small>${escapeHTML(nextStatusSub)}</small>
        </span>
        <span class="app-action-menu-arrow">${lucideIcon('chevron-left', { size: 16 })}</span>
      </button>

      <button type="button" class="app-action-menu-item is-danger" role="menuitem" data-menu-delete="${escapeHTML(app.id)}">
        <span class="app-action-menu-icon">${lucideIcon('trash-2', { size: 17 })}</span>
        <span class="app-action-menu-copy">
          <strong>حذف التطبيق</strong>
          <small>حذف نهائي أو أرشفة لحفظ السجلات</small>
        </span>
        <span class="app-action-menu-arrow">${lucideIcon('chevron-left', { size: 16 })}</span>
      </button>
    </div>
  `;

  els.appActionsDialog.showModal();
}

function openAppDetailsModal(appId) {
  if (!els.adminAppDetailsDialog || !els.appDetailsBody) return;
  const app = state.apps.find((a) => String(a.id) === String(appId));
  if (!app) return;

  const catMap = new Map(state.categories.map((c) => [String(c.id), c]));
  const cat = catMap.get(String(app.category_id));
  const statusLabels = {
    published: { text: 'منشور', cls: 'status-published' },
    draft: { text: 'مسودة', cls: 'status-draft' },
    archived: { text: 'مؤرشف', cls: 'status-archived' }
  };
  const st = statusLabels[app.status] || { text: app.status, cls: '' };
  const appVersions = state.versions.filter((v) => String(v.app_id) === String(app.id));
  const latestVer =
    appVersions.find((v) => v.is_published === true && v.is_latest === true) ||
    appVersions.find((v) => v.is_published === true) ||
    appVersions[0] ||
    null;
  const screenshotsCount = Array.isArray(app.screenshots) ? app.screenshots.length : 0;
  const platformLabel = PLATFORM_LABELS[normalizePlatform(app.platform)] || app.platform || 'Android';
  const publicStoreUrl = app.status === 'published' && app.slug ? `/apps/${encodeURIComponent(app.slug)}` : '';

  if (els.appDetailsTitle) {
    els.appDetailsTitle.textContent = app.name;
  }

  els.appDetailsBody.innerHTML = `
    <div class="app-details-hero">
      <div class="app-details-icon">${renderIconMarkup(app.icon_url, (cat && cat.icon) || 'smartphone', app.name)}</div>
      <div style="min-width:0;flex:1">
        <div style="font-size:16px;font-weight:800;color:var(--text);overflow-wrap:anywhere">${escapeHTML(app.name)}</div>
        ${app.name_en ? `<div class="ltr-text" style="font-size:12.5px;color:var(--muted)">${escapeHTML(app.name_en)}</div>` : ''}
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:6px">
          <span class="status-tag ${st.cls}">${escapeHTML(st.text)}</span>
          ${app.featured ? '<span class="status-tag" style="background:var(--gold-soft);color:var(--gold)">★ مميز</span>' : ''}
          ${latestVer ? `<span class="status-tag status-latest ltr-text tabular">v${escapeHTML(latestVer.version)}</span>` : ''}
        </div>
      </div>
    </div>

    <div class="app-details-meta-grid">
      <div class="app-details-meta-box">
        <span>التصنيف</span>
        <strong>${escapeHTML(cat ? cat.name : 'غير مصنف')}</strong>
      </div>
      <div class="app-details-meta-box">
        <span>المنصة</span>
        <strong>${escapeHTML(platformLabel)}</strong>
      </div>
      <div class="app-details-meta-box">
        <span>المعرف (Slug)</span>
        <strong class="ltr-text">${escapeHTML(app.slug || '—')}</strong>
      </div>
      <div class="app-details-meta-box">
        <span>الإصدارات والصور</span>
        <strong class="tabular">${appVersions.length} إصدار · ${screenshotsCount} صورة</strong>
      </div>
    </div>

    ${
      app.short_description || app.description
        ? `<div class="app-details-desc-box">
            ${app.short_description ? `<div style="font-weight:700;color:var(--text);margin-bottom:4px">${escapeHTML(app.short_description)}</div>` : ''}
            ${app.description ? `<div>${escapeHTML(app.description)}</div>` : ''}
          </div>`
        : ''
    }

    <div class="app-details-dialog-actions">
      <button type="button" class="btn btn-primary btn-sm" data-details-edit="${escapeHTML(app.id)}">
        ${lucideIcon('pencil', { size: 15 })}
        <span>تعديل التطبيق</span>
      </button>
      <button type="button" class="btn btn-secondary btn-sm" data-details-versions="${escapeHTML(app.id)}">
        ${lucideIcon('package', { size: 15 })}
        <span>إدارة الإصدارات</span>
      </button>
      <button type="button" class="btn ${app.featured ? 'btn-gold' : 'btn-secondary'} btn-sm" data-details-featured="${escapeHTML(app.id)}">
        ${lucideIcon('star', { size: 15 })}
        <span>${app.featured ? 'إلغاء التمييز' : 'تمييز التطبيق'}</span>
      </button>
      ${
        app.status !== 'published'
          ? `<button type="button" class="btn btn-success btn-sm" data-details-status="published" data-app-id="${escapeHTML(app.id)}">${lucideIcon('check', { size: 15 })}<span>نشر التطبيق</span></button>`
          : `<button type="button" class="btn btn-secondary btn-sm" data-details-status="draft" data-app-id="${escapeHTML(app.id)}">${lucideIcon('archive', { size: 15 })}<span>تحويل لمسودة</span></button>`
      }
      ${
        app.status !== 'archived'
          ? `<button type="button" class="btn btn-secondary btn-sm" data-details-status="archived" data-app-id="${escapeHTML(app.id)}">${lucideIcon('archive', { size: 15 })}<span>أرشفة</span></button>`
          : ''
      }
      ${
        publicStoreUrl
          ? `<a class="btn btn-secondary btn-sm" href="${escapeHTML(publicStoreUrl)}" target="_blank" rel="noopener noreferrer">${lucideIcon('external-link', { size: 15 })}<span>فتح في المتجر</span></a>`
          : ''
      }
      <button type="button" class="btn btn-danger btn-sm" data-details-delete="${escapeHTML(app.id)}">
        ${lucideIcon('trash-2', { size: 15 })}
        <span>حذف التطبيق</span>
      </button>
    </div>
  `;

  els.adminAppDetailsDialog.showModal();
}

function renderCategoriesList() {
  els.categoriesCountBadge.textContent = `${state.categories.length} تصنيف`;

  if (!state.categories.length) {
    els.categoriesListContainer.innerHTML = '<div class="empty-box">لا توجد تصنيفات مضافة بعد.</div>';
    return;
  }

  const cardsHtml = state.categories
    .map((c) => {
      const catApps = state.apps.filter((a) => String(a.category_id) === String(c.id));
      const linkedApps = catApps.length;
      const publishedApps = catApps.filter((a) => a.status === 'published').length;
      const isPublicInSitemap = publishedApps > 0;
      const catHref = c.slug ? `/category/${encodeURIComponent(c.slug)}` : '';
      return `
        <article class="item-row">
          <div class="item-main">
            <div class="item-icon">${lucideIcon(resolveCategoryIcon(c.icon, c), { size: 22 })}</div>
            <div>
              <div class="item-title">
                <span>${escapeHTML(c.name)}</span>
                <span class="status-tag ${isPublicInSitemap ? 'sitemap-tag-public' : 'sitemap-tag-hidden'}">
                  ${isPublicInSitemap ? 'ظاهر في المتجر و Sitemap' : 'مخفي حتى نشر تطبيق'}
                </span>
              </div>
              <div class="item-sub">${escapeHTML([c.name_en, c.slug].filter(Boolean).join(' · '))}</div>
              ${c.description ? `<div class="item-sub" style="margin-top:4px">${escapeHTML(c.description)}</div>` : ''}
              <div class="item-meta">
                <span class="tabular">الترتيب ${escapeHTML(c.sort_order ?? 0)}</span>
                <span class="meta-sep">·</span>
                <span class="tabular">${linkedApps} إجمالي</span>
                <span class="meta-sep">·</span>
                <span class="tabular">${publishedApps} منشور</span>
              </div>
            </div>
          </div>
          <div class="item-actions">
            ${isPublicInSitemap && catHref ? `<a class="btn btn-secondary btn-sm" href="${escapeHTML(catHref)}" target="_blank" rel="noopener noreferrer">معاينة</a>` : ''}
            <button type="button" class="btn btn-secondary btn-sm" data-cat-move="-1" data-cat-id="${escapeHTML(c.id)}" title="تقديم">↑</button>
            <button type="button" class="btn btn-secondary btn-sm" data-cat-move="1" data-cat-id="${escapeHTML(c.id)}" title="تأخير">↓</button>
            <button type="button" class="btn btn-secondary btn-sm" data-cat-edit="${escapeHTML(c.id)}">تعديل</button>
            <button type="button" class="btn btn-danger btn-sm" data-cat-delete="${escapeHTML(c.id)}">حذف</button>
          </div>
        </article>
      `;
    })
    .join('');

  const tableRowsHtml = state.categories
    .map((c) => {
      const catApps = state.apps.filter((a) => String(a.category_id) === String(c.id));
      const linkedApps = catApps.length;
      const publishedApps = catApps.filter((a) => a.status === 'published').length;
      const isPublicInSitemap = publishedApps > 0;
      const catHref = c.slug ? `/category/${encodeURIComponent(c.slug)}` : '';
      return `
        <tr>
          <td>
            <div class="table-app-cell">
              <div class="table-app-icon">${lucideIcon(resolveCategoryIcon(c.icon, c), { size: 22 })}</div>
              <div style="min-width:0">
                <div class="table-app-title">${escapeHTML(c.name)}</div>
                <div class="table-app-sub ltr-text">${escapeHTML([c.name_en, c.slug].filter(Boolean).join(' · '))}</div>
              </div>
            </div>
          </td>
          <td style="white-space:nowrap">
            <span class="status-tag ${isPublicInSitemap ? 'sitemap-tag-public' : 'sitemap-tag-hidden'}">
              ${isPublicInSitemap ? 'ظاهر' : 'مخفي'}
            </span>
          </td>
          <td class="tabular" style="white-space:nowrap">${escapeHTML(c.sort_order ?? 0)}</td>
          <td class="tabular" style="white-space:nowrap">${linkedApps} · ${publishedApps} منشور</td>
          <td style="text-align:end">
            <div class="table-row-actions">
              ${isPublicInSitemap && catHref ? `<a class="btn btn-secondary btn-sm table-icon-btn" href="${escapeHTML(catHref)}" target="_blank" rel="noopener noreferrer" title="معاينة التصنيف" aria-label="معاينة التصنيف">${lucideIcon('external-link', { size: 14 })}</a>` : ''}
              <button type="button" class="btn btn-secondary btn-sm table-icon-btn" data-cat-move="-1" data-cat-id="${escapeHTML(c.id)}" title="تقديم" aria-label="تقديم">↑</button>
              <button type="button" class="btn btn-secondary btn-sm table-icon-btn" data-cat-move="1" data-cat-id="${escapeHTML(c.id)}" title="تأخير" aria-label="تأخير">↓</button>
              <button type="button" class="btn btn-secondary btn-sm table-icon-btn" data-cat-edit="${escapeHTML(c.id)}" title="تعديل ${escapeHTML(c.name)}" aria-label="تعديل ${escapeHTML(c.name)}">${lucideIcon('pencil', { size: 14 })}</button>
              <button type="button" class="btn btn-danger btn-sm table-icon-btn" data-cat-delete="${escapeHTML(c.id)}" title="حذف ${escapeHTML(c.name)}" aria-label="حذف ${escapeHTML(c.name)}">${lucideIcon('trash-2', { size: 14 })}</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  els.categoriesListContainer.innerHTML = `
    <div class="admin-cards-host">${cardsHtml}</div>
    <div class="admin-table-desktop">
      <div class="admin-table-wrap">
        <table class="admin-data-table">
          <thead>
            <tr>
              <th>التصنيف</th>
              <th>الظهور</th>
              <th>الترتيب</th>
              <th>التطبيقات</th>
              <th style="text-align:end">الإجراءات</th>
            </tr>
          </thead>
          <tbody>${tableRowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}

function renderVersionAppSelects() {
  if (!state.apps.length) {
    els.verAppId.innerHTML = '<option value="">لا توجد تطبيقات — أضف تطبيقاً أولاً</option>';
    els.versionAppSelect.innerHTML = '<option value="">لا توجد تطبيقات</option>';
    return;
  }

  const optionsHtml = [
    '<option value="">-- اختر التطبيق الأساسي --</option>',
    ...state.apps.map((a) => `<option value="${escapeHTML(a.id)}">${escapeHTML(a.name)} (${escapeHTML(a.slug)})</option>`)
  ].join('');

  els.verAppId.innerHTML = optionsHtml;
  els.versionAppSelect.innerHTML = optionsHtml;

  if (state.selectedVersionAppId && state.apps.some((a) => String(a.id) === String(state.selectedVersionAppId))) {
    els.versionAppSelect.value = state.selectedVersionAppId;
    if (!els.versionEditId.value) {
      els.verAppId.value = state.selectedVersionAppId;
    }
  } else {
    els.versionAppSelect.value = '';
    if (!els.versionEditId.value) {
      els.verAppId.value = '';
    }
  }
}

function getSelectedVersionTargetApp() {
  const targetId = els.verAppId.value || state.selectedVersionAppId;
  if (!targetId) return null;
  return state.apps.find((a) => String(a.id) === String(targetId)) || null;
}

function updateVersionUploadState() {
  const app = getSelectedVersionTargetApp();
  const catMap = new Map(state.categories.map((c) => [String(c.id), c]));
  const hasApps = state.apps.length > 0;
  const canUseForm = Boolean(app);

  if (app) {
    const cat = catMap.get(String(app.category_id));
    const statusText = app.status === 'published' ? 'منشور' : app.status === 'draft' ? 'مسودة' : 'مؤرشف';
    els.selectedAppBannerIcon.innerHTML = renderIconMarkup(app.icon_url, (cat && cat.icon) || 'smartphone', app.name);
    els.selectedAppBannerName.textContent = app.name;
    els.selectedAppBannerMeta.textContent = [
      app.name_en,
      app.slug,
      PLATFORM_LABELS[normalizePlatform(app.platform)] || app.platform,
      `الحالة: ${statusText}`
    ].filter(Boolean).join(' · ');
    els.apkTargetAppText.textContent = `الرفع إلى: ${app.name} (${app.slug})`;
    const appBuilds = state.versions
      .filter((v) => String(v.app_id) === String(app.id))
      .map((v) => parsePositiveInteger(v.build_number))
      .filter((n) => n !== null);
    const maxBuild = appBuilds.length ? Math.max(...appBuilds) : 0;
    els.verBuildNumberHint.textContent = maxBuild > 0
      ? `إلزامي: رقم صحيح موجب وفريد لهذا التطبيق (أعلى رقم بناء مسجل: ${maxBuild}).`
      : 'إلزامي: رقم صحيح موجب وفريد لهذا التطبيق (مثال: 1، 2، 3).';
    showAlert(els.apkNoAppNotice, '');
  } else {
    els.selectedAppBannerIcon.innerHTML = lucideIcon('smartphone', { size: 24 });
    els.selectedAppBannerName.textContent = hasApps ? 'لم يتم اختيار تطبيق' : 'لا توجد تطبيقات مضافة بعد';
    els.selectedAppBannerMeta.textContent = hasApps
      ? 'اختر التطبيق الأساسي من القائمة لتفعيل إضافة الإصدار ورفع APK'
      : 'انتقل إلى قسم التطبيقات لإضافة أول تطبيق قبل رفع الحزم';
    els.apkTargetAppText.textContent = 'بانتظار اختيار التطبيق';
    els.verBuildNumberHint.textContent = 'إلزامي: رقم صحيح موجب وفريد لهذا التطبيق (مثال: 1، 2، 3).';
    showAlert(
      els.apkNoAppNotice,
      hasApps
        ? 'تم تعطيل حقول إضافة الإصدار ورفع ملف APK مؤقتاً حتى تختار التطبيق الأساسي من القائمة.'
        : 'لا توجد تطبيقات في النظام بعد. أضف تطبيقاً أولاً من قسم "التطبيقات" لتفعيل رفع APK وإضافة الإصدارات.',
      'warning'
    );
  }

  els.apkUploadBox.classList.toggle('is-disabled', !canUseForm);
  const fieldsToToggle = [
    els.verNumber,
    els.verBuildNumber,
    els.verMinAndroid,
    els.verFileSize,
    els.apkFileInput,
    els.verDownloadUrl,
    els.verReleaseNotes
  ];
  fieldsToToggle.forEach((field) => {
    field.disabled = !canUseForm;
  });

  els.apkUploadBtn.disabled = !canUseForm || state.isUploading;
  els.apkRetryBtn.disabled = !canUseForm || state.isUploading;
  els.verSaveBtn.disabled = !canUseForm || state.isUploading;
}

function renderVersionsList() {
  const appId = els.versionAppSelect.value || state.selectedVersionAppId;
  const filtered = state.versions.filter((v) => String(v.app_id) === String(appId));

  els.versionsCountBadge.textContent = `${filtered.length} إصدار`;

  if (!state.apps.length) {
    els.versionsListContainer.innerHTML = '<div class="empty-box">أضف تطبيقاً أولاً لإدارة إصداراته.</div>';
    return;
  }

  if (!appId) {
    els.versionsListContainer.innerHTML = '<div class="empty-box">اختر التطبيق من الأعلى لعرض إصداراته وإدارتها.</div>';
    return;
  }

  if (!filtered.length) {
    els.versionsListContainer.innerHTML = '<div class="empty-box">لا توجد إصدارات مسجلة لهذا التطبيق بعد.</div>';
    return;
  }

  const cardsHtml = filtered
    .map((v) => {
      const dlHref = safeURL(v.download_url);
      const createdDate = formatDateShort(v.published_at || v.created_at);
      return `
        <article class="item-row">
          <div class="item-main">
            <div class="item-icon">${lucideIcon('package', { size: 22 })}</div>
            <div style="min-width:0;flex:1">
              <div class="item-title">
                <span>الإصدار</span>
                <span class="tabular ltr-text">${escapeHTML(v.version)}</span>
                <span class="status-tag ${v.is_published ? 'status-published' : 'status-draft'}">
                  ${v.is_published ? 'منشور' : 'مسودة'}
                </span>
                ${v.is_latest ? '<span class="status-tag status-latest">الأحدث (is_latest)</span>' : ''}
              </div>
              <div class="item-sub">${escapeHTML(v.release_notes || 'بدون ملاحظات إصدار')}</div>
              <div class="item-meta">
                ${v.build_number ? `<span class="tabular">Build ${escapeHTML(v.build_number)}</span><span class="meta-sep">·</span>` : ''}
                ${v.min_android_version ? `<span class="ltr-text">Android ${escapeHTML(v.min_android_version)}</span><span class="meta-sep">·</span>` : ''}
                <span class="tabular">الحجم: ${escapeHTML(formatFileSize(v.file_size_bytes))}</span>
                ${createdDate ? `<span class="meta-sep">·</span><span class="tabular">${escapeHTML(createdDate)}</span>` : ''}
              </div>
              ${dlHref ? `<div class="item-sub ltr-text" style="margin-top:4px;word-break:break-all;color:var(--accent)">${escapeHTML(dlHref)}</div>` : ''}
            </div>
          </div>
          <div class="item-actions">
            ${dlHref ? `<a class="btn btn-secondary btn-sm" href="${escapeHTML(dlHref)}" target="_blank" rel="noopener noreferrer">رابط APK</a>` : ''}
            <button type="button" class="btn btn-secondary btn-sm" data-ver-edit="${escapeHTML(v.id)}">تعديل</button>
            ${
              !v.is_published || !v.is_latest
                ? `<button type="button" class="btn btn-success btn-sm" data-ver-publish="${escapeHTML(v.id)}">نشر وتعيين كأحدث</button>`
                : ''
            }
            ${
              v.is_published
                ? `<button type="button" class="btn btn-secondary btn-sm" data-ver-unpublish="${escapeHTML(v.id)}">إلغاء النشر</button>`
                : ''
            }
            <button type="button" class="btn btn-danger btn-sm" data-ver-delete="${escapeHTML(v.id)}">حذف</button>
          </div>
        </article>
      `;
    })
    .join('');

  const tableRowsHtml = filtered
    .map((v) => {
      const dlHref = safeURL(v.download_url);
      const createdDate = formatDateShort(v.published_at || v.created_at);
      const subMeta = [
        v.build_number ? `Build ${v.build_number}` : '',
        createdDate || ''
      ].filter(Boolean).join(' · ');
      return `
        <tr>
          <td style="white-space:nowrap">
            <div style="font-weight:700" class="tabular ltr-text">v${escapeHTML(v.version)}</div>
            ${subMeta ? `<div class="table-app-sub tabular">${escapeHTML(subMeta)}</div>` : ''}
          </td>
          <td style="white-space:nowrap">
            <span class="status-tag ${v.is_published ? 'status-published' : 'status-draft'}">${v.is_published ? 'منشور' : 'مسودة'}</span>
            ${v.is_latest ? '<span class="status-tag status-latest" style="margin-inline-start:4px">الأحدث</span>' : ''}
          </td>
          <td class="tabular" style="white-space:nowrap">${escapeHTML(formatFileSize(v.file_size_bytes))}</td>
          <td style="max-width:105px"><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--text-2)" title="${escapeHTML(v.release_notes || '')}">${escapeHTML(v.release_notes || '—')}</div></td>
          <td style="text-align:end">
            <div class="table-row-actions">
              ${dlHref ? `<a class="btn btn-secondary btn-sm table-icon-btn" href="${escapeHTML(dlHref)}" target="_blank" rel="noopener noreferrer" title="تنزيل APK" aria-label="تنزيل APK">${lucideIcon('download', { size: 14 })}</a>` : ''}
              <button type="button" class="btn btn-secondary btn-sm table-icon-btn" data-ver-edit="${escapeHTML(v.id)}" title="تعديل الإصدار" aria-label="تعديل الإصدار">${lucideIcon('pencil', { size: 14 })}</button>
              ${
                !v.is_published || !v.is_latest
                  ? `<button type="button" class="btn btn-success btn-sm table-icon-btn" data-ver-publish="${escapeHTML(v.id)}" title="نشر وتعيين كأحدث" aria-label="نشر وتعيين كأحدث">${lucideIcon('check', { size: 14 })}</button>`
                  : ''
              }
              ${
                v.is_published
                  ? `<button type="button" class="btn btn-secondary btn-sm table-icon-btn" data-ver-unpublish="${escapeHTML(v.id)}" title="إلغاء النشر" aria-label="إلغاء النشر">${lucideIcon('archive', { size: 14 })}</button>`
                  : ''
              }
              <button type="button" class="btn btn-danger btn-sm table-icon-btn" data-ver-delete="${escapeHTML(v.id)}" title="حذف الإصدار" aria-label="حذف الإصدار">${lucideIcon('trash-2', { size: 14 })}</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  els.versionsListContainer.innerHTML = `
    <div class="admin-cards-host">${cardsHtml}</div>
    <div class="admin-table-desktop">
      <div class="admin-table-wrap">
        <table class="admin-data-table">
          <thead>
            <tr>
              <th>الإصدار</th>
              <th>الحالة</th>
              <th>الحجم</th>
              <th>الملاحظات</th>
              <th style="text-align:end">الإجراءات</th>
            </tr>
          </thead>
          <tbody>${tableRowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}

function renderUpdatesCenter() {
  if (!els.updatesPendingList || !els.updatesLatestList) return;
  const appMap = new Map(state.apps.map((a) => [String(a.id), a]));
  const catMap = new Map(state.categories.map((c) => [String(c.id), c]));

  const pendingVersions = state.versions.filter((v) => v.is_published !== true);
  if (els.updatesPendingCount) {
    els.updatesPendingCount.textContent = `${pendingVersions.length} معلق`;
  }

  if (!pendingVersions.length) {
    els.updatesPendingList.innerHTML = '<div class="empty-box">لا توجد إصدارات بانتظار النشر حالياً. جميع الإصدارات المسجلة منشورة.</div>';
  } else {
    const pendingCardsHtml = pendingVersions.map((v) => {
      const parent = appMap.get(String(v.app_id));
      const cat = parent ? catMap.get(String(parent.category_id)) : null;
      return `
        <article class="item-row">
          <div class="item-main">
            <div class="item-icon">${renderIconMarkup(parent && parent.icon_url, (cat && cat.icon) || 'package', parent ? parent.name : '')}</div>
            <div style="min-width:0;flex:1">
              <div class="item-title">
                <span>${escapeHTML(parent ? parent.name : 'تطبيق غير معروف')}</span>
                <span class="tabular ltr-text" style="color:var(--blue)">v${escapeHTML(v.version)}</span>
                <span class="status-tag status-draft">مسودة</span>
              </div>
              <div class="item-sub">${escapeHTML(v.release_notes || 'بدون ملاحظات إصدار')}</div>
              <div class="item-meta">
                ${v.build_number ? `<span class="tabular">Build ${escapeHTML(v.build_number)}</span><span class="meta-sep">·</span>` : ''}
                <span class="tabular">${escapeHTML(formatFileSize(v.file_size_bytes))}</span>
              </div>
            </div>
          </div>
          <div class="item-actions">
            <button type="button" class="btn btn-success btn-sm" data-updates-publish="${escapeHTML(v.id)}">نشر وتعيين كأحدث</button>
            <button type="button" class="btn btn-secondary btn-sm" data-updates-edit="${escapeHTML(v.id)}">تعديل</button>
          </div>
        </article>
      `;
    }).join('');

    const pendingRowsHtml = pendingVersions.map((v) => {
      const parent = appMap.get(String(v.app_id));
      const cat = parent ? catMap.get(String(parent.category_id)) : null;
      return `
        <tr>
          <td>
            <div class="table-app-cell">
              <div class="table-app-icon">${renderIconMarkup(parent && parent.icon_url, (cat && cat.icon) || 'package', parent ? parent.name : '')}</div>
              <div>
                <div class="table-app-title">${escapeHTML(parent ? parent.name : 'تطبيق غير معروف')}</div>
                <div class="table-app-sub tabular ltr-text">v${escapeHTML(v.version)}${v.build_number ? ` · Build ${escapeHTML(v.build_number)}` : ''}</div>
              </div>
            </div>
          </td>
          <td class="tabular">${escapeHTML(formatFileSize(v.file_size_bytes))}</td>
          <td style="text-align:end">
            <div class="table-row-actions">
              <button type="button" class="btn btn-success btn-sm" data-updates-publish="${escapeHTML(v.id)}">نشر كأحدث</button>
              <button type="button" class="btn btn-secondary btn-sm" data-updates-edit="${escapeHTML(v.id)}">تعديل</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    els.updatesPendingList.innerHTML = `
      <div class="admin-cards-host">${pendingCardsHtml}</div>
      <div class="admin-table-desktop">
        <div class="admin-table-wrap">
          <table class="admin-data-table">
            <thead>
              <tr>
                <th>التطبيق والإصدار</th>
                <th>الحجم</th>
                <th style="text-align:end">الإجراءات</th>
              </tr>
            </thead>
            <tbody>${pendingRowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  if (els.updatesLatestCount) {
    els.updatesLatestCount.textContent = `${state.apps.length} تطبيق`;
  }

  if (!state.apps.length) {
    els.updatesLatestList.innerHTML = '<div class="empty-box">لا توجد تطبيقات مسجلة بعد.</div>';
    return;
  }

  const latestCardsHtml = state.apps.map((app) => {
    const cat = catMap.get(String(app.category_id));
    const latest = state.versions.find(
      (v) => String(v.app_id) === String(app.id) && v.is_published === true && v.is_latest === true
    ) || state.versions.find((v) => String(v.app_id) === String(app.id) && v.is_published === true);
    const totalVers = state.versions.filter((v) => String(v.app_id) === String(app.id)).length;
    return `
      <article class="item-row">
        <div class="item-main">
          <div class="item-icon">${renderIconMarkup(app.icon_url, (cat && cat.icon) || 'smartphone', app.name)}</div>
          <div style="min-width:0;flex:1">
            <div class="item-title">
              <span>${escapeHTML(app.name)}</span>
              ${
                latest
                  ? `<span class="status-tag status-latest tabular ltr-text">v${escapeHTML(latest.version)}</span>`
                  : '<span class="status-tag status-draft">لا يوجد إصدار منشور</span>'
              }
            </div>
            <div class="item-meta">
              <span>${escapeHTML(PLATFORM_LABELS[normalizePlatform(app.platform)] || app.platform)}</span>
              <span class="meta-sep">·</span>
              <span class="tabular">${totalVers} إصدار</span>
              ${latest && latest.build_number ? `<span class="meta-sep">·</span><span class="tabular">Build ${escapeHTML(latest.build_number)}</span>` : ''}
            </div>
          </div>
        </div>
        <div class="item-actions">
          <button type="button" class="btn btn-primary btn-sm" data-updates-upload="${escapeHTML(app.id)}">رفع تحديث جديد</button>
          <button type="button" class="btn btn-secondary btn-sm" data-overview-app-versions="${escapeHTML(app.id)}">السجل</button>
        </div>
      </article>
    `;
  }).join('');

  const latestRowsHtml = state.apps.map((app) => {
    const cat = catMap.get(String(app.category_id));
    const latest = state.versions.find(
      (v) => String(v.app_id) === String(app.id) && v.is_published === true && v.is_latest === true
    ) || state.versions.find((v) => String(v.app_id) === String(app.id) && v.is_published === true);
    const totalVers = state.versions.filter((v) => String(v.app_id) === String(app.id)).length;
    return `
      <tr>
        <td>
          <div class="table-app-cell">
            <div class="table-app-icon">${renderIconMarkup(app.icon_url, (cat && cat.icon) || 'smartphone', app.name)}</div>
            <div>
              <div class="table-app-title">${escapeHTML(app.name)}</div>
              <div class="table-app-sub">${escapeHTML(PLATFORM_LABELS[normalizePlatform(app.platform)] || app.platform)}</div>
            </div>
          </div>
        </td>
        <td>
          ${
            latest
              ? `<span class="status-tag status-latest tabular ltr-text">v${escapeHTML(latest.version)}</span>`
              : '<span class="status-tag status-draft">لا يوجد</span>'
          }
        </td>
        <td class="tabular">${totalVers} إصدار</td>
        <td style="text-align:end">
          <div class="table-row-actions">
            <button type="button" class="btn btn-primary btn-sm" data-updates-upload="${escapeHTML(app.id)}">رفع تحديث</button>
            <button type="button" class="btn btn-secondary btn-sm" data-overview-app-versions="${escapeHTML(app.id)}">السجل</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  els.updatesLatestList.innerHTML = `
    <div class="admin-cards-host">${latestCardsHtml}</div>
    <div class="admin-table-desktop">
      <div class="admin-table-wrap">
        <table class="admin-data-table">
          <thead>
            <tr>
              <th>التطبيق</th>
              <th>أحدث إصدار</th>
              <th>السجل</th>
              <th style="text-align:end">الإجراءات</th>
            </tr>
          </thead>
          <tbody>${latestRowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}

function updateAppIconPreview() {
  if (state.pendingAppIcon && state.pendingAppIcon.previewUrl) {
    els.appIconPreview.innerHTML = `<img src="${escapeHTML(state.pendingAppIcon.previewUrl)}" alt="معاينة شعار التطبيق المرفوع">`;
    els.appIconCropBtn.classList.toggle('hidden', !state.pendingIconSource || Boolean(state.pendingAppIcon.uploaded));
    els.appIconUploadBtn.classList.toggle('hidden', Boolean(state.pendingAppIcon.uploaded));
    els.appIconRemoveBtn.classList.remove('hidden');
    return;
  }

  const href = safeURL(els.appIconUrl.value);
  els.appIconPreview.innerHTML = renderIconMarkup(href, 'smartphone', 'معاينة الأيقونة');
  els.appIconCropBtn.classList.add('hidden');
  els.appIconUploadBtn.classList.add('hidden');
  els.appIconRemoveBtn.classList.toggle('hidden', !href);
}

function updateDevAvatarPreview() {
  if (!els.devAvatarPreview) return;
  if (state.pendingAvatar && state.pendingAvatar.previewUrl) {
    els.devAvatarPreview.innerHTML = `<img src="${escapeHTML(state.pendingAvatar.previewUrl)}" alt="معاينة الصورة الشخصية">`;
    els.devAvatarCropBtn.classList.toggle('hidden', !state.pendingAvatarSource || Boolean(state.pendingAvatar.uploaded));
    els.devAvatarUploadBtn.classList.toggle('hidden', Boolean(state.pendingAvatar.uploaded));
    els.devAvatarRemoveBtn.classList.remove('hidden');
    return;
  }

  const href = safeURL(els.devAvatarUrl.value);
  els.devAvatarPreview.innerHTML = renderIconMarkup(href, 'NM', 'الصورة الشخصية');
  els.devAvatarCropBtn.classList.add('hidden');
  els.devAvatarUploadBtn.classList.add('hidden');
  els.devAvatarRemoveBtn.classList.toggle('hidden', !href);
}

function syncSocialPlatformSelectOptions() {
  if (!els.socialNewPlatform) return;
  if (!els.socialNewPlatform.options.length) {
    els.socialNewPlatform.innerHTML = SOCIAL_PLATFORMS.map(
      (p) => `<option value="${escapeHTML(p.key)}">${escapeHTML(p.labelAr)}</option>`
    ).join('');
  }
  const key = normalizePlatformKey(els.socialNewPlatform.value || 'github');
  const meta = getSocialPlatformMeta(key);
  if (els.socialNewPlatformIcon) {
    els.socialNewPlatformIcon.innerHTML = renderSocialBrandIcon(key, { size: 17 });
  }
  if (els.socialNewUrl) {
    els.socialNewUrl.placeholder = meta.placeholder || 'https://...';
  }
}

function resetSocialLinkInputBar() {
  state.editingSocialId = null;
  if (els.socialNewUrl) els.socialNewUrl.value = '';
  if (els.socialNewLabel) els.socialNewLabel.value = '';
  if (els.socialAddOrUpdateBtn) els.socialAddOrUpdateBtn.textContent = 'إضافة رابط';
  if (els.socialCancelEditBtn) els.socialCancelEditBtn.classList.add('hidden');
  showAlert(els.socialFormAlert, '');
  syncSocialPlatformSelectOptions();
}

function renderSocialLinksManager() {
  syncSocialPlatformSelectOptions();
  if (!els.socialLinksList) return;

  const list = state.developerSocialLinks || [];
  if (els.socialLinksCountBadge) {
    const activeCount = list.filter((item) => item.enabled !== false).length;
    els.socialLinksCountBadge.textContent = `${activeCount} / ${list.length}`;
  }

  if (!list.length) {
    els.socialLinksList.innerHTML = '<div class="empty-box" style="padding:14px">لم تتم إضافة روابط اجتماعية بعد. اختر منصة من الأعلى وأضف رابطك.</div>';
    return;
  }

  els.socialLinksList.innerHTML = list.map((item, idx) => {
    const meta = getSocialPlatformMeta(item.platform);
    const displayLabel = getSocialDisplayLabel(item, 'ar');
    const isEnabled = item.enabled !== false;
    return `
      <div class="social-admin-row ${isEnabled ? '' : 'is-disabled'}" data-social-id="${escapeHTML(item.id)}">
        <div class="social-admin-main">
          <span class="social-admin-badge">${renderSocialBrandIcon(item.platform, { size: 17 })}</span>
          <div class="social-admin-meta">
            <strong>${escapeHTML(displayLabel)}${item.label ? ` <small style="color:var(--muted);font-weight:500">(${escapeHTML(meta.labelAr)})</small>` : ''}</strong>
            <span class="ltr-text">${escapeHTML(item.url)}</span>
          </div>
        </div>
        <div class="social-admin-controls">
          <button type="button" class="btn btn-sm ${isEnabled ? 'btn-success' : 'btn-secondary'}" data-social-toggle="${escapeHTML(item.id)}" title="${isEnabled ? 'إخفاء مؤقتاً' : 'تفعيل العرض'}">
            ${isEnabled ? 'مفعّل' : 'مخفي'}
          </button>
          <button type="button" class="btn btn-secondary btn-sm" data-social-move="-1" data-social-id="${escapeHTML(item.id)}" ${idx === 0 ? 'disabled' : ''} title="تحريك للأعلى">↑</button>
          <button type="button" class="btn btn-secondary btn-sm" data-social-move="1" data-social-id="${escapeHTML(item.id)}" ${idx === list.length - 1 ? 'disabled' : ''} title="تحريك للأسفل">↓</button>
          <button type="button" class="btn btn-secondary btn-sm" data-social-edit="${escapeHTML(item.id)}">تعديل</button>
          <button type="button" class="btn btn-danger btn-sm" data-social-delete="${escapeHTML(item.id)}">حذف</button>
        </div>
      </div>
    `;
  }).join('');
}

function populateDeveloperProfileForm() {
  if (!els.developerProfileForm) return;
  if (els.profileSchemaNotice) {
    els.profileSchemaNotice.classList.toggle('hidden', !state.profileTableMissing);
  }
  const s = state.developerSettings || {};
  state.developerSocialLinks = normalizeSocialLinksData(s.social_links);
  els.devDisplayName.value = s.display_name || 'Nasser Mokhter';
  els.devHeadline.value = s.headline || '';
  els.devAvatarUrl.value = s.avatar_url || '';
  els.devBio.value = s.bio || '';
  els.devSkills.value = Array.isArray(s.skills) ? s.skills.join('، ') : (s.skills || '');
  els.devEmail.value = s.email || '';
  els.devPhone.value = s.phone || '';
  els.devWhatsapp.value = s.whatsapp || '';
  els.devDefaultViewMode.value = ['grid', 'list', 'cards'].includes(s.default_view_mode) ? s.default_view_mode : 'grid';
  if (els.platformDefaultViewSelect) {
    els.platformDefaultViewSelect.value = els.devDefaultViewMode.value;
  }
  resetSocialLinkInputBar();
  renderSocialLinksManager();
  updateDevAvatarPreview();
}

function renderFeaturedOrderList() {
  if (!els.featuredOrderList) return;
  const sorted = [...state.apps].sort((a, b) => {
    if (Boolean(a.featured) !== Boolean(b.featured)) return a.featured ? -1 : 1;
    if ((Number(a.sort_order) || 0) !== (Number(b.sort_order) || 0)) {
      return (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0);
    }
    return (Date.parse(b.created_at || '') || 0) - (Date.parse(a.created_at || '') || 0);
  });

  if (els.featuredOrderCount) {
    const featTotal = sorted.filter((a) => a.featured).length;
    els.featuredOrderCount.textContent = `${featTotal} مميز من ${sorted.length}`;
  }

  if (!sorted.length) {
    els.featuredOrderList.innerHTML = '<div class="empty-box">لا توجد تطبيقات لإدارتها بعد.</div>';
    return;
  }

  const catMap = new Map(state.categories.map((c) => [String(c.id), c]));
  const statusLabels = {
    published: { text: 'منشور', cls: 'status-published' },
    draft: { text: 'مسودة', cls: 'status-draft' },
    archived: { text: 'مؤرشف', cls: 'status-archived' }
  };

  els.featuredOrderList.innerHTML = sorted.map((a) => {
    const cat = catMap.get(String(a.category_id));
    const st = statusLabels[a.status] || { text: a.status, cls: '' };
    return `
      <article class="item-row">
        <div class="item-main">
          <div class="item-icon">${renderIconMarkup(a.icon_url, (cat && cat.icon) || 'smartphone', a.name)}</div>
          <div>
            <div class="item-title">
              <span>${escapeHTML(a.name)}</span>
              ${a.featured ? '<span style="color:var(--gold);font-size:12px">★ مميز</span>' : ''}
            </div>
            <div class="item-meta">
              <span class="status-tag ${st.cls}">${escapeHTML(st.text)}</span>
              <span class="meta-sep">·</span>
              <span class="tabular">الترتيب: ${escapeHTML(a.sort_order ?? 0)}</span>
              ${cat ? `<span class="meta-sep">·</span><span>${escapeHTML(cat.name)}</span>` : ''}
            </div>
          </div>
        </div>
        <div class="item-actions">
          <button type="button" class="btn ${a.featured ? 'btn-gold' : 'btn-secondary'} btn-sm" data-feat-toggle="${escapeHTML(a.id)}">
            ${a.featured ? '★ إلغاء التمييز' : '☆ تمييز'}
          </button>
          <button type="button" class="btn btn-secondary btn-sm" data-feat-move="-1" data-feat-id="${escapeHTML(a.id)}" title="تقديم الترتيب">↑</button>
          <button type="button" class="btn btn-secondary btn-sm" data-feat-move="1" data-feat-id="${escapeHTML(a.id)}" title="تأخير الترتيب">↓</button>
        </div>
      </article>
    `;
  }).join('');
}

function updateVersionFileHelpers() {
  const bytes = Number(els.verFileSize.value);
  if (Number.isFinite(bytes) && bytes > 0) {
    els.verFileSizeFormatted.textContent = `الحجم المقروء: ${formatFileSize(bytes)}`;
  } else {
    els.verFileSizeFormatted.textContent = '';
  }

  const dlHref = safeURL(els.verDownloadUrl.value);
  if (dlHref) {
    els.verDownloadPreview.href = dlHref;
    els.verDownloadPreview.textContent = `معاينة الرابط: ${dlHref}`;
    els.verDownloadPreview.classList.remove('hidden');
  } else {
    els.verDownloadPreview.removeAttribute('href');
    els.verDownloadPreview.textContent = '';
    els.verDownloadPreview.classList.add('hidden');
  }
}

function resetAppForm() {
  els.appForm.reset();
  els.appEditId.value = '';
  els.appPlatform.value = 'android';
  els.appStatus.value = 'draft';
  els.appSortOrder.value = '0';
  els.appFormTitle.textContent = 'إضافة تطبيق جديد';
  els.appSaveBtn.textContent = 'حفظ التطبيق';
  els.appCancelEditBtn.classList.add('hidden');
  if (els.appMediaSection) els.appMediaSection.open = true;
  if (els.appDescSection) els.appDescSection.open = false;
  clearPendingAppIcon();
  clearPendingAppScreenshots();
  clearCurrentAppScreenshots();
  if (els.appScreenshots) els.appScreenshots.value = '';
  els.appIconFileInfo.textContent = 'PNG أو JPG أو WEBP بحد أقصى 2 MB — يُضبط تلقائياً بمقاس مربع متناسب.';
  showAlert(els.appIconUploadStatus, '');
  updateAppIconPreview();
}

function resetCategoryForm() {
  els.categoryForm.reset();
  els.categoryEditId.value = '';
  els.catSortOrder.value = '0';
  els.categoryFormTitle.textContent = 'إضافة تصنيف جديد';
  els.catSaveBtn.textContent = 'حفظ التصنيف';
  els.catCancelEditBtn.classList.add('hidden');
}

function resetVersionForm() {
  els.versionForm.reset();
  els.versionEditId.value = '';
  els.versionFormTitle.textContent = 'إضافة إصدار جديد (مسودة)';
  els.verSaveBtn.textContent = 'حفظ كمسودة';
  els.verCancelEditBtn.classList.add('hidden');
  if (state.selectedVersionAppId && state.apps.some((a) => String(a.id) === String(state.selectedVersionAppId))) {
    els.verAppId.value = state.selectedVersionAppId;
  } else {
    els.verAppId.value = '';
  }
  clearPendingApkUpload();
  els.apkFileInfo.textContent = 'الحد الأقصى للرفع حالياً: 50 MB (ملفات .apk فقط).';
  els.apkProgressWrap.classList.add('hidden');
  els.apkProgressBar.style.width = '0%';
  els.apkProgressPercent.textContent = '0%';
  els.apkProgressText.textContent = '0%';
  showAlert(els.apkUploadStatus, '');
  updateVersionFileHelpers();
  updateVersionUploadState();
}

const MAX_APP_SCREENSHOT_SIZE_BYTES = 8 * 1024 * 1024;
const MAX_PENDING_APP_SCREENSHOTS = 10;

function clearPendingAppScreenshots() {
  state.pendingAppScreenshots.forEach((item) => {
    if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
  });
  state.pendingAppScreenshots = [];
  renderPendingAppScreenshots();
}

function clearCurrentAppScreenshots() {
  state.currentAppScreenshots.forEach((item) => {
    if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
  });
  state.currentAppScreenshots = [];
  renderCurrentAppScreenshots();
}

function renderCurrentAppScreenshots() {
  if (!els.appExistingScreenshotPreview) return;
  const items = state.currentAppScreenshots;
  els.appExistingScreenshotPreview.innerHTML = items.map((item, index) => {
    const preview = item.previewUrl || safeURL(item.url) || '';
    return `
      <article class="app-screenshot-preview-item existing-screenshot-item">
        <div class="existing-screenshot-image-wrap">
          <img src="${escapeHTML(preview)}" alt="لقطة الشاشة الحالية ${index + 1}">
          <button type="button" class="existing-screenshot-remove" data-existing-screenshot-action="remove" data-index="${index}" aria-label="إزالة لقطة الشاشة ${index + 1}" title="إزالة الصورة">×</button>
        </div>
        <div class="existing-screenshot-actions">
          <button type="button" class="btn btn-secondary btn-xs" data-existing-screenshot-action="replace" data-index="${index}">${item.replacementFile ? 'تغيير البديل' : 'استبدال'}</button>
          <button type="button" class="btn btn-secondary btn-xs" data-existing-screenshot-action="up" data-index="${index}" ${index===0?'disabled':''}>↑</button>
          <button type="button" class="btn btn-secondary btn-xs" data-existing-screenshot-action="down" data-index="${index}" ${index===items.length-1?'disabled':''}>↓</button>
        </div>
        <small>${item.replacementFile ? 'بديل جاهز للحفظ عند تحديث التطبيق' : 'الصورة الحالية محفوظة'}</small>
      </article>`;
  }).join('');
  if (els.appExistingScreenshotStatus) {
    els.appExistingScreenshotStatus.textContent = items.length
      ? `${items.length} لقطة محفوظة. لا تُعتمد التعديلات إلا بعد الضغط على «تحديث التطبيق».`
      : 'لا توجد لقطات شاشة محفوظة لهذا التطبيق.';
  }
}

async function uploadReplacementAppScreenshot(appId, item, index) {
  if (!item.replacementFile) {
    const existingUrl = safeURL(item.url);
    if (!existingUrl) throw new Error('أحد روابط لقطات الشاشة الحالية غير صالح. راجعه قبل الحفظ.');
    return existingUrl;
  }
  await ensurePreUploadConditions();
  const accessToken = await getFreshAdminAccessToken();
  const file = item.replacementFile;
  const safeName = sanitizeFileName(file.name || `screenshot-${index + 1}.jpg`);
  const suffix = Math.random().toString(36).slice(2, 9);
  const objectPath = `icons/${appId}/screenshots/${Date.now()}_replacement_${index}_${suffix}_${safeName}`;
  await uploadFormDataWithXHR({
    objectPath, fileOrBlob: file, fileName: safeName,
    mimeType: file.type || 'image/jpeg', accessToken,
    timeoutMs: ICON_UPLOAD_TIMEOUT_MS
  });
  const { data } = supabase.storage.from('apks').getPublicUrl(objectPath);
  if (!data?.publicUrl || !safeURL(data.publicUrl)) {
    throw new Error('تم رفع الصورة البديلة لكن تعذر إنشاء رابطها العام.');
  }
  return data.publicUrl;
}

async function getSavedAppScreenshotUrls(appId) {
  const urls = [];
  for (let index = 0; index < state.currentAppScreenshots.length; index += 1) {
    urls.push(await uploadReplacementAppScreenshot(appId, state.currentAppScreenshots[index], index));
  }
  return urls;
}


function renderPendingAppScreenshots() {
  if (!els.appScreenshotPreview) return;
  els.appScreenshotPreview.innerHTML = state.pendingAppScreenshots.map((item, index) => `
    <div class="app-screenshot-preview-item">
      <img src="${escapeHTML(item.previewUrl)}" alt="معاينة لقطة الشاشة ${index + 1}">
      <button type="button" data-remove-app-screenshot="${index}" aria-label="إزالة الصورة ${index + 1}">×</button>
      <small>${escapeHTML(item.file.name)}</small>
    </div>
  `).join('');
  if (els.appScreenshotStatus) {
    els.appScreenshotStatus.textContent = state.pendingAppScreenshots.length
      ? `تم اختيار ${state.pendingAppScreenshots.length} صورة، وسيتم رفعها عند حفظ التطبيق.`
      : 'لم يتم اختيار صور جديدة.';
  }
}

function stageAppScreenshotFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  const remaining = MAX_PENDING_APP_SCREENSHOTS - state.pendingAppScreenshots.length;
  if (files.length > remaining) {
    showGlobalAlert(`يمكن إضافة ${MAX_PENDING_APP_SCREENSHOTS} لقطات جديدة كحد أقصى في المرة الواحدة.`, 'warning');
  }
  for (const file of files.slice(0, Math.max(0, remaining))) {
    const mime = String(file.type || '').toLowerCase();
    const extOk = /\\.(png|jpe?g|webp)$/i.test(file.name || '');
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(mime) && !extOk) {
      showGlobalAlert(`صيغة الصورة غير مدعومة: ${file.name}. استخدم PNG أو JPG أو WEBP.`, 'error');
      continue;
    }
    if (!file.size || file.size > MAX_APP_SCREENSHOT_SIZE_BYTES) {
      showGlobalAlert(`حجم الصورة ${file.name} فارغ أو يتجاوز 8 MB.`, 'error');
      continue;
    }
    state.pendingAppScreenshots.push({ file, previewUrl: URL.createObjectURL(file) });
  }
  renderPendingAppScreenshots();
}

async function uploadPendingAppScreenshots(appId) {
  if (!state.pendingAppScreenshots.length) return [];
  await ensurePreUploadConditions();
  const accessToken = await getFreshAdminAccessToken();
  const uploadedUrls = [];
  showGlobalAlert('جاري رفع لقطات الشاشة...', 'info');
  for (let index = 0; index < state.pendingAppScreenshots.length; index += 1) {
    const { file } = state.pendingAppScreenshots[index];
    const safeName = sanitizeFileName(file.name);
    const suffix = Math.random().toString(36).slice(2, 9);
    const objectPath = `icons/${appId}/screenshots/${Date.now()}_${index}_${suffix}_${safeName}`;
    await uploadFormDataWithXHR({
      objectPath,
      fileOrBlob: file,
      fileName: safeName,
      mimeType: file.type || (/\\.png$/i.test(file.name) ? 'image/png' : (/\\.webp$/i.test(file.name) ? 'image/webp' : 'image/jpeg')),
      accessToken,
      timeoutMs: ICON_UPLOAD_TIMEOUT_MS
    });
    const { data } = supabase.storage.from('apks').getPublicUrl(objectPath);
    if (!data?.publicUrl || !safeURL(data.publicUrl)) {
      throw new Error('تم رفع لقطة الشاشة لكن تعذر إنشاء رابطها العام.');
    }
    uploadedUrls.push(data.publicUrl);
  }
  return uploadedUrls;
}

function parseScreenshotsInput(raw) {
  const lines = String(raw ?? '')
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const valid = [];
  for (const item of lines) {
    const url = safeURL(item);
    if (!url) {
      throw new Error(`رابط الصورة غير صالح: ${item}`);
    }
    valid.push(url);
  }
  return valid;
}

// ---------- Mobile Logo Crop & Upload Helpers (Bucket: apks/icons/) ----------

function validateAppIconFile(file) {
  if (!file) {
    return { valid: false, error: 'لم يتم اختيار أي صورة.' };
  }
  const lowerName = String(file.name || '').toLowerCase();
  const hasAllowedExt = /\.(png|jpe?g|webp)$/i.test(lowerName);
  const hasAllowedMime = ALLOWED_ICON_MIMES.includes(String(file.type || '').toLowerCase());

  if (!hasAllowedExt && !hasAllowedMime) {
    return { valid: false, error: 'صيغة الصورة غير مدعومة. يرجى اختيار صورة بصيغة PNG أو JPG أو WEBP فقط.' };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'ملف الصورة المختار فارغ.' };
  }
  if (file.size > MAX_ICON_SIZE_BYTES) {
    return {
      valid: false,
      error: `حجم الصورة (${formatFileSize(file.size)}) يتجاوز الحد الأقصى المسموح به لشعار التطبيق (${formatFileSize(MAX_ICON_SIZE_BYTES)}).`
    };
  }
  return { valid: true };
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const tempUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(tempUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(tempUrl);
      reject(new Error('تعذر قراءة الصورة المختارة. تأكد أنها صورة صالحة.'));
    };
    img.src = tempUrl;
  });
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('تعذر تجهيز الصورة للمعاينة والرفع.'));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

function clampCropOffsets(crop) {
  const stageSize = els.iconCropCanvas.width || 320;
  const baseScale = Math.max(stageSize / crop.srcW, stageSize / crop.srcH);
  const scale = baseScale * crop.zoom;
  const drawnW = crop.srcW * scale;
  const drawnH = crop.srcH * scale;
  const maxOffsetX = Math.max(0, (drawnW - stageSize) / 2);
  const maxOffsetY = Math.max(0, (drawnH - stageSize) / 2);

  crop.offsetX = Math.min(maxOffsetX, Math.max(-maxOffsetX, crop.offsetX));
  crop.offsetY = Math.min(maxOffsetY, Math.max(-maxOffsetY, crop.offsetY));
  return { stageSize, scale, drawnW, drawnH };
}

function getActiveCropSource() {
  return state.cropTarget === 'avatar' ? state.pendingAvatarSource : state.pendingIconSource;
}

function renderIconCropCanvas() {
  const crop = getActiveCropSource();
  if (!crop || !els.iconCropCanvas) return;

  const { stageSize, drawnW, drawnH } = clampCropOffsets(crop);
  const ctx = els.iconCropCanvas.getContext('2d');
  ctx.clearRect(0, 0, stageSize, stageSize);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, stageSize, stageSize);

  const dx = (stageSize - drawnW) / 2 + crop.offsetX;
  const dy = (stageSize - drawnH) / 2 + crop.offsetY;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(crop.img, dx, dy, drawnW, drawnH);

  // Subtle square corner guide
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(10, 10, stageSize - 20, stageSize - 20);
  ctx.restore();

  if (els.iconCropMeta) {
    els.iconCropMeta.textContent = `${crop.srcW}×${crop.srcH} px · التكبير ${crop.zoom.toFixed(2)}×`;
  }
}

async function exportCroppedAppIconBlob(crop) {
  const { stageSize, scale } = clampCropOffsets(crop);
  const visibleSrcSide = stageSize / scale;
  const centerSrcX = crop.srcW / 2 - crop.offsetX / scale;
  const centerSrcY = crop.srcH / 2 - crop.offsetY / scale;
  const sx = Math.max(0, Math.min(crop.srcW - visibleSrcSide, centerSrcX - visibleSrcSide / 2));
  const sy = Math.max(0, Math.min(crop.srcH - visibleSrcSide, centerSrcY - visibleSrcSide / 2));
  const targetSize = Math.min(512, Math.max(192, Math.round(visibleSrcSide)));

  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(crop.img, sx, sy, visibleSrcSide, visibleSrcSide, 0, 0, targetSize, targetSize);

  let targetMime = crop.mimeType;
  let blob = await canvasToBlob(canvas, targetMime, 0.92);
  if (blob.size > MAX_ICON_SIZE_BYTES && targetMime === 'image/png') {
    blob = await canvasToBlob(canvas, 'image/webp', 0.9);
    targetMime = 'image/webp';
  }
  if (blob.size > MAX_ICON_SIZE_BYTES) {
    throw new Error(`حجم الشعار بعد القص (${formatFileSize(blob.size)}) يتجاوز حد 2 MB.`);
  }

  return {
    blob,
    mimeType: targetMime,
    width: targetSize,
    height: targetSize
  };
}

function stagePreparedAppIcon(prepared) {
  clearPendingAppIcon({ keepSource: true });
  const previewUrl = URL.createObjectURL(prepared.blob);
  const ext = prepared.mimeType === 'image/png' ? 'png' : prepared.mimeType === 'image/webp' ? 'webp' : 'jpg';
  const baseSlug = slugify(els.appSlug.value || els.appNameEn.value || 'app-icon') || 'app-icon';
  const randomPart = Math.random().toString(36).slice(2, 8);
  const objectPath = `icons/${baseSlug}/${Date.now()}_${randomPart}.${ext}`;

  state.pendingAppIcon = {
    blob: prepared.blob,
    fileName: `${baseSlug}.${ext}`,
    mimeType: prepared.mimeType,
    previewUrl,
    objectPath,
    publicUrl: '',
    uploaded: false
  };

  els.appIconFileInfo.textContent = `تم تجهيز الشعار (${prepared.width}×${prepared.height} · ${formatFileSize(prepared.blob.size)}). اضغط "رفع الشعار الآن" أو "حفظ التطبيق".`;
  updateAppIconPreview();
}

async function handleAppIconPicked(file) {
  showAlert(els.appIconUploadStatus, '');
  if (!file) return;

  try {
    const validation = validateAppIconFile(file);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    const lowerName = String(file.name || '').toLowerCase();
    let targetMime = String(file.type || '').toLowerCase();
    if (!ALLOWED_ICON_MIMES.includes(targetMime)) {
      if (lowerName.endsWith('.png')) targetMime = 'image/png';
      else if (lowerName.endsWith('.webp')) targetMime = 'image/webp';
      else targetMime = 'image/jpeg';
    }

    const img = await loadImageFromFile(file);
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) {
      throw new Error('أبعاد الصورة غير صالحة.');
    }

    state.cropTarget = 'app';
    state.pendingIconSource = {
      file,
      img,
      mimeType: targetMime,
      srcW,
      srcH,
      zoom: 1,
      offsetX: 0,
      offsetY: 0
    };

    els.iconCropZoom.value = '1';
    renderIconCropCanvas();
    els.iconCropDialog.showModal();
  } catch (err) {
    showAlert(els.appIconUploadStatus, err.message || 'تعذر قراءة أو تجهيز الشعار.', 'error');
  }
}

function stagePreparedDevAvatar(prepared) {
  clearPendingAvatar({ keepSource: true });
  const previewUrl = URL.createObjectURL(prepared.blob);
  const ext = prepared.mimeType === 'image/png' ? 'png' : prepared.mimeType === 'image/webp' ? 'webp' : 'jpg';
  const randomPart = Math.random().toString(36).slice(2, 8);
  const objectPath = `profile/avatar_${Date.now()}_${randomPart}.${ext}`;

  state.pendingAvatar = {
    blob: prepared.blob,
    fileName: `avatar.${ext}`,
    mimeType: prepared.mimeType,
    previewUrl,
    objectPath,
    publicUrl: '',
    uploaded: false
  };

  els.devAvatarFileInfo.textContent = `تم تجهيز الصورة (${prepared.width}×${prepared.height} · ${formatFileSize(prepared.blob.size)}). اضغط "رفع الصورة الآن" أو احفظ الملف الشخصي.`;
  updateDevAvatarPreview();
}

async function handleDevAvatarPicked(file) {
  showAlert(els.devAvatarUploadStatus, '');
  if (!file) return;

  try {
    const validation = validateAppIconFile(file);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    const lowerName = String(file.name || '').toLowerCase();
    let targetMime = String(file.type || '').toLowerCase();
    if (!ALLOWED_ICON_MIMES.includes(targetMime)) {
      if (lowerName.endsWith('.png')) targetMime = 'image/png';
      else if (lowerName.endsWith('.webp')) targetMime = 'image/webp';
      else targetMime = 'image/jpeg';
    }

    const img = await loadImageFromFile(file);
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) {
      throw new Error('أبعاد الصورة غير صالحة.');
    }

    state.cropTarget = 'avatar';
    state.pendingAvatarSource = {
      file,
      img,
      mimeType: targetMime,
      srcW,
      srcH,
      zoom: 1,
      offsetX: 0,
      offsetY: 0
    };

    els.iconCropZoom.value = '1';
    renderIconCropCanvas();
    els.iconCropDialog.showModal();
  } catch (err) {
    showAlert(els.devAvatarUploadStatus, err.message || 'تعذر قراءة الصورة الشخصية.', 'error');
  }
}

async function uploadStagedDevAvatar() {
  if (!state.pendingAvatar || state.pendingAvatar.uploaded) {
    return state.pendingAvatar ? state.pendingAvatar.publicUrl : safeURL(els.devAvatarUrl.value);
  }
  if (state.isAvatarUploading) {
    throw new Error('عملية رفع الصورة جارية بالفعل.');
  }

  await ensurePreUploadConditions();
  const accessToken = await getFreshAdminAccessToken();

  state.isAvatarUploading = true;
  els.devAvatarUploadBtn.disabled = true;
  els.devAvatarCropBtn.disabled = true;
  els.devProfileSaveBtn.disabled = true;
  showAlert(els.devAvatarUploadStatus, 'جاري رفع الصورة الشخصية إلى Storage...', 'info');

  try {
    const pending = state.pendingAvatar;
    await uploadFormDataWithXHR({
      objectPath: pending.objectPath,
      fileOrBlob: pending.blob,
      fileName: pending.fileName,
      mimeType: pending.mimeType,
      accessToken,
      timeoutMs: ICON_UPLOAD_TIMEOUT_MS
    });

    const { data: pubData } = supabase.storage.from('apks').getPublicUrl(pending.objectPath);
    if (!pubData || !pubData.publicUrl) {
      throw new Error('تم رفع الصورة لكن تعذر إنشاء الرابط العام.');
    }

    pending.publicUrl = pubData.publicUrl;
    pending.uploaded = true;
    els.devAvatarUrl.value = pubData.publicUrl;
    updateDevAvatarPreview();
    showAlert(els.devAvatarUploadStatus, 'تم رفع الصورة الشخصية بنجاح وتعبئة الرابط تلقائياً.', 'success');
    return pubData.publicUrl;
  } catch (err) {
    const classified = classifyStorageError(err, 'الصورة الشخصية');
    showAlert(els.devAvatarUploadStatus, classified.message, 'error');
    throw new Error(classified.message);
  } finally {
    state.isAvatarUploading = false;
    els.devAvatarUploadBtn.disabled = false;
    els.devAvatarCropBtn.disabled = false;
    els.devProfileSaveBtn.disabled = false;
  }
}

async function uploadStagedAppIcon() {
  if (!state.pendingAppIcon || state.pendingAppIcon.uploaded) {
    return state.pendingAppIcon ? state.pendingAppIcon.publicUrl : safeURL(els.appIconUrl.value);
  }
  if (state.isIconUploading) {
    throw new Error('عملية رفع الشعار جارية بالفعل.');
  }

  await ensurePreUploadConditions();
  const accessToken = await getFreshAdminAccessToken();

  state.isIconUploading = true;
  els.appIconUploadBtn.disabled = true;
  els.appIconCropBtn.disabled = true;
  els.appSaveBtn.disabled = true;
  showAlert(els.appIconUploadStatus, 'جاري رفع شعار التطبيق إلى Storage...', 'info');

  try {
    const pending = state.pendingAppIcon;
    await uploadFormDataWithXHR({
      objectPath: pending.objectPath,
      fileOrBlob: pending.blob,
      fileName: pending.fileName,
      mimeType: pending.mimeType,
      accessToken,
      timeoutMs: ICON_UPLOAD_TIMEOUT_MS
    });

    const { data: pubData } = supabase.storage.from('apks').getPublicUrl(pending.objectPath);
    if (!pubData || !pubData.publicUrl) {
      throw new Error('تم رفع الشعار لكن تعذر إنشاء الرابط العام.');
    }

    pending.publicUrl = pubData.publicUrl;
    pending.uploaded = true;
    els.appIconUrl.value = pubData.publicUrl;
    updateAppIconPreview();
    showAlert(els.appIconUploadStatus, 'تم رفع الشعار بنجاح وتعبئة icon_url تلقائياً.', 'success');
    return pubData.publicUrl;
  } catch (err) {
    const classified = classifyStorageError(err, 'الشعار');
    showAlert(els.appIconUploadStatus, classified.message, 'error');
    throw new Error(classified.message);
  } finally {
    state.isIconUploading = false;
    els.appIconUploadBtn.disabled = false;
    els.appIconCropBtn.disabled = false;
    els.appSaveBtn.disabled = false;
  }
}

// ---------- Resilient APK Upload & Connectivity Architecture ----------

function getSupabaseTusEndpoint() {
  try {
    const parsed = new URL(SUPABASE_URL);
    if (parsed.hostname.endsWith('.supabase.co')) {
      const ref = parsed.hostname.split('.')[0];
      return `https://${ref}.storage.supabase.co/storage/v1/upload/resumable`;
    }
  } catch {
    // fallback below
  }
  return `${SUPABASE_URL}/storage/v1/upload/resumable`;
}

async function getTusModule() {
  if (!tusModulePromise) {
    tusModulePromise = import('https://cdn.jsdelivr.net/npm/tus-js-client@4/+esm').catch((err) => {
      tusModulePromise = null;
      throw err;
    });
  }
  return tusModulePromise;
}

async function ensurePreUploadConditions() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const offlineErr = new Error('لا يوجد اتصال بالإنترنت حالياً. تحقق من الشبكة ثم اضغط إعادة المحاولة.');
    offlineErr.kind = 'offline';
    throw offlineErr;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/categories?select=id&limit=1`, {
      method: 'GET',
      headers: { apikey: SUPABASE_ANON_KEY },
      cache: 'no-store',
      signal: controller.signal
    });
    if (!res.ok && res.status >= 500) {
      const srvErr = new Error(`خادم Supabase غير متاح مؤقتاً (HTTP ${res.status}).`);
      srvErr.kind = 'server';
      srvErr.status = res.status;
      throw srvErr;
    }
  } catch (err) {
    if (err.name === 'AbortError') {
      const toErr = new Error('انتهت مهلة التحقق من الاتصال بخادم Supabase. تحقق من سرعة الإنترنت ثم أعد المحاولة.');
      toErr.kind = 'timeout';
      throw toErr;
    }
    if (err.kind) throw err;
    const netErr = new Error('تعذر الوصول إلى خادم Supabase (قد يكون الاتصال مقطوعاً أو محجوباً عبر مانع إعلانات/VPN).');
    netErr.kind = 'network';
    throw netErr;
  } finally {
    clearTimeout(timer);
  }
}

async function getFreshAdminAccessToken() {
  const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
  if (sessionErr || !sessionData || !sessionData.session) {
    const authErr = new Error('انتهت جلسة المدير. يرجى تسجيل الدخول مجدداً.');
    authErr.kind = 'auth';
    authErr.status = 401;
    throw authErr;
  }

  let activeSession = sessionData.session;
  const expiresAtMs = (activeSession.expires_at || 0) * 1000;
  if (expiresAtMs && expiresAtMs < Date.now() + 90 * 1000) {
    const { data: refreshed, error: refreshErr } = await supabase.auth.refreshSession();
    if (refreshErr || !refreshed || !refreshed.session) {
      const authErr = new Error('انتهت صلاحية رمز الوصول وتعذر تجديده. يرجى تسجيل الدخول مجدداً.');
      authErr.kind = 'auth';
      authErr.status = 401;
      throw authErr;
    }
    activeSession = refreshed.session;
  }

  state.session = activeSession;
  return activeSession.access_token;
}

async function checkStorageObjectExists(objectPath, expectedSize = 0) {
  const { data: pubData } = supabase.storage.from('apks').getPublicUrl(objectPath);
  const publicUrl = pubData && pubData.publicUrl ? pubData.publicUrl : '';
  if (!publicUrl) return { checked: false, exists: false, publicUrl: '' };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(publicUrl, {
      method: 'HEAD',
      cache: 'no-store',
      signal: controller.signal
    });
    if (res.ok) {
      const rawLen = res.headers.get('content-length');
      const len = rawLen !== null ? Number(rawLen) : 0;
      const sizeMatches = !expectedSize || rawLen === null || len === expectedSize;
      return { checked: true, exists: true, sizeMatches, contentLength: len, publicUrl };
    }
    if (res.status === 400 || res.status === 404) {
      return { checked: true, exists: false, publicUrl };
    }
    return { checked: false, exists: false, status: res.status, publicUrl };
  } catch {
    return { checked: false, exists: false, publicUrl };
  } finally {
    clearTimeout(timer);
  }
}

function classifyStorageError(err, subject = 'ملف APK') {
  const status = Number(
    err?.status ||
    err?.originalResponse?.getStatus?.() ||
    0
  );
  let bodyMsg = '';
  try {
    const rawBody = err?.originalResponse?.getBody?.() || err?.responseText || '';
    if (rawBody) {
      const parsed = JSON.parse(rawBody);
      bodyMsg = parsed?.message || parsed?.error || rawBody;
    }
  } catch {
    bodyMsg = String(err?.originalResponse?.getBody?.() || '');
  }
  const rawMessage = `${err?.message || ''} ${bodyMsg}`.trim();
  const lower = rawMessage.toLowerCase();

  if (err?.kind === 'timeout' || lower.includes('timeout') || lower.includes('المهلة')) {
    return {
      kind: 'timeout',
      message: `انتهت مهلة رفع ${subject} دون استجابة من الخادم. بيانات النموذج محفوظة — تحقق من الشبكة واضغط إعادة المحاولة.`
    };
  }

  if (status === 401 || status === 403 || err?.kind === 'auth' || lower.includes('row-level security') || lower.includes('unauthorized') || lower.includes('forbidden') || lower.includes('jwt')) {
    return {
      kind: 'auth',
      message: `تم رفض صلاحية رفع ${subject} (HTTP ${status || 403}). تأكد من صلاحية جلسة المدير وسياسات Storage.`
    };
  }

  if (status === 413 || lower.includes('payload too large') || lower.includes('maximum size')) {
    return {
      kind: 'size',
      message: `حجم ${subject} يتجاوز الحد المسموح به في خادم التخزين (413 Payload Too Large).`
    };
  }

  if (status === 415 || lower.includes('mime type') || lower.includes('not supported')) {
    return {
      kind: 'mime',
      message: subject === 'الشعار'
        ? 'رفض الخادم صيغة الصورة (415) لأن إعدادات Bucket "apks" الحالية قد تقيد أنواع الملفات بـ APK فقط. يمكنك إدخال رابط خارجي في icon_url أو تحديث أنواع MIME المسموحة في Storage.'
        : `نوع ${subject} غير مدعوم في إعدادات Bucket (HTTP 415).`
    };
  }

  if (status === 409 || lower.includes('already exists') || lower.includes('duplicate')) {
    return {
      kind: 'conflict',
      message: `يوجد ملف بنفس المسار مسبقاً في Storage (409) مع تفعيل سياسة عدم الكتابة فوق الملفات.`
    };
  }

  if (status >= 500) {
    return {
      kind: 'server',
      message: `حدث خطأ من خادم التخزين أثناء رفع ${subject} (HTTP ${status}). بيانات النموذج محفوظة ويمكنك إعادة المحاولة.`
    };
  }

  if (err?.kind === 'offline' || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return {
      kind: 'offline',
      message: `لا يوجد اتصال بالإنترنت حالياً أثناء محاولة رفع ${subject}. تم الاحتفاظ ببيانات النموذج والملف المختار — تحقق من الشبكة ثم اضغط إعادة المحاولة.`
    };
  }

  if (
    err?.kind === 'network' ||
    status === 0 ||
    lower.includes('network') ||
    lower.includes('failed to fetch') ||
    lower.includes('انقطع الاتصال')
  ) {
    return {
      kind: 'network',
      message: `انقطع الاتصال بالشبكة أثناء رفع ${subject}. تم الاحتفاظ ببيانات النموذج والملف المختار لتتمكن من إعادة المحاولة.`
    };
  }

  return {
    kind: 'server',
    message: rawMessage || `تعذر إكمال رفع ${subject}.`
  };
}

function uploadViaTus(objectPath, file, accessToken, onProgress) {
  return new Promise(async (resolve, reject) => {
    let tus;
    try {
      tus = await getTusModule();
    } catch (importErr) {
      const e = new Error('TUS_UNAVAILABLE');
      e.cause = importErr;
      reject(e);
      return;
    }

    if (!tus || !tus.isSupported || !tus.Upload) {
      reject(new Error('TUS_UNAVAILABLE'));
      return;
    }

    let settled = false;
    let lastProgressAt = Date.now();
    let stallTimer = null;
    let activeUpload = null;

    const cleanup = () => {
      if (stallTimer) {
        clearInterval(stallTimer);
        stallTimer = null;
      }
    };

    const failOnce = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    const succeedOnce = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };

    activeUpload = new tus.Upload(file, {
      endpoint: getSupabaseTusEndpoint(),
      chunkSize: TUS_CHUNK_SIZE_BYTES,
      retryDelays: [0, 2000],
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      headers: {
        authorization: `Bearer ${accessToken}`,
        apikey: SUPABASE_ANON_KEY,
        'x-upsert': 'false'
      },
      metadata: {
        bucketName: 'apks',
        objectName: objectPath,
        contentType: file.type || 'application/vnd.android.package-archive',
        cacheControl: '3600'
      },
      fingerprint: (f, opts) =>
        Promise.resolve([
          'nasser-apk-tus',
          f.name,
          f.size,
          f.lastModified,
          opts?.metadata?.objectName || ''
        ].join('|')),
      onError: (err) => {
        failOnce(err);
      },
      onProgress: (bytesUploaded, bytesTotal) => {
        lastProgressAt = Date.now();
        if (typeof onProgress === 'function') {
          onProgress(bytesUploaded, bytesTotal);
        }
      },
      onSuccess: () => {
        succeedOnce();
      }
    });

    stallTimer = setInterval(() => {
      if (Date.now() - lastProgressAt > TUS_STALL_TIMEOUT_MS) {
        try {
          activeUpload.abort(true);
        } catch {
          // ignore abort error
        }
        const timeoutErr = new Error('Upload stalled timeout');
        timeoutErr.kind = 'timeout';
        failOnce(timeoutErr);
      }
    }, 3000);

    try {
      const previousUploads = await activeUpload.findPreviousUploads();
      if (previousUploads && previousUploads.length > 0) {
        activeUpload.resumeFromPreviousUpload(previousUploads[0]);
      }
      activeUpload.start();
    } catch (startErr) {
      failOnce(startErr);
    }
  });
}

function uploadFormDataWithXHR({ objectPath, fileOrBlob, fileName, mimeType, accessToken, timeoutMs, onProgress }) {
  return new Promise((resolve, reject) => {
    const encodedPath = objectPath
      .split('/')
      .map((part) => encodeURIComponent(part))
      .join('/');

    const formData = new FormData();
    formData.append('cacheControl', '3600');
    const payloadBlob = !fileOrBlob.type && mimeType && typeof fileOrBlob.slice === 'function'
      ? fileOrBlob.slice(0, fileOrBlob.size, mimeType)
      : fileOrBlob;
    formData.append('', payloadBlob, fileName);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${SUPABASE_URL}/storage/v1/object/apks/${encodedPath}`, true);
    xhr.timeout = timeoutMs || XHR_UPLOAD_TIMEOUT_MS;
    xhr.setRequestHeader('apikey', SUPABASE_ANON_KEY);
    xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    xhr.setRequestHeader('x-upsert', 'false');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0 && typeof onProgress === 'function') {
        onProgress(event.loaded, event.total);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
        return;
      }
      const err = new Error(`HTTP ${xhr.status}`);
      err.status = xhr.status;
      err.responseText = xhr.responseText;
      reject(err);
    };

    xhr.ontimeout = () => {
      const err = new Error('Request timeout');
      err.kind = 'timeout';
      reject(err);
    };

    xhr.onerror = () => {
      const err = new Error('Network error');
      err.kind = 'network';
      err.status = 0;
      reject(err);
    };

    xhr.onabort = () => {
      const err = new Error('تم إلغاء عملية الرفع.');
      err.kind = 'network';
      reject(err);
    };

    xhr.send(formData);
  });
}

function buildApkFileKey(appId, file, versionStr) {
  return `${appId}::${versionStr}::${file.name}::${file.size}::${file.lastModified}`;
}

function getOrCreatePendingApkUpload(app, file) {
  const versionStr = slugify(els.verNumber.value) || 'release';
  const fileKey = buildApkFileKey(app.id, file, versionStr);

  if (state.pendingApkUpload && state.pendingApkUpload.fileKey === fileKey) {
    return state.pendingApkUpload;
  }

  const safeName = sanitizeFileName(file.name);
  const randomSuffix = Math.random().toString(36).slice(2, 10);
  // R2 API requires the Supabase app UUID as the first key segment.
  const objectPath = `${app.id}/${versionStr}/${Date.now()}_${randomSuffix}_${safeName}`;

  state.pendingApkUpload = {
    fileKey,
    file,
    objectPath,
    publicUrl: '',
    uploaded: false
  };
  return state.pendingApkUpload;
}

function setApkProgressUI(loaded, total, labelText = 'جاري الرفع...') {
  const pct = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 0;
  els.apkProgressWrap.classList.remove('hidden');
  els.apkProgressStatusLabel.textContent = labelText;
  els.apkProgressPercent.textContent = `${pct}%`;
  els.apkProgressBar.style.width = `${pct}%`;
  els.apkProgressText.textContent = total > 0
    ? `تم رفع ${formatFileSize(loaded)} من ${formatFileSize(total)}`
    : 'جاري تهيئة الاتصال...';
}

async function requestR2UploadTicket({ appId, file, version, key, accessToken }) {
  const response = await fetch('/api/r2-upload-url', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`
    },
    cache: 'no-store',
    body: JSON.stringify({
      app_id: appId,
      file_size: file.size,
      file_name: file.name,
      content_type: R2_APK_MIME,
      version,
      ...(key ? { key } : {})
    })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.ok || !payload.upload_url || !payload.key || !payload.download_url) {
    const err = new Error(payload.error || `تعذر تجهيز الرفع إلى Cloudflare R2 (HTTP ${response.status}).`);
    err.status = response.status;
    throw err;
  }
  return payload;
}

function uploadFileToR2(uploadUrl, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.timeout = XHR_UPLOAD_TIMEOUT_MS;
    xhr.setRequestHeader('Content-Type', R2_APK_MIME);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === 'function') {
        onProgress(event.loaded, event.total);
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
        return;
      }
      const err = new Error(`Cloudflare R2 upload failed (HTTP ${xhr.status}).`);
      err.status = xhr.status;
      reject(err);
    };
    xhr.ontimeout = () => {
      const err = new Error('Cloudflare R2 upload timed out.');
      err.kind = 'timeout';
      reject(err);
    };
    xhr.onerror = () => {
      const err = new Error('Network/CORS error while uploading to Cloudflare R2.');
      err.kind = 'network';
      reject(err);
    };
    xhr.onabort = () => {
      const err = new Error('تم إلغاء رفع الملف إلى Cloudflare R2.');
      err.kind = 'network';
      reject(err);
    };
    xhr.send(file);
  });
}

async function verifyR2Upload({ appId, key, fileSize, accessToken }) {
  const response = await fetch('/api/r2-verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`
    },
    cache: 'no-store',
    body: JSON.stringify({ app_id: appId, key, file_size: fileSize })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.ok || Number(payload.size) !== fileSize) {
    const err = new Error(payload.error || `تعذر التحقق من الملف داخل Cloudflare R2 (HTTP ${response.status}).`);
    err.status = response.status;
    throw err;
  }
  return payload;
}

async function runApkUploadFlow() {
  if (state.isUploading) return;
  showAlert(els.apkUploadStatus, '');
  els.apkUploadVerificationNote.classList.add('hidden');
  els.apkUploadVerificationNote.textContent = '';

  const app = state.apps.find((a) => String(a.id) === String(els.verAppId.value));
  if (!app) {
    showAlert(els.apkUploadStatus, 'يجب اختيار التطبيق الأساسي أولاً قبل رفع ملف APK.', 'warning');
    updateVersionUploadState();
    return;
  }

  const inputFile = els.apkFileInput.files && els.apkFileInput.files[0];
  const file = inputFile || (state.pendingApkUpload ? state.pendingApkUpload.file : null);
  if (!file) {
    showAlert(els.apkUploadStatus, 'اختر ملف APK أولاً قبل بدء الرفع.', 'warning');
    return;
  }
  if (!file.name.toLowerCase().endsWith('.apk') || file.size <= 0) {
    showAlert(els.apkUploadStatus, 'اختر ملف APK صالحاً وغير فارغ.', 'error');
    return;
  }
  if (file.size > MAX_APK_SIZE_BYTES) {
    showAlert(els.apkUploadStatus, `حجم الملف (${formatFileSize(file.size)}) يتجاوز الحد الأقصى الحالي (${formatFileSize(MAX_APK_SIZE_BYTES)}).`, 'error');
    return;
  }

  const pending = getOrCreatePendingApkUpload(app, file);
  state.isUploading = true;
  els.apkUploadBtn.disabled = true;
  els.apkRetryBtn.disabled = true;
  els.verSaveBtn.disabled = true;
  setApkProgressUI(0, file.size, 'جاري تجهيز اتصال Cloudflare R2...');

  try {
    const accessToken = await getFreshAdminAccessToken();
    const version = slugify(els.verNumber.value) || 'release';

    // First check whether a previous attempt already completed this exact R2 object.
    let ticket = await requestR2UploadTicket({
      appId: app.id, file, version, key: pending.objectPath, accessToken
    });
    try {
      await verifyR2Upload({ appId: app.id, key: ticket.key, fileSize: file.size, accessToken });
      pending.uploaded = true;
      pending.objectPath = ticket.key;
      pending.publicUrl = ticket.download_url;
      els.verDownloadUrl.value = ticket.download_url;
      els.verFileSize.value = String(file.size);
      setApkProgressUI(file.size, file.size, 'تم التحقق من الملف الموجود في R2');
      updateVersionFileHelpers();
      els.apkRetryBtn.classList.add('hidden');
      els.apkUploadVerificationNote.textContent = 'تم العثور على الملف والتحقق من حجمه داخل Cloudflare R2.';
      els.apkUploadVerificationNote.classList.remove('hidden');
      showAlert(els.apkUploadStatus, 'الملف موجود بالفعل في Cloudflare R2 وتمت تعبئة رابط التنزيل.', 'success');
      return;
    } catch (verifyExistingError) {
      // A missing object is expected on the first attempt; continue with the signed upload.
    }

    setApkProgressUI(0, file.size, 'جاري رفع APK مباشرة إلى Cloudflare R2...');
    await uploadFileToR2(ticket.upload_url, file, (loaded, total) => {
      setApkProgressUI(loaded, total, 'جاري الرفع مباشرة إلى Cloudflare R2...');
    });

    setApkProgressUI(file.size, file.size, 'اكتمل النقل، جاري التحقق من R2...');
    await verifyR2Upload({ appId: app.id, key: ticket.key, fileSize: file.size, accessToken });

    pending.objectPath = ticket.key;
    pending.uploaded = true;
    pending.publicUrl = ticket.download_url;
    els.verDownloadUrl.value = ticket.download_url;
    els.verFileSize.value = String(file.size);
    setApkProgressUI(file.size, file.size, 'اكتمل الرفع والتحقق على Cloudflare R2');
    updateVersionFileHelpers();
    els.apkRetryBtn.classList.add('hidden');
    els.apkUploadVerificationNote.textContent = `تم رفع الملف والتحقق من حجمه داخل Cloudflare R2. المسار: ${ticket.key}`;
    els.apkUploadVerificationNote.classList.remove('hidden');
    showAlert(els.apkUploadStatus, 'تم رفع ملف APK إلى Cloudflare R2 بنجاح وتعبئة رابط التنزيل تلقائياً.', 'success');
  } catch (err) {
    const classified = classifyStorageError(err, 'ملف APK');
    els.apkProgressStatusLabel.textContent = 'تعذر إكمال الرفع إلى R2';
    showAlert(els.apkUploadStatus, classified.message, 'error');
    els.apkUploadVerificationNote.textContent = 'لم يتم اعتماد الملف. بيانات النموذج والملف المختار محفوظة؛ يمكنك إعادة المحاولة.';
    els.apkUploadVerificationNote.classList.remove('hidden');
    if (pending.file) els.apkRetryBtn.classList.remove('hidden');
  } finally {
    state.isUploading = false;
    updateVersionUploadState();
  }
}

// ---------- Event Listeners ----------

document.querySelectorAll('.sidebar-nav, .mobile-section-tabs').forEach((navEl) => {
  navEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (!btn) return;
    switchTab(btn.getAttribute('data-tab'));
  });
});

document.addEventListener('click', (e) => {
  const subviewBtn = e.target.closest('[data-subview-target][data-subview]');
  if (subviewBtn) {
    setMobileSubview(
      subviewBtn.getAttribute('data-subview-target'),
      subviewBtn.getAttribute('data-subview')
    );
    return;
  }
  const cancelTargetBtn = e.target.closest('[data-form-cancel-target]');
  if (cancelTargetBtn) {
    const target = cancelTargetBtn.getAttribute('data-form-cancel-target');
    if (target === 'apps') {
      delete els.appSlug.dataset.manual;
      resetAppForm();
      setMobileSubview('apps', 'list');
    } else if (target === 'categories') {
      delete els.catSlug.dataset.manual;
      resetCategoryForm();
      setMobileSubview('categories', 'list');
    } else if (target === 'versions') {
      resetVersionForm();
      setMobileSubview('versions', 'list');
    }
    return;
  }
  const jumpBtn = e.target.closest('[data-jump-tab]');
  if (jumpBtn) {
    const targetTab = jumpBtn.getAttribute('data-jump-tab');
    if (targetTab === 'apps' && jumpBtn.closest('.welcome-banner')) {
      setMobileSubview('apps', 'form');
    }
    switchTab(targetTab);
    return;
  }
  const ovVerBtn = e.target.closest('[data-overview-app-versions]');
  if (ovVerBtn) {
    const id = ovVerBtn.getAttribute('data-overview-app-versions');
    state.selectedVersionAppId = String(id);
    els.versionAppSelect.value = String(id);
    if (!els.versionEditId.value) {
      els.verAppId.value = String(id);
    }
    updateVersionUploadState();
    renderVersionsList();
    setMobileSubview('versions', 'list');
    switchTab('versions');
  }
});

els.mobileMenuBtn.addEventListener('click', () => setMobileSidebarOpen(true));
els.sidebarCloseBtn.addEventListener('click', () => setMobileSidebarOpen(false));
els.sidebarBackdrop.addEventListener('click', () => setMobileSidebarOpen(false));

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && els.adminSidebar.classList.contains('is-open')) {
    setMobileSidebarOpen(false);
    els.mobileMenuBtn?.focus();
  }
});

// Keep focused form controls unobstructed by mobile virtual keyboards
document.addEventListener('focusin', (e) => {
  const field = e.target;
  if (!field || !field.matches || !field.matches('input, select, textarea')) return;
  const parentDetails = field.closest('details.form-collapsible');
  if (parentDetails && !parentDetails.open) {
    parentDetails.open = true;
  }
  if (window.innerWidth < 1200 && field.closest('.subview-form-card, dialog')) {
    setTimeout(() => {
      try {
        field.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch {
        // ignore scroll errors
      }
    }, 240);
  }
});

els.refreshDataBtn.addEventListener('click', async () => {
  const labelEl = els.refreshDataBtn.querySelector('.btn-label-desktop');
  els.refreshDataBtn.disabled = true;
  if (labelEl) labelEl.textContent = 'جاري التحديث...';
  try {
    await loadAllAdminData();
    showGlobalAlert('تم تحديث البيانات بنجاح.', 'success');
  } finally {
    els.refreshDataBtn.disabled = false;
    if (labelEl) labelEl.textContent = 'تحديث البيانات';
  }
});

if (els.analyticsRangeControls) {
  els.analyticsRangeControls.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-analytics-range]');
    if (!btn) return;
    const nextRange = btn.getAttribute('data-analytics-range') || '30d';
    state.analytics.range = nextRange;

    els.analyticsRangeControls.querySelectorAll('[data-analytics-range]').forEach((item) => {
      item.classList.toggle('active', item.getAttribute('data-analytics-range') === nextRange);
    });

    if (els.analyticsCustomDatesWrap) {
      els.analyticsCustomDatesWrap.classList.toggle('hidden', nextRange !== 'custom');
    }

    if (nextRange !== 'custom') {
      loadAnalyticsSummary();
    } else if (els.analyticsStartDate && els.analyticsEndDate && !els.analyticsStartDate.value) {
      const todayIso = getAdenDateString(new Date());
      const weekAgoIso = getAdenDateString(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000));
      els.analyticsStartDate.value = weekAgoIso;
      els.analyticsEndDate.value = todayIso;
    }
  });
}

if (els.analyticsApplyCustomBtn) {
  els.analyticsApplyCustomBtn.addEventListener('click', () => {
    state.analytics.range = 'custom';
    state.analytics.customStart = els.analyticsStartDate?.value || '';
    state.analytics.customEnd = els.analyticsEndDate?.value || '';
    loadAnalyticsSummary();
  });
}

if (els.analyticsRefreshBtn) {
  els.analyticsRefreshBtn.addEventListener('click', () => {
    loadAnalyticsSummary();
  });
}

if (els.copyAnalyticsSqlBtn) {
  els.copyAnalyticsSqlBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(PROPOSED_ANALYTICS_SQL);
      showGlobalAlert('تم نسخ سكربت SQL التأسيسي للتحليلات. الصقه في Supabase SQL Editor ثم اضغط Run.', 'success');
    } catch {
      showGlobalAlert('تعذر النسخ التلقائي — يمكنك نسخ سكربت SQL من الدليل المرفق.', 'warning');
    }
  });
}

els.quickAddAppBtn.addEventListener('click', () => {
  delete els.appSlug.dataset.manual;
  resetAppForm();
  setMobileSubview('apps', 'form');
  switchTab('apps');
  els.appName.focus();
});

// Login / Logout
els.loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  showAlert(els.loginMessage, '');
  els.loginSubmitBtn.disabled = true;
  els.loginSubmitBtn.textContent = 'جاري التحقق...';

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: els.loginEmail.value.trim(),
      password: els.loginPassword.value
    });

    if (error) {
      throw error;
    }

    if (!data?.session?.user) {
      throw new Error('تم قبول الطلب لكن لم يتم استلام جلسة دخول صالحة. حاول مرة أخرى.');
    }

    // Verify the returned session directly after signInWithPassword resolves.
    // Do not depend on onAuthStateChange for the login hand-off: Supabase invokes
    // that callback while its auth lock is held, so database work must happen here,
    // outside the callback.
    await verifyAdminAndBoot(data.session);
  } catch (err) {
    console.error('Admin sign-in/verification failed:', err);
    showAlert(els.loginMessage, `تعذر إكمال تسجيل الدخول: ${err.message || 'تحقق من الاتصال والصلاحيات ثم حاول مرة أخرى'}`, 'error');
    if (!state.profile || state.profile.role !== 'admin') {
      showView('auth');
    }
  } finally {
    els.loginSubmitBtn.disabled = false;
    els.loginSubmitBtn.textContent = 'دخول إلى لوحة الإدارة';
  }
});

async function handleSignOut() {
  authCheckSeq += 1;
  dataLoadSeq += 1;
  isForcingSignOut = true;
  try {
    await supabase.auth.signOut();
  } finally {
    isForcingSignOut = false;
    state.session = null;
    clearAdminState();
    els.loginForm.reset();
    showAlert(els.loginMessage, '');
    showView('auth');
  }
}

els.signOutBtn.addEventListener('click', handleSignOut);
els.deniedSignOutBtn.addEventListener('click', handleSignOut);

// Auto-slug helpers & Live Form Previews
els.appNameEn.addEventListener('input', () => {
  if (!els.appEditId.value && !els.appSlug.dataset.manual) {
    els.appSlug.value = slugify(els.appNameEn.value);
  }
});
els.appSlug.addEventListener('input', () => {
  els.appSlug.dataset.manual = els.appSlug.value.trim() ? '1' : '';
});
els.appIconUrl.addEventListener('input', () => {
  if (!state.pendingAppIcon || state.pendingAppIcon.uploaded) {
    clearPendingAppIcon();
  }
  updateAppIconPreview();
});

// Mobile Logo Uploader & Interactive Square Cropper Events
els.appScreenshotGalleryBtn.addEventListener('click', () => els.appScreenshotFiles.click());
els.appScreenshotCameraBtn.addEventListener('click', () => els.appScreenshotCameraInput.click());
els.appScreenshotFiles.addEventListener('change', () => {
  stageAppScreenshotFiles(els.appScreenshotFiles.files);
  els.appScreenshotFiles.value = '';
});
els.appScreenshotCameraInput.addEventListener('change', () => {
  stageAppScreenshotFiles(els.appScreenshotCameraInput.files);
  els.appScreenshotCameraInput.value = '';
});
els.appScreenshotPreview.addEventListener('click', (event) => {
  const removeBtn = event.target.closest('[data-remove-app-screenshot]');
  if (!removeBtn) return;
  const index = Number(removeBtn.dataset.removeAppScreenshot);
  const item = state.pendingAppScreenshots[index];
  if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
  state.pendingAppScreenshots.splice(index, 1);
  renderPendingAppScreenshots();
});

els.appExistingScreenshotPreview?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-existing-screenshot-action]');
  if (!button) return;
  const index = Number(button.dataset.index);
  const action = button.dataset.existingScreenshotAction;
  const item = state.currentAppScreenshots[index];
  if (!item) return;
  if (action === 'remove') {
    if (!window.confirm('إزالة هذه الصورة من التطبيق؟ سيتم حفظ الإزالة عند الضغط على «تحديث التطبيق».')) return;
    if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    state.currentAppScreenshots.splice(index, 1);
  } else if (action === 'up' && index > 0) {
    [state.currentAppScreenshots[index - 1], state.currentAppScreenshots[index]] = [state.currentAppScreenshots[index], state.currentAppScreenshots[index - 1]];
  } else if (action === 'down' && index < state.currentAppScreenshots.length - 1) {
    [state.currentAppScreenshots[index + 1], state.currentAppScreenshots[index]] = [state.currentAppScreenshots[index], state.currentAppScreenshots[index + 1]];
  } else if (action === 'replace') {
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp';
    picker.onchange = () => {
      const file = picker.files && picker.files[0];
      if (!file) return;
      const mime = String(file.type || '').toLowerCase();
      const extOk = /\.(png|jpe?g|webp)$/i.test(file.name || '');
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(mime) && !extOk) {
        showGlobalAlert('صيغة الصورة غير مدعومة. استخدم PNG أو JPG أو WEBP.', 'error');
        return;
      }
      if (!file.size || file.size > MAX_APP_SCREENSHOT_SIZE_BYTES) {
        showGlobalAlert('حجم الصورة فارغ أو يتجاوز 8 MB.', 'error');
        return;
      }
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      item.replacementFile = file;
      item.previewUrl = URL.createObjectURL(file);
      renderCurrentAppScreenshots();
    };
    picker.click();
    return;
  }
  renderCurrentAppScreenshots();
});

els.appIconGalleryBtn.addEventListener('click', () => els.appIconFileInput.click());
els.appIconCameraBtn.addEventListener('click', () => els.appIconCameraInput.click());
els.appIconFileInput.addEventListener('change', () => {
  const file = els.appIconFileInput.files && els.appIconFileInput.files[0];
  if (file) handleAppIconPicked(file);
});
els.appIconCameraInput.addEventListener('change', () => {
  const file = els.appIconCameraInput.files && els.appIconCameraInput.files[0];
  if (file) handleAppIconPicked(file);
});

els.appIconCropBtn.addEventListener('click', () => {
  if (!state.pendingIconSource) return;
  state.cropTarget = 'app';
  els.iconCropZoom.value = String(state.pendingIconSource.zoom || 1);
  renderIconCropCanvas();
  els.iconCropDialog.showModal();
});

let cropDragState = null;
els.iconCropCanvas.addEventListener('pointerdown', (e) => {
  const src = getActiveCropSource();
  if (!src) return;
  els.iconCropCanvas.setPointerCapture(e.pointerId);
  cropDragState = {
    pointerId: e.pointerId,
    startX: e.clientX,
    startY: e.clientY,
    origOffsetX: src.offsetX,
    origOffsetY: src.offsetY
  };
});

els.iconCropCanvas.addEventListener('pointermove', (e) => {
  const src = getActiveCropSource();
  if (!cropDragState || !src || e.pointerId !== cropDragState.pointerId) return;
  const rect = els.iconCropCanvas.getBoundingClientRect();
  const scaleRatio = rect.width ? (els.iconCropCanvas.width / rect.width) : 1;
  src.offsetX = cropDragState.origOffsetX + (e.clientX - cropDragState.startX) * scaleRatio;
  src.offsetY = cropDragState.origOffsetY + (e.clientY - cropDragState.startY) * scaleRatio;
  renderIconCropCanvas();
});

const endCropDrag = (e) => {
  if (cropDragState && e.pointerId === cropDragState.pointerId) {
    cropDragState = null;
  }
};
els.iconCropCanvas.addEventListener('pointerup', endCropDrag);
els.iconCropCanvas.addEventListener('pointercancel', endCropDrag);

els.iconCropZoom.addEventListener('input', () => {
  const src = getActiveCropSource();
  if (!src) return;
  src.zoom = Math.max(1, Math.min(3, Number(els.iconCropZoom.value) || 1));
  renderIconCropCanvas();
});

els.iconCropResetBtn.addEventListener('click', () => {
  const src = getActiveCropSource();
  if (!src) return;
  src.zoom = 1;
  src.offsetX = 0;
  src.offsetY = 0;
  els.iconCropZoom.value = '1';
  renderIconCropCanvas();
});

els.iconCropApplyBtn.addEventListener('click', async () => {
  const src = getActiveCropSource();
  if (!src) return;
  els.iconCropApplyBtn.disabled = true;
  try {
    const prepared = await exportCroppedAppIconBlob(src);
    if (state.cropTarget === 'avatar') {
      stagePreparedDevAvatar(prepared);
    } else {
      stagePreparedAppIcon(prepared);
    }
    els.iconCropDialog.close();
  } catch (err) {
    const statusTarget = state.cropTarget === 'avatar' ? els.devAvatarUploadStatus : els.appIconUploadStatus;
    showAlert(statusTarget, err.message || 'تعذر قص وتجهيز الصورة.', 'error');
    els.iconCropDialog.close();
  } finally {
    els.iconCropApplyBtn.disabled = false;
  }
});

els.iconCropCancelBtn.addEventListener('click', () => {
  els.iconCropDialog.close();
  if (state.cropTarget === 'avatar') {
    if (!state.pendingAvatar) clearPendingAvatar();
  } else if (!state.pendingAppIcon) {
    clearPendingAppIcon();
  }
});

els.iconCropDialog.addEventListener('cancel', () => {
  if (state.cropTarget === 'avatar') {
    if (!state.pendingAvatar) clearPendingAvatar();
  } else if (!state.pendingAppIcon) {
    clearPendingAppIcon();
  }
});

els.appIconUploadBtn.addEventListener('click', async () => {
  try {
    await uploadStagedAppIcon();
  } catch {
    // message already displayed in appIconUploadStatus
  }
});
els.appIconRemoveBtn.addEventListener('click', () => {
  clearPendingAppIcon();
  els.appIconUrl.value = '';
  els.appIconFileInfo.textContent = 'PNG أو JPG أو WEBP بحد أقصى 2 MB — مع أداة قص تفاعلية مربعة دون تشويه.';
  showAlert(els.appIconUploadStatus, '');
  updateAppIconPreview();
});

// Developer Avatar Uploader & Profile Settings Events
if (els.devAvatarUrl) {
  els.devAvatarUrl.addEventListener('input', () => {
    if (!state.pendingAvatar || state.pendingAvatar.uploaded) {
      clearPendingAvatar();
    }
    updateDevAvatarPreview();
  });
}
if (els.devAvatarGalleryBtn) {
  els.devAvatarGalleryBtn.addEventListener('click', () => els.devAvatarFileInput.click());
}
if (els.devAvatarCameraBtn) {
  els.devAvatarCameraBtn.addEventListener('click', () => els.devAvatarCameraInput.click());
}
if (els.devAvatarFileInput) {
  els.devAvatarFileInput.addEventListener('change', () => {
    const file = els.devAvatarFileInput.files && els.devAvatarFileInput.files[0];
    if (file) handleDevAvatarPicked(file);
  });
}
if (els.devAvatarCameraInput) {
  els.devAvatarCameraInput.addEventListener('change', () => {
    const file = els.devAvatarCameraInput.files && els.devAvatarCameraInput.files[0];
    if (file) handleDevAvatarPicked(file);
  });
}
if (els.devAvatarCropBtn) {
  els.devAvatarCropBtn.addEventListener('click', () => {
    if (!state.pendingAvatarSource) return;
    state.cropTarget = 'avatar';
    els.iconCropZoom.value = String(state.pendingAvatarSource.zoom || 1);
    renderIconCropCanvas();
    els.iconCropDialog.showModal();
  });
}
if (els.devAvatarUploadBtn) {
  els.devAvatarUploadBtn.addEventListener('click', async () => {
    try {
      await uploadStagedDevAvatar();
    } catch {
      // status shown in devAvatarUploadStatus
    }
  });
}
if (els.devAvatarRemoveBtn) {
  els.devAvatarRemoveBtn.addEventListener('click', () => {
    clearPendingAvatar();
    els.devAvatarUrl.value = '';
    els.devAvatarFileInfo.textContent = 'PNG أو JPG أو WEBP بحد أقصى 2 MB — مع قص مربع متناسب.';
    showAlert(els.devAvatarUploadStatus, '');
    updateDevAvatarPreview();
  });
}
if (els.copyProfileSqlBtn) {
  els.copyProfileSqlBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(PROPOSED_PROFILE_SQL);
      showGlobalAlert('تم نسخ كود SQL المقترح لإنشاء جدول developer_settings.', 'success');
    } catch {
      showGlobalAlert('تعذر النسخ التلقائي — يمكنك نسخ الكود من الملخص النهائي.', 'warning');
    }
  });
}

if (els.copyPlatformSqlBtn) {
  els.copyPlatformSqlBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(PROPOSED_PLATFORM_SETTINGS_SQL);
      showGlobalAlert('تم نسخ كود SQL لإنشاء جدول platform_settings.', 'success');
    } catch {
      showGlobalAlert('تعذر النسخ التلقائي — راجع ملف platform_settings_migration.sql.', 'warning');
    }
  });
}

if (els.socialNewPlatform) {
  els.socialNewPlatform.addEventListener('change', () => {
    syncSocialPlatformSelectOptions();
  });
}

if (els.socialAddOrUpdateBtn) {
  els.socialAddOrUpdateBtn.addEventListener('click', () => {
    showAlert(els.socialFormAlert, '');
    const platform = normalizePlatformKey(els.socialNewPlatform?.value || 'other');
    const rawUrl = (els.socialNewUrl?.value || '').trim();
    const customLabel = (els.socialNewLabel?.value || '').trim();
    const check = validateAndFormatSocialValue(platform, rawUrl);
    if (!check.valid) {
      showAlert(els.socialFormAlert, check.error, 'error');
      return;
    }

    if (state.editingSocialId) {
      state.developerSocialLinks = state.developerSocialLinks.map((item) => {
        if (String(item.id) !== String(state.editingSocialId)) return item;
        return {
          ...item,
          platform,
          url: check.value,
          href: check.href,
          isExternal: check.isExternal,
          label: customLabel
        };
      });
    } else {
      const nextOrder = state.developerSocialLinks.length + 1;
      const newId = `${platform}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      state.developerSocialLinks.push({
        id: newId,
        platform,
        url: check.value,
        href: check.href,
        isExternal: check.isExternal,
        label: customLabel,
        enabled: true,
        order: nextOrder
      });
    }

    state.developerSocialLinks = state.developerSocialLinks.map((item, i) => ({ ...item, order: i + 1 }));
    resetSocialLinkInputBar();
    renderSocialLinksManager();
  });
}

if (els.socialCancelEditBtn) {
  els.socialCancelEditBtn.addEventListener('click', () => {
    resetSocialLinkInputBar();
  });
}

if (els.socialLinksList) {
  els.socialLinksList.addEventListener('click', (e) => {
    const toggleBtn = e.target.closest('[data-social-toggle]');
    if (toggleBtn) {
      const id = toggleBtn.getAttribute('data-social-toggle');
      state.developerSocialLinks = state.developerSocialLinks.map((item) => (
        String(item.id) === String(id) ? { ...item, enabled: item.enabled === false } : item
      ));
      renderSocialLinksManager();
      return;
    }

    const moveBtn = e.target.closest('[data-social-move]');
    if (moveBtn) {
      const id = moveBtn.getAttribute('data-social-id');
      const delta = Number(moveBtn.getAttribute('data-social-move'));
      const list = [...state.developerSocialLinks];
      const idx = list.findIndex((item) => String(item.id) === String(id));
      const targetIdx = idx + delta;
      if (idx >= 0 && targetIdx >= 0 && targetIdx < list.length) {
        const [moved] = list.splice(idx, 1);
        list.splice(targetIdx, 0, moved);
        state.developerSocialLinks = list.map((item, i) => ({ ...item, order: i + 1 }));
        renderSocialLinksManager();
      }
      return;
    }

    const editBtn = e.target.closest('[data-social-edit]');
    if (editBtn) {
      const id = editBtn.getAttribute('data-social-edit');
      const found = state.developerSocialLinks.find((item) => String(item.id) === String(id));
      if (!found) return;
      state.editingSocialId = found.id;
      if (els.socialNewPlatform) els.socialNewPlatform.value = found.platform;
      syncSocialPlatformSelectOptions();
      if (els.socialNewUrl) els.socialNewUrl.value = found.url;
      if (els.socialNewLabel) els.socialNewLabel.value = found.label || '';
      if (els.socialAddOrUpdateBtn) els.socialAddOrUpdateBtn.textContent = 'تحديث الرابط';
      if (els.socialCancelEditBtn) els.socialCancelEditBtn.classList.remove('hidden');
      showAlert(els.socialFormAlert, '');
      return;
    }

    const delBtn = e.target.closest('[data-social-delete]');
    if (delBtn) {
      const id = delBtn.getAttribute('data-social-delete');
      if (String(state.editingSocialId) === String(id)) {
        resetSocialLinkInputBar();
      }
      state.developerSocialLinks = state.developerSocialLinks
        .filter((item) => String(item.id) !== String(id))
        .map((item, i) => ({ ...item, order: i + 1 }));
      renderSocialLinksManager();
    }
  });
}

if (els.developerProfileForm) {
  els.developerProfileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.devProfileSaveBtn.disabled = true;
    try {
      if (state.pendingAvatar && !state.pendingAvatar.uploaded) {
        await uploadStagedDevAvatar();
      }

      const displayName = els.devDisplayName.value.trim();
      if (!displayName) {
        throw new Error('الاسم المعروض للمطور مطلوب.');
      }

      const avatarUrl = els.devAvatarUrl.value.trim();
      if (avatarUrl && !safeURL(avatarUrl)) {
        throw new Error('رابط الصورة الشخصية يجب أن يبدأ بـ https:// أو http://');
      }

      const email = els.devEmail.value.trim();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new Error('صيغة البريد الإلكتروني غير صالحة.');
      }

      const socialLinksPayload = serializeSocialLinksData(state.developerSocialLinks);

      const skills = els.devSkills.value
        .split(/[\n,،]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const defaultView = ['grid', 'list', 'cards'].includes(els.devDefaultViewMode.value)
        ? els.devDefaultViewMode.value
        : 'grid';

      const payload = {
        id: 1,
        display_name: displayName,
        headline: els.devHeadline.value.trim() || null,
        bio: els.devBio.value.trim() || null,
        avatar_url: avatarUrl || null,
        skills,
        email: email || null,
        phone: els.devPhone.value.trim() || null,
        whatsapp: els.devWhatsapp.value.trim() || null,
        social_links: socialLinksPayload,
        default_view_mode: defaultView,
        updated_at: new Date().toISOString()
      };

      const { error } = await supabase
        .from('developer_settings')
        .upsert(payload, { onConflict: 'id' });

      if (error) {
        if (isMissingRelationError(error)) {
          state.profileTableMissing = true;
          if (els.profileSchemaNotice) els.profileSchemaNotice.classList.remove('hidden');
          throw new Error('جدول developer_settings غير موجود بعد في Supabase. يرجى تنفيذ كود SQL المقترح أولاً.');
        }
        throw error;
      }

      state.profileTableMissing = false;
      state.developerSettings = payload;
      if (els.platformDefaultViewSelect) {
        els.platformDefaultViewSelect.value = defaultView;
      }
      showGlobalAlert('تم حفظ إعدادات الملف الشخصي والروابط الاجتماعية بنجاح.', 'success');
      await loadAllAdminData();
    } catch (err) {
      showGlobalAlert(`تعذر حفظ الملف الشخصي: ${err.message}`, 'error');
    } finally {
      els.devProfileSaveBtn.disabled = false;
    }
  });
}
if (els.platformViewForm) {
  els.platformViewForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!els.platformViewSaveBtn) return;
    els.platformViewSaveBtn.disabled = true;
    try {
      const selectedView = ['grid', 'list', 'cards'].includes(els.platformDefaultViewSelect.value)
        ? els.platformDefaultViewSelect.value
        : 'grid';
      const current = state.developerSettings || {};
      const payload = {
        id: 1,
        display_name: (current.display_name || els.devDisplayName?.value || 'Nasser Mokhter').trim() || 'Nasser Mokhter',
        headline: current.headline ?? null,
        bio: current.bio ?? null,
        avatar_url: current.avatar_url ?? null,
        skills: Array.isArray(current.skills) ? current.skills : [],
        email: current.email ?? null,
        phone: current.phone ?? null,
        whatsapp: current.whatsapp ?? null,
        social_links: current.social_links && typeof current.social_links === 'object' ? current.social_links : {},
        default_view_mode: selectedView,
        updated_at: new Date().toISOString()
      };

      const { error } = await supabase
        .from('developer_settings')
        .upsert(payload, { onConflict: 'id' });

      if (error) {
        if (isMissingRelationError(error)) {
          state.profileTableMissing = true;
          if (els.profileSchemaNotice) els.profileSchemaNotice.classList.remove('hidden');
          throw new Error('جدول developer_settings غير موجود بعد في Supabase. يرجى تنفيذ كود SQL المقترح أولاً.');
        }
        throw error;
      }

      state.profileTableMissing = false;
      state.developerSettings = payload;
      if (els.devDefaultViewMode) els.devDefaultViewMode.value = selectedView;
      showGlobalAlert('تم تحديث طريقة العرض الافتراضية للمنصة بنجاح.', 'success');
      await loadAllAdminData();
    } catch (err) {
      showGlobalAlert(`تعذر حفظ إعداد العرض: ${err.message}`, 'error');
    } finally {
      els.platformViewSaveBtn.disabled = false;
    }
  });
}
if (els.featuredOrderList) {
  els.featuredOrderList.addEventListener('click', async (e) => {
    const featBtn = e.target.closest('[data-feat-toggle]');
    if (featBtn) {
      const id = featBtn.getAttribute('data-feat-toggle');
      const app = state.apps.find((a) => String(a.id) === String(id));
      if (!app) return;
      featBtn.disabled = true;
      try {
        const nextFeatured = !app.featured;
        const { error } = await supabase
          .from('apps')
          .update({ featured: nextFeatured, updated_at: new Date().toISOString() })
          .eq('id', id);
        if (error) throw error;
        showGlobalAlert(
          nextFeatured ? `تم تمييز "${app.name}" في الواجهة الرئيسية.` : `تم إلغاء تمييز "${app.name}".`,
          'success'
        );
        await loadAllAdminData();
      } catch (err) {
        showGlobalAlert(`تعذر تحديث التمييز: ${err.message}`, 'error');
      } finally {
        featBtn.disabled = false;
      }
      return;
    }

    const moveBtn = e.target.closest('[data-feat-move]');
    if (moveBtn) {
      const id = moveBtn.getAttribute('data-feat-id');
      const delta = Number(moveBtn.getAttribute('data-feat-move'));
      const app = state.apps.find((a) => String(a.id) === String(id));
      if (!app) return;
      moveBtn.disabled = true;
      try {
        const nextOrder = (Number(app.sort_order) || 0) + delta;
        const { error } = await supabase
          .from('apps')
          .update({ sort_order: nextOrder, updated_at: new Date().toISOString() })
          .eq('id', id);
        if (error) throw error;
        await loadAllAdminData();
      } catch (err) {
        showGlobalAlert(`تعذر تحديث الترتيب: ${err.message}`, 'error');
      } finally {
        moveBtn.disabled = false;
      }
    }
  });
}

els.catNameEn.addEventListener('input', () => {
  if (!els.categoryEditId.value && !els.catSlug.dataset.manual) {
    els.catSlug.value = slugify(els.catNameEn.value);
  }
});
els.catSlug.addEventListener('input', () => {
  els.catSlug.dataset.manual = els.catSlug.value.trim() ? '1' : '';
});

els.verFileSize.addEventListener('input', updateVersionFileHelpers);
els.verDownloadUrl.addEventListener('input', updateVersionFileHelpers);

// App Form Submit (auto-uploads staged icon if needed)
els.appForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!state.categories.length) {
    showGlobalAlert('يرجى إضافة تصنيف واحد على الأقل قبل إضافة تطبيق.', 'warning');
    return;
  }

  els.appSaveBtn.disabled = true;
  try {
    if (state.pendingAppIcon && !state.pendingAppIcon.uploaded) {
      await uploadStagedAppIcon();
    }

    const iconUrl = els.appIconUrl.value.trim();
    if (iconUrl && !safeURL(iconUrl)) {
      throw new Error('رابط الأيقونة يجب أن يبدأ بـ https:// أو http://');
    }

    const editId = els.appEditId.value;
    const appId = editId || crypto.randomUUID();
    const manualScreenshots = parseScreenshotsInput(els.appScreenshots.value);
    const slugValue = slugify(els.appSlug.value);
    if (!slugValue) {
      throw new Error('المعرف اللطيف (Slug) غير صالح. استخدم حروفاً إنجليزية وأرقاماً وشرطات فقط.');
    }

    const platformValue = String(els.appPlatform.value || '').trim().toLowerCase();
    if (!ALLOWED_PLATFORMS.includes(platformValue)) {
      throw new Error('قيمة المنصة غير صالحة.');
    }

    const retainedScreenshots = editId ? await getSavedAppScreenshotUrls(appId) : [];
    const uploadedScreenshots = await uploadPendingAppScreenshots(appId);
    const screenshots = [...retainedScreenshots, ...manualScreenshots, ...uploadedScreenshots];
    const payload = {
      ...(editId ? {} : { id: appId }),
      category_id: els.appCategoryId.value,
      name: els.appName.value.trim(),
      name_en: els.appNameEn.value.trim() || null,
      slug: slugValue,
      short_description: els.appShortDesc.value.trim() || null,
      description: els.appDesc.value.trim() || null,
      icon_url: iconUrl || null,
      screenshots: screenshots.length ? screenshots : null,
      platform: platformValue,
      status: els.appStatus.value,
      featured: els.appFeatured.checked,
      sort_order: Number(els.appSortOrder.value) || 0,
      updated_at: new Date().toISOString()
    };

    if (editId) {
      const { error } = await supabase.from('apps').update(payload).eq('id', editId);
      if (error) throw error;
      showGlobalAlert('تم تحديث بيانات التطبيق بنجاح.', 'success');
    } else {
      const { error } = await supabase.from('apps').insert(payload);
      if (error) throw error;
      showGlobalAlert('تمت إضافة التطبيق بنجاح.', 'success');
    }

    delete els.appSlug.dataset.manual;
    resetAppForm();
    await loadAllAdminData();
  } catch (err) {
    showGlobalAlert(`تعذر حفظ التطبيق: ${err.message}`, 'error');
  } finally {
    els.appSaveBtn.disabled = false;
  }
});

els.appCancelEditBtn.addEventListener('click', () => {
  delete els.appSlug.dataset.manual;
  resetAppForm();
});

// Apps Search & Filters
els.appsSearchInput.addEventListener('input', renderAppsList);
els.appsStatusFilter.addEventListener('change', renderAppsList);
els.appsCategoryFilter.addEventListener('change', renderAppsList);

// Apps List & Shared Management Actions
function handleEditApp(id) {
  const app = state.apps.find((a) => String(a.id) === String(id));
  if (!app) return;

  clearPendingAppIcon();
  clearPendingAppScreenshots();
  clearCurrentAppScreenshots();
  showAlert(els.appIconUploadStatus, '');
  els.appIconFileInfo.textContent = app.icon_url
    ? 'الشعار الحالي معروض أعلاه. يمكنك استبداله من المعرض أو الكاميرا أو إزالته.'
    : 'PNG أو JPG أو WEBP بحد أقصى 2 MB — يُضبط تلقائياً بمقاس مربع متناسب.';

  els.appEditId.value = app.id;
  els.appName.value = app.name || '';
  els.appNameEn.value = app.name_en || '';
  els.appSlug.value = app.slug || '';
  els.appSlug.dataset.manual = '1';
  els.appCategoryId.value = app.category_id || '';
  els.appPlatform.value = normalizePlatform(app.platform);
  els.appStatus.value = app.status || 'draft';
  els.appSortOrder.value = String(app.sort_order ?? 0);
  els.appIconUrl.value = app.icon_url || '';
  els.appShortDesc.value = app.short_description || '';
  els.appDesc.value = app.description || '';
  els.appScreenshots.value = '';
  state.currentAppScreenshots = (Array.isArray(app.screenshots) ? app.screenshots : parseScreenshotsInput(app.screenshots || '')).map((url) => ({ url: String(url) }));
  renderCurrentAppScreenshots();
  els.appFeatured.checked = Boolean(app.featured);
  els.appFormTitle.textContent = `تعديل: ${app.name}`;
  els.appSaveBtn.textContent = 'تحديث التطبيق';
  els.appCancelEditBtn.classList.remove('hidden');
  if (els.appMediaSection) els.appMediaSection.open = true;
  if (els.appDescSection) els.appDescSection.open = true;
  updateAppIconPreview();
  setMobileSubview('apps', 'form');
  els.appForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function handleOpenAppVersions(id) {
  state.selectedVersionAppId = String(id);
  els.versionAppSelect.value = String(id);
  if (!els.versionEditId.value) {
    els.verAppId.value = String(id);
  }
  updateVersionUploadState();
  renderVersionsList();
  setMobileSubview('versions', 'list');
  switchTab('versions');
}

async function handleToggleAppFeatured(id, triggerBtn = null) {
  const app = state.apps.find((a) => String(a.id) === String(id));
  if (!app) return;

  if (triggerBtn) triggerBtn.disabled = true;
  try {
    const nextFeatured = !app.featured;
    const { error } = await supabase
      .from('apps')
      .update({ featured: nextFeatured, updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error) throw error;
    showGlobalAlert(
      nextFeatured ? `تم تمييز "${app.name}" في الواجهة الرئيسية.` : `تم إلغاء تمييز "${app.name}".`,
      'success'
    );
    await loadAllAdminData();
  } catch (err) {
    showGlobalAlert(`تعذر تحديث التمييز: ${err.message}`, 'error');
  } finally {
    if (triggerBtn) triggerBtn.disabled = false;
  }
}

async function handleChangeAppStatus(id, nextStatus, triggerBtn = null) {
  const app = state.apps.find((a) => String(a.id) === String(id));
  if (!app) return;

  const actionWord =
    nextStatus === 'published' ? 'نشر' : nextStatus === 'draft' ? 'تحويل لمسودة' : 'أرشفة';
  const confirmed = await confirmAction(
    `${actionWord} التطبيق`,
    `هل تريد ${actionWord} تطبيق "${app.name}"؟`,
    actionWord
  );
  if (!confirmed) return;

  if (triggerBtn) triggerBtn.disabled = true;
  try {
    const { error } = await supabase
      .from('apps')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error) throw error;
    showGlobalAlert(`تم تحديث حالة "${app.name}" بنجاح.`, 'success');
    await loadAllAdminData();
  } catch (err) {
    showGlobalAlert(`فشل تغيير الحالة: ${err.message}`, 'error');
  } finally {
    if (triggerBtn) triggerBtn.disabled = false;
  }
}

async function handleDeleteApp(id, triggerBtn = null) {
  const app = state.apps.find((a) => String(a.id) === String(id));
  if (!app) return;

  const linkedVersions = state.versions.filter((v) => String(v.app_id) === String(id)).length;
  const extraNote = linkedVersions > 0
    ? ` تنبيه: يوجد ${linkedVersions} إصدار وسجلات تحليلية مرتبطة بهذا التطبيق، وقاعدة البيانات تحمي السجلات التاريخية من الحذف النهائي (يفضّل الأرشفة لإخفائه من المتجر مع حفظ الإحصائيات).`
    : ' إذا وُجدت سجلات زيارات أو تنزيلات تاريخية لهذا التطبيق فستمنع قاعدة البيانات الحذف النهائي لحماية الإحصائيات (يفضّل الأرشفة).';

  const confirmed = await confirmAction(
    'تأكيد حذف التطبيق',
    `هل أنت متأكد من محاولة حذف تطبيق "${app.name}"؟${extraNote}`,
    'حذف نهائي',
    true
  );
  if (!confirmed) return;

  if (triggerBtn) triggerBtn.disabled = true;
  try {
    const { error } = await supabase.from('apps').delete().eq('id', id);
    if (error) throw error;
    if (els.appEditId.value === String(id)) resetAppForm();
    showGlobalAlert(`تم حذف تطبيق "${app.name}".`, 'success');
    await loadAllAdminData();
  } catch (err) {
    const errCode = String(err?.code || '');
    const errMsg = String(err?.message || '');
    const isFkProtected =
      errCode === '23503' ||
      errMsg.toLowerCase().includes('foreign key') ||
      errMsg.toLowerCase().includes('violates');

    if (isFkProtected && app.status !== 'archived') {
      const archiveInstead = await confirmAction(
        'السجلات التاريخية محمية',
        `لا يمكن حذف "${app.name}" لوجود إصدارات أو سجلات تحليلات تاريخية مرتبطة به. هل تريد أرشفته الآن لإخفائه من المتجر مع الحفاظ على جميع الإحصائيات؟`,
        'أرشفة التطبيق',
        false
      );
      if (archiveInstead) {
        const { error: archErr } = await supabase
          .from('apps')
          .update({ status: 'archived', updated_at: new Date().toISOString() })
          .eq('id', id);
        if (!archErr) {
          showGlobalAlert(`تمت أرشفة "${app.name}" وحفظ سجلاته التحليلية.`, 'success');
          await loadAllAdminData();
          return;
        }
      }
    }
    showGlobalAlert(
      isFkProtected
        ? `تعذر حذف "${app.name}" لحماية السجلات التاريخية المرتبطة به. استخدم الأرشفة لإخفائه من المتجر.`
        : `تعذر حذف التطبيق: ${errMsg}`,
      'warning'
    );
  } finally {
    if (triggerBtn) triggerBtn.disabled = false;
  }
}

els.appsListContainer.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const trigger = e.target.closest('[data-app-details]');
  if (!trigger) return;
  e.preventDefault();
  openAppDetailsModal(trigger.getAttribute('data-app-details'));
});

els.appsListContainer.addEventListener('click', async (e) => {
  const manageBtn = e.target.closest('[data-app-manage]');
  if (manageBtn) {
    openAppActionsMenu(manageBtn.getAttribute('data-app-manage'));
    return;
  }

  const featToggleBtn = e.target.closest('[data-app-featured-toggle]');
  if (featToggleBtn) {
    await handleToggleAppFeatured(featToggleBtn.getAttribute('data-app-featured-toggle'), featToggleBtn);
    return;
  }

  const detailsBtn = e.target.closest('[data-app-details]');
  if (detailsBtn) {
    openAppDetailsModal(detailsBtn.getAttribute('data-app-details'));
    return;
  }

  const editBtn = e.target.closest('[data-app-edit]');
  if (editBtn) {
    handleEditApp(editBtn.getAttribute('data-app-edit'));
    return;
  }

  const versionsBtn = e.target.closest('[data-app-versions]');
  if (versionsBtn) {
    handleOpenAppVersions(versionsBtn.getAttribute('data-app-versions'));
    return;
  }

  const statusBtn = e.target.closest('[data-app-status]');
  if (statusBtn) {
    await handleChangeAppStatus(
      statusBtn.getAttribute('data-app-id'),
      statusBtn.getAttribute('data-app-status'),
      statusBtn
    );
    return;
  }

  const deleteBtn = e.target.closest('[data-app-delete]');
  if (deleteBtn) {
    await handleDeleteApp(deleteBtn.getAttribute('data-app-delete'), deleteBtn);
  }
});

// App Actions Menu Dialog Events
if (els.appActionsCloseBtn && els.appActionsDialog) {
  els.appActionsCloseBtn.addEventListener('click', () => els.appActionsDialog.close());
  els.appActionsDialog.addEventListener('click', (e) => {
    if (e.target === els.appActionsDialog) {
      els.appActionsDialog.close();
    }
  });
}

if (els.appActionsBody && els.appActionsDialog) {
  els.appActionsBody.addEventListener('click', async (e) => {
    const editBtn = e.target.closest('[data-menu-edit]');
    if (editBtn) {
      const id = editBtn.getAttribute('data-menu-edit');
      els.appActionsDialog.close();
      handleEditApp(id);
      return;
    }

    const versionsBtn = e.target.closest('[data-menu-versions]');
    if (versionsBtn) {
      const id = versionsBtn.getAttribute('data-menu-versions');
      els.appActionsDialog.close();
      handleOpenAppVersions(id);
      return;
    }

    const detailsBtn = e.target.closest('[data-menu-details]');
    if (detailsBtn) {
      const id = detailsBtn.getAttribute('data-menu-details');
      els.appActionsDialog.close();
      openAppDetailsModal(id);
      return;
    }

    const statusBtn = e.target.closest('[data-menu-status]');
    if (statusBtn) {
      const id = statusBtn.getAttribute('data-app-id');
      const nextStatus = statusBtn.getAttribute('data-menu-status');
      els.appActionsDialog.close();
      await handleChangeAppStatus(id, nextStatus);
      return;
    }

    const deleteBtn = e.target.closest('[data-menu-delete]');
    if (deleteBtn) {
      const id = deleteBtn.getAttribute('data-menu-delete');
      els.appActionsDialog.close();
      await handleDeleteApp(id);
    }
  });
}

// App Details Dialog Events
if (els.appDetailsCloseBtn && els.adminAppDetailsDialog) {
  els.appDetailsCloseBtn.addEventListener('click', () => els.adminAppDetailsDialog.close());
  els.adminAppDetailsDialog.addEventListener('click', (e) => {
    if (e.target === els.adminAppDetailsDialog) {
      els.adminAppDetailsDialog.close();
    }
  });
}

if (els.appDetailsBody && els.adminAppDetailsDialog) {
  els.appDetailsBody.addEventListener('click', async (e) => {
    const editBtn = e.target.closest('[data-details-edit]');
    if (editBtn) {
      const id = editBtn.getAttribute('data-details-edit');
      els.adminAppDetailsDialog.close();
      handleEditApp(id);
      return;
    }
    const verBtn = e.target.closest('[data-details-versions]');
    if (verBtn) {
      const id = verBtn.getAttribute('data-details-versions');
      els.adminAppDetailsDialog.close();
      handleOpenAppVersions(id);
      return;
    }
    const featBtn = e.target.closest('[data-details-featured]');
    if (featBtn) {
      const id = featBtn.getAttribute('data-details-featured');
      els.adminAppDetailsDialog.close();
      await handleToggleAppFeatured(id);
      return;
    }
    const statusBtn = e.target.closest('[data-details-status]');
    if (statusBtn) {
      const id = statusBtn.getAttribute('data-app-id');
      const nextStatus = statusBtn.getAttribute('data-details-status');
      els.adminAppDetailsDialog.close();
      await handleChangeAppStatus(id, nextStatus);
      return;
    }
    const delBtn = e.target.closest('[data-details-delete]');
    if (delBtn) {
      const id = delBtn.getAttribute('data-details-delete');
      els.adminAppDetailsDialog.close();
      await handleDeleteApp(id);
    }
  });
}

// Category Form Submit
els.categoryForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  els.catSaveBtn.disabled = true;

  try {
    const slugValue = slugify(els.catSlug.value);
    if (!slugValue) {
      throw new Error('معرف التصنيف (Slug) غير صالح.');
    }

    const payload = {
      name: els.catName.value.trim(),
      name_en: els.catNameEn.value.trim() || null,
      slug: slugValue,
      icon: els.catIcon.value.trim() || null,
      sort_order: Number(els.catSortOrder.value) || 0,
      description: els.catDesc.value.trim() || null
    };

    const editId = els.categoryEditId.value;
    if (editId) {
      const { error } = await supabase.from('categories').update(payload).eq('id', editId);
      if (error) throw error;
      showGlobalAlert('تم تحديث التصنيف بنجاح.', 'success');
    } else {
      const { error } = await supabase.from('categories').insert(payload);
      if (error) throw error;
      showGlobalAlert('تمت إضافة التصنيف بنجاح.', 'success');
    }

    delete els.catSlug.dataset.manual;
    resetCategoryForm();
    await loadAllAdminData();
  } catch (err) {
    showGlobalAlert(`تعذر حفظ التصنيف: ${err.message}`, 'error');
  } finally {
    els.catSaveBtn.disabled = false;
  }
});

els.catCancelEditBtn.addEventListener('click', () => {
  delete els.catSlug.dataset.manual;
  resetCategoryForm();
});

// Categories List Actions
els.categoriesListContainer.addEventListener('click', async (e) => {
  const moveBtn = e.target.closest('[data-cat-move]');
  if (moveBtn) {
    const id = moveBtn.getAttribute('data-cat-id');
    const delta = Number(moveBtn.getAttribute('data-cat-move'));
    const cat = state.categories.find((c) => String(c.id) === String(id));
    if (!cat) return;

    moveBtn.disabled = true;
    try {
      const nextOrder = (Number(cat.sort_order) || 0) + delta;
      const { error } = await supabase
        .from('categories')
        .update({ sort_order: nextOrder })
        .eq('id', id);
      if (error) throw error;
      await loadAllAdminData();
    } catch (err) {
      showGlobalAlert(`تعذر تحديث الترتيب: ${err.message}`, 'error');
    } finally {
      moveBtn.disabled = false;
    }
    return;
  }

  const editBtn = e.target.closest('[data-cat-edit]');
  if (editBtn) {
    const id = editBtn.getAttribute('data-cat-edit');
    const cat = state.categories.find((c) => String(c.id) === String(id));
    if (!cat) return;

    els.categoryEditId.value = cat.id;
    els.catName.value = cat.name || '';
    els.catNameEn.value = cat.name_en || '';
    els.catSlug.value = cat.slug || '';
    els.catSlug.dataset.manual = '1';
    els.catIcon.value = resolveCategoryIcon(cat.icon, cat);
    els.catSortOrder.value = String(cat.sort_order ?? 0);
    els.catDesc.value = cat.description || '';
    els.categoryFormTitle.textContent = `تعديل: ${cat.name}`;
    els.catSaveBtn.textContent = 'تحديث التصنيف';
    els.catCancelEditBtn.classList.remove('hidden');
    setMobileSubview('categories', 'form');
    els.categoryForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return;
  }

  const deleteBtn = e.target.closest('[data-cat-delete]');
  if (deleteBtn) {
    const id = deleteBtn.getAttribute('data-cat-delete');
    const cat = state.categories.find((c) => String(c.id) === String(id));
    if (!cat) return;

    const linkedApps = state.apps.filter((a) => String(a.category_id) === String(id)).length;
    if (linkedApps > 0) {
      showGlobalAlert(`لا يمكن حذف التصنيف "${cat.name}" لوجود ${linkedApps} تطبيق مرتبط به. انقل التطبيقات أولاً.`, 'warning');
      return;
    }

    const confirmed = await confirmAction(
      'تأكيد حذف التصنيف',
      `هل أنت متأكد من حذف التصنيف "${cat.name}"؟`,
      'حذف',
      true
    );
    if (!confirmed) return;

    deleteBtn.disabled = true;
    try {
      const { error } = await supabase.from('categories').delete().eq('id', id);
      if (error) throw error;
      if (els.categoryEditId.value === String(id)) resetCategoryForm();
      showGlobalAlert(`تم حذف التصنيف "${cat.name}".`, 'success');
      await loadAllAdminData();
    } catch (err) {
      showGlobalAlert(`تعذر حذف التصنيف: ${err.message}`, 'error');
    } finally {
      deleteBtn.disabled = false;
    }
  }
});

// Version App Selectors (Synchronized Banner + Form)
els.versionAppSelect.addEventListener('change', () => {
  state.selectedVersionAppId = els.versionAppSelect.value;
  if (!els.versionEditId.value) {
    els.verAppId.value = state.selectedVersionAppId;
  }
  updateVersionUploadState();
  renderVersionsList();
});

els.verAppId.addEventListener('change', () => {
  if (!els.versionEditId.value) {
    state.selectedVersionAppId = els.verAppId.value;
    els.versionAppSelect.value = els.verAppId.value;
    renderVersionsList();
  }
  updateVersionUploadState();
});

// APK File Selection & Upload Buttons
els.apkFileInput.addEventListener('change', () => {
  showAlert(els.apkUploadStatus, '');
  clearPendingApkUpload();

  const file = els.apkFileInput.files && els.apkFileInput.files[0];
  if (!file) {
    els.apkFileInfo.textContent = 'الحد الأقصى للرفع حالياً: 50 MB (ملفات .apk فقط).';
    return;
  }

  if (!file.name.toLowerCase().endsWith('.apk')) {
    showAlert(els.apkUploadStatus, 'يرجى اختيار ملف بصيغة .apk فقط.', 'error');
    els.apkFileInput.value = '';
    els.apkFileInfo.textContent = 'الحد الأقصى للرفع حالياً: 50 MB (ملفات .apk فقط).';
    return;
  }

  if (file.size <= 0) {
    showAlert(els.apkUploadStatus, 'ملف APK المختار فارغ.', 'error');
    els.apkFileInput.value = '';
    els.apkFileInfo.textContent = 'الحد الأقصى للرفع حالياً: 50 MB (ملفات .apk فقط).';
    return;
  }

  if (file.size > MAX_APK_SIZE_BYTES) {
    showAlert(
      els.apkUploadStatus,
      `حجم الملف (${formatFileSize(file.size)}) يتجاوز الحد الأقصى المسموح به حالياً (${formatFileSize(MAX_APK_SIZE_BYTES)}).`,
      'error'
    );
    els.apkFileInput.value = '';
    els.apkFileInfo.textContent = 'الحد الأقصى للرفع حالياً: 50 MB (ملفات .apk فقط).';
    return;
  }

  els.apkFileInfo.textContent = `الملف المختار: ${file.name} (${formatFileSize(file.size)})`;
  els.verFileSize.value = String(file.size);
  updateVersionFileHelpers();

  const app = getSelectedVersionTargetApp();
  if (app) {
    getOrCreatePendingApkUpload(app, file);
  }
});

els.apkUploadBtn.addEventListener('click', runApkUploadFlow);
els.apkRetryBtn.addEventListener('click', runApkUploadFlow);

// Version Form Submit
els.versionForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!els.verAppId.value) {
    showGlobalAlert('يجب اختيار التطبيق الأساسي أولاً قبل حفظ الإصدار.', 'warning');
    updateVersionUploadState();
    return;
  }

  els.verSaveBtn.disabled = true;
  try {
    const editId = els.versionEditId.value;
    const existingVersion = editId
      ? state.versions.find((v) => String(v.id) === String(editId)) || null
      : null;

    const payload = buildVersionPayload({
      appId: els.verAppId.value,
      version: els.verNumber.value,
      buildNumberRaw: els.verBuildNumber.value,
      minAndroidVersion: els.verMinAndroid.value,
      fileSizeRaw: els.verFileSize.value,
      downloadUrl: els.verDownloadUrl.value,
      releaseNotes: els.verReleaseNotes.value,
      existingVersion
    });

    const duplicateLocal = state.versions.find(
      (v) =>
        String(v.app_id) === String(payload.app_id) &&
        Number(v.build_number) === payload.build_number &&
        (!editId || String(v.id) !== String(editId))
    );
    if (duplicateLocal) {
      const dupVer = duplicateLocal.version ? ` (${duplicateLocal.version})` : '';
      throw new Error(`رقم البناء (${payload.build_number}) مستخدم بالفعل لإصدار آخر${dupVer} من هذا التطبيق. يرجى إدخال رقم بناء مختلف.`);
    }

    let dupQuery = supabase
      .from('app_versions')
      .select('id, version')
      .eq('app_id', payload.app_id)
      .eq('build_number', payload.build_number);
    if (editId) {
      dupQuery = dupQuery.neq('id', editId);
    }
    const { data: dupRows, error: dupErr } = await dupQuery.limit(1);
    if (!dupErr && Array.isArray(dupRows) && dupRows.length > 0) {
      const dupVer = dupRows[0].version ? ` (${dupRows[0].version})` : '';
      throw new Error(`رقم البناء (${payload.build_number}) مستخدم بالفعل لإصدار آخر${dupVer} من هذا التطبيق. يرجى إدخال رقم بناء مختلف.`);
    }

    if (editId) {
      const { error } = await supabase.from('app_versions').update(payload).eq('id', editId);
      if (error) throw error;
      showGlobalAlert('تم تحديث بيانات الإصدار بنجاح.', 'success');
    } else {
      const insertPayload = {
        ...payload,
        is_published: false,
        is_latest: false
      };
      const { error } = await supabase.from('app_versions').insert(insertPayload);
      if (error) throw error;
      showGlobalAlert('تم حفظ الإصدار الجديد كمسودة. يمكنك نشره وتعيينه كأحدث إصدار بعد المراجعة.', 'success');
    }

    state.selectedVersionAppId = String(payload.app_id);
    resetVersionForm();
    await loadAllAdminData();
  } catch (err) {
    let message = err?.message || 'خطأ غير معروف';
    if (err?.code === '23505') {
      const errText = `${err.message || ''} ${err.details || ''}`.toLowerCase();
      if (errText.includes('build_number')) {
        message = `رقم البناء (${els.verBuildNumber.value.trim()}) مستخدم بالفعل لهذا التطبيق. يرجى إدخال رقم بناء آخر.`;
      } else {
        message = 'توجد قيمة مكررة بالفعل لهذا التطبيق (رقم الإصدار أو رقم البناء مستخدم مسبقاً).';
      }
    }
    showGlobalAlert(`تعذر حفظ الإصدار (تم الحفاظ على بيانات النموذج): ${message}`, 'error');
  } finally {
    updateVersionUploadState();
  }
});

els.verCancelEditBtn.addEventListener('click', resetVersionForm);

// Versions List Actions
els.versionsListContainer.addEventListener('click', async (e) => {
  const editBtn = e.target.closest('[data-ver-edit]');
  if (editBtn) {
    const id = editBtn.getAttribute('data-ver-edit');
    const ver = state.versions.find((v) => String(v.id) === String(id));
    if (!ver) return;

    els.versionEditId.value = ver.id;
    els.verAppId.value = ver.app_id;
    els.verNumber.value = ver.version || '';
    els.verBuildNumber.value = ver.build_number ?? '';
    els.verMinAndroid.value = ver.min_android_version || '';
    els.verFileSize.value = ver.file_size_bytes ?? '';
    els.verDownloadUrl.value = ver.download_url || '';
    els.verReleaseNotes.value = ver.release_notes || '';
    els.versionFormTitle.textContent = `تعديل الإصدار: ${ver.version}`;
    els.verSaveBtn.textContent = 'تحديث بيانات الإصدار';
    els.verCancelEditBtn.classList.remove('hidden');
    updateVersionFileHelpers();
    updateVersionUploadState();
    setMobileSubview('versions', 'form');
    els.versionForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return;
  }

  const publishBtn = e.target.closest('[data-ver-publish]');
  if (publishBtn) {
    const id = publishBtn.getAttribute('data-ver-publish');
    const ver = state.versions.find((v) => String(v.id) === String(id));
    if (!ver) return;

    const confirmed = await confirmAction(
      'تأكيد نشر الإصدار كأحدث إصدار',
      `هل أنت متأكد من نشر الإصدار "${ver.version}" وتعيينه كالإصدار الأحدث الوحيد (is_latest = true) لهذا التطبيق؟`,
      'تأكيد النشر'
    );
    if (!confirmed) return;

    publishBtn.disabled = true;
    try {
      const { error } = await supabase.rpc('publish_app_version', {
        p_version_id: ver.id,
        p_set_latest: true
      });
      if (error) throw error;
      showGlobalAlert(`تم نشر الإصدار "${ver.version}" وتعيينه كأحدث إصدار بنجاح.`, 'success');
      await loadAllAdminData();
    } catch (err) {
      const msg = String(err.message || '');
      if (err.code === 'PGRST202' || msg.includes('publish_app_version')) {
        showGlobalAlert(
          'تعذر النشر: دالة قاعدة البيانات الذرية publish_app_version غير منشورة بعد في Supabase. يرجى مراجعة SQL المقترح وتنفيذه في Supabase أولاً.',
          'warning'
        );
      } else {
        showGlobalAlert(`تعذر نشر الإصدار: ${msg}`, 'error');
      }
    } finally {
      publishBtn.disabled = false;
    }
    return;
  }

  const unpublishBtn = e.target.closest('[data-ver-unpublish]');
  if (unpublishBtn) {
    const id = unpublishBtn.getAttribute('data-ver-unpublish');
    const ver = state.versions.find((v) => String(v.id) === String(id));
    if (!ver) return;

    const confirmed = await confirmAction(
      'إلغاء نشر الإصدار',
      `هل تريد إلغاء نشر الإصدار "${ver.version}" وإعادته إلى المسودة؟`,
      'إلغاء النشر'
    );
    if (!confirmed) return;

    unpublishBtn.disabled = true;
    try {
      const { error } = await supabase
        .from('app_versions')
        .update({ is_published: false, is_latest: false })
        .eq('id', id);
      if (error) throw error;
      showGlobalAlert(`تم إلغاء نشر الإصدار "${ver.version}".`, 'success');
      await loadAllAdminData();
    } catch (err) {
      showGlobalAlert(`تعذر إلغاء النشر: ${err.message}`, 'error');
    } finally {
      unpublishBtn.disabled = false;
    }
    return;
  }

  const deleteBtn = e.target.closest('[data-ver-delete]');
  if (deleteBtn) {
    const id = deleteBtn.getAttribute('data-ver-delete');
    const ver = state.versions.find((v) => String(v.id) === String(id));
    if (!ver) return;

    const confirmed = await confirmAction(
      'تأكيد حذف سجل الإصدار',
      `هل أنت متأكد من حذف الإصدار "${ver.version}" من قاعدة البيانات؟ لن يتم حذف ملف APK من Supabase Storage تلقائياً.`,
      'حذف السجل',
      true
    );
    if (!confirmed) return;

    deleteBtn.disabled = true;
    try {
      const { error } = await supabase.from('app_versions').delete().eq('id', id);
      if (error) throw error;
      if (els.versionEditId.value === String(id)) resetVersionForm();
      showGlobalAlert(`تم حذف سجل الإصدار "${ver.version}".`, 'success');
      await loadAllAdminData();
    } catch (err) {
      showGlobalAlert(`تعذر حذف الإصدار: ${err.message}`, 'error');
    } finally {
      deleteBtn.disabled = false;
    }
  }
});

// Updates Center Actions
if (els.updatesPendingList) {
  els.updatesPendingList.addEventListener('click', async (e) => {
    const publishBtn = e.target.closest('[data-updates-publish]');
    if (publishBtn) {
      const id = publishBtn.getAttribute('data-updates-publish');
      const ver = state.versions.find((v) => String(v.id) === String(id));
      if (!ver) return;

      const confirmed = await confirmAction(
        'تأكيد نشر الإصدار كأحدث إصدار',
        `هل تريد نشر الإصدار "${ver.version}" وتعيينه كأحدث إصدار؟`,
        'نشر الآن'
      );
      if (!confirmed) return;

      publishBtn.disabled = true;
      try {
        const { error } = await supabase.rpc('publish_app_version', {
          p_version_id: ver.id,
          p_set_latest: true
        });
        if (error) throw error;
        showGlobalAlert(`تم نشر الإصدار "${ver.version}" وتعيينه كأحدث إصدار.`, 'success');
        await loadAllAdminData();
      } catch (err) {
        const msg = String(err.message || '');
        if (err.code === 'PGRST202' || msg.includes('publish_app_version')) {
          showGlobalAlert(
            'تعذر النشر: دالة قاعدة البيانات الذرية publish_app_version غير منشورة بعد في Supabase.',
            'warning'
          );
        } else {
          showGlobalAlert(`تعذر نشر الإصدار: ${msg}`, 'error');
        }
      } finally {
        publishBtn.disabled = false;
      }
      return;
    }

    const editBtn = e.target.closest('[data-updates-edit]');
    if (editBtn) {
      const id = editBtn.getAttribute('data-updates-edit');
      const ver = state.versions.find((v) => String(v.id) === String(id));
      if (!ver) return;
      state.selectedVersionAppId = String(ver.app_id);
      els.versionAppSelect.value = String(ver.app_id);
      els.versionEditId.value = ver.id;
      els.verAppId.value = ver.app_id;
      els.verNumber.value = ver.version || '';
      els.verBuildNumber.value = ver.build_number ?? '';
      els.verMinAndroid.value = ver.min_android_version || '';
      els.verFileSize.value = ver.file_size_bytes ?? '';
      els.verDownloadUrl.value = ver.download_url || '';
      els.verReleaseNotes.value = ver.release_notes || '';
      els.versionFormTitle.textContent = `تعديل الإصدار: ${ver.version}`;
      els.verSaveBtn.textContent = 'تحديث بيانات الإصدار';
      els.verCancelEditBtn.classList.remove('hidden');
      updateVersionFileHelpers();
      updateVersionUploadState();
      renderVersionsList();
      setMobileSubview('versions', 'form');
      switchTab('versions');
      els.versionForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });
}

if (els.updatesLatestList) {
  els.updatesLatestList.addEventListener('click', (e) => {
    const uploadBtn = e.target.closest('[data-updates-upload]');
    if (!uploadBtn) return;
    const id = uploadBtn.getAttribute('data-updates-upload');
    state.selectedVersionAppId = String(id);
    els.versionAppSelect.value = String(id);
    resetVersionForm();
    els.verAppId.value = String(id);
    const appBuilds = state.versions
      .filter((v) => String(v.app_id) === String(id))
      .map((v) => parsePositiveInteger(v.build_number))
      .filter((n) => n !== null);
    const nextSuggested = appBuilds.length ? Math.max(...appBuilds) + 1 : 1;
    els.verBuildNumber.placeholder = String(nextSuggested);
    updateVersionUploadState();
    renderVersionsList();
    switchTab('apk');
  });
}

/* ==========================================================================
   PLATFORM DESIGN CONTROL CENTER & LIVE STOREFRONT PREVIEW
   ========================================================================== */
const COLOR_TOKEN_LABELS = [
  { key: 'primary', label: 'اللون الأساسي (Primary)' },
  { key: 'secondary', label: 'اللون الثانوي (Secondary)' },
  { key: 'accent', label: 'لون التمييز (Accent)' },
  { key: 'background', label: 'خلفية الصفحة (Background)' },
  { key: 'surface', label: 'خلفية البطاقات (Surface)' },
  { key: 'text', label: 'لون النصوص الرئيسي (Text)' },
  { key: 'muted', label: 'النصوص الثانوية (Muted)' },
  { key: 'border', label: 'حدود البطاقات (Border)' },
  { key: 'success', label: 'لون النجاح (Success)' },
  { key: 'warning', label: 'لون التنبيه (Warning)' },
  { key: 'error', label: 'لون الخطأ (Error)' }
];

const SECTION_META_MAP = new Map(DESIGN_SECTIONS_META.map((s) => [s.id, s]));

function renderDesignControlCenter() {
  if (!els.platformDesignCard) return;
  if (els.platformDesignSchemaNotice) {
    els.platformDesignSchemaNotice.classList.toggle('hidden', !state.platformTableMissing);
  }

  const draft = normalizePlatformSettings(state.draftPlatformSettings);
  state.draftPlatformSettings = draft;
  renderPlatformLogoSettings();
  renderHeroPhoneSettings();

  // Subtabs state
  if (els.designControlTabs) {
    els.designControlTabs.querySelectorAll('[data-design-tab]').forEach((btn) => {
      const active = btn.dataset.designTab === state.designTab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }
  ['colors', 'theme', 'branding', 'fonts', 'sections', 'components'].forEach((panelKey) => {
    const panel = document.getElementById(`designPanel-${panelKey}`);
    if (panel) panel.classList.toggle('hidden', state.designTab !== panelKey);
  });

  // Tab A: Colors
  if (els.designCustomizeColors) {
    els.designCustomizeColors.checked = Boolean(draft.theme.customizeColors);
  }
  if (els.designPaletteModeSwitch) {
    els.designPaletteModeSwitch.querySelectorAll('[data-palette-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.paletteMode === state.designPaletteMode);
    });
  }
  if (els.designPresetGrid) {
    const palMode = state.designPaletteMode === 'light' ? 'light' : 'dark';
    els.designPresetGrid.innerHTML = THEME_PRESETS.map((preset) => {
      const p = preset[palMode];
      const isSelected = draft.theme.presetId === preset.id;
      return `
        <button type="button" class="design-preset-btn ${isSelected ? 'active' : ''}" data-design-preset="${escapeHTML(preset.id)}">
          <span class="design-preset-swatches" aria-hidden="true">
            <span style="background:${escapeHTML(p.primary)}"></span>
            <span style="background:${escapeHTML(p.accent)}"></span>
            <span style="background:${escapeHTML(p.background)}"></span>
            <span style="background:${escapeHTML(p.surface)}"></span>
          </span>
          <span>${escapeHTML(preset.nameAr)}</span>
        </button>
      `;
    }).join('');
  }
  if (els.designColorInputsGrid) {
    const palMode = state.designPaletteMode === 'light' ? 'light' : 'dark';
    const currentPalette = draft.theme[palMode];
    els.designColorInputsGrid.innerHTML = COLOR_TOKEN_LABELS.map((item) => {
      const val = sanitizeHexColor(currentPalette[item.key], '#0F766E');
      return `
        <div class="design-color-item">
          <label for="colorHex-${escapeHTML(item.key)}">${escapeHTML(item.label)}</label>
          <div class="design-color-input-row">
            <input type="color" data-color-picker="${escapeHTML(item.key)}" value="${escapeHTML(val)}" aria-label="${escapeHTML(item.label)}">
            <input id="colorHex-${escapeHTML(item.key)}" type="text" class="ltr-text mono" data-color-hex="${escapeHTML(item.key)}" value="${escapeHTML(val)}" maxlength="7">
          </div>
        </div>
      `;
    }).join('');
  }

  // Tab B: Theme
  if (els.designDefaultTheme) els.designDefaultTheme.value = draft.theme.defaultTheme;
  if (els.designAllowPublicThemeSwitch) els.designAllowPublicThemeSwitch.checked = draft.theme.allowPublicThemeSwitch !== false;

  // Tab C: Fonts
  const fontOptsHtml = FONT_OPTIONS.map((f) => `<option value="${escapeHTML(f.key)}">${escapeHTML(f.labelAr)}</option>`).join('');
  [els.designMainFont, els.designHeadingFont, els.designBodyFont].forEach((sel) => {
    if (sel && !sel.options.length) sel.innerHTML = fontOptsHtml;
  });
  if (els.designMainFont) els.designMainFont.value = draft.typography.mainFont;
  if (els.designHeadingFont) els.designHeadingFont.value = draft.typography.headingFont;
  if (els.designBodyFont) els.designBodyFont.value = draft.typography.bodyFont;
  if (els.designBaseFontSize) els.designBaseFontSize.value = String(draft.typography.baseFontSize);
  if (els.designBaseFontSizeVal) els.designBaseFontSizeVal.textContent = `${draft.typography.baseFontSize}px`;
  if (els.designHeadingWeight) els.designHeadingWeight.value = String(draft.typography.headingWeight);
  if (els.designBodyWeight) els.designBodyWeight.value = String(draft.typography.bodyWeight);

  // Tab D: Sections
  if (els.designSectionsList) {
    els.designSectionsList.innerHTML = draft.sections.map((sec, idx) => {
      const meta = SECTION_META_MAP.get(sec.id) || { labelAr: sec.id, supportsCopy: false };
      return `
        <div class="design-section-row" data-sec-id="${escapeHTML(sec.id)}">
          <div class="design-section-row-top">
            <label class="design-section-check">
              <input type="checkbox" data-sec-toggle="${escapeHTML(sec.id)}" ${sec.enabled ? 'checked' : ''}>
              <span>${escapeHTML(meta.labelAr)}</span>
            </label>
            <div class="design-section-row-actions">
              <span class="meta-sep mono" style="font-size:11px;color:var(--muted)">#${idx + 1}</span>
              <button type="button" class="btn btn-secondary btn-sm" data-sec-move="-1" data-sec-target="${escapeHTML(sec.id)}" ${idx === 0 ? 'disabled' : ''} title="تقديم القسم">↑</button>
              <button type="button" class="btn btn-secondary btn-sm" data-sec-move="1" data-sec-target="${escapeHTML(sec.id)}" ${idx === draft.sections.length - 1 ? 'disabled' : ''} title="تأخير القسم">↓</button>
            </div>
          </div>
          ${meta.supportsCopy ? `
            <div class="design-section-copy-fields">
              <div class="field" style="margin-bottom:0">
                <label style="font-size:11px">عنوان مخصص للقسم (اختياري)</label>
                <input type="text" data-sec-title="${escapeHTML(sec.id)}" value="${escapeHTML(sec.title || '')}" placeholder="اتركه فارغاً لاستخدام العنوان الافتراضي">
              </div>
              <div class="field" style="margin-bottom:0">
                <label style="font-size:11px">وصف مخصص للقسم (اختياري)</label>
                <input type="text" data-sec-desc="${escapeHTML(sec.id)}" value="${escapeHTML(sec.description || '')}" placeholder="اتركه فارغاً لاستخدام الوصف الافتراضي">
              </div>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  }

  // Tab E: Components
  if (els.designBorderRadius) els.designBorderRadius.value = String(draft.components.borderRadius);
  if (els.designBorderRadiusVal) els.designBorderRadiusVal.textContent = `${draft.components.borderRadius}px`;
  if (els.designRadiusPresets) {
    els.designRadiusPresets.querySelectorAll('[data-radius-val]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.radiusVal) === Number(draft.components.borderRadius));
    });
  }
  if (els.designCardStyle) els.designCardStyle.value = draft.components.cardStyle;
  if (els.designButtonStyle) els.designButtonStyle.value = draft.components.buttonStyle;
  if (els.designCardShadow) els.designCardShadow.value = draft.components.cardShadow;
  if (els.designSpacingScale) els.designSpacingScale.value = draft.components.spacingScale;
  if (els.designHeaderStyle) els.designHeaderStyle.value = draft.components.headerStyle;
  if (els.designNavigationStyle) els.designNavigationStyle.value = draft.components.navigationStyle;
  if (els.designImagePresentation) els.designImagePresentation.value = draft.components.imagePresentation;
}

function renderWebsiteAppearancePreview() {
  if (!els.websiteAppearancePreviewHost) return;
  const draft = normalizePlatformSettings(state.draftPlatformSettings);
  const previewTheme = state.previewTheme === 'light' ? 'light' : 'dark';
  const isMobileFrame = state.previewViewport === 'mobile';

  ensureFontLoaded(draft.typography.mainFont, document);
  ensureFontLoaded(draft.typography.headingFont, document);
  ensureFontLoaded(draft.typography.bodyFont, document);

  if (els.previewModeButtons) {
    els.previewModeButtons.querySelectorAll('[data-preview-viewport]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.previewViewport === state.previewViewport);
    });
  }
  if (els.previewThemeToggleButtons) {
    els.previewThemeToggleButtons.querySelectorAll('[data-preview-theme]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.previewTheme === previewTheme);
    });
  }

  const vars = buildCssVarsForSettings(draft, previewTheme, { lang: 'ar' });
  const baseDefaults = previewTheme === 'dark'
    ? {
        '--bg': '#07090D',
        '--surface': '#11161F',
        '--surface-subtle': '#161D29',
        '--text': '#F4F7FB',
        '--text-2': '#A5B2C4',
        '--muted': '#7B889D',
        '--accent': '#2DD4BF',
        '--accent-soft': 'rgba(45, 212, 191, 0.11)',
        '--accent-border': 'rgba(45, 212, 191, 0.28)',
        '--btn-primary-bg': '#2DD4BF',
        '--btn-primary-text': '#041815',
        '--border': 'rgba(255,255,255,0.08)',
        '--header-bg': 'rgba(7, 9, 13, 0.85)',
        '--glass-bg': 'rgba(17, 22, 31, 0.78)',
        '--stage-glow': 'radial-gradient(420px 180px at 50% 0%, rgba(45,212,191,0.10), transparent 72%)'
      }
    : {
        '--bg': '#F8F9FB',
        '--surface': '#FFFFFF',
        '--surface-subtle': '#F3F6FA',
        '--text': '#0B1017',
        '--text-2': '#475569',
        '--muted': '#64748B',
        '--accent': '#0F766E',
        '--accent-soft': 'rgba(15, 118, 110, 0.08)',
        '--accent-border': 'rgba(15, 118, 110, 0.24)',
        '--btn-primary-bg': '#0F766E',
        '--btn-primary-text': '#FFFFFF',
        '--border': 'rgba(11,16,23,0.09)',
        '--header-bg': 'rgba(248, 249, 251, 0.88)',
        '--glass-bg': 'rgba(255, 255, 255, 0.82)',
        '--stage-glow': 'radial-gradient(420px 180px at 50% 0%, rgba(15,118,110,0.08), transparent 72%)'
      };

  const mergedVars = { ...baseDefaults, ...vars };
  const styleAttr = Object.entries(mergedVars).map(([k, v]) => `${k}:${v}`).join(';');
  const secMap = new Map(draft.sections.map((s) => [s.id, s]));
  const sampleApps = state.apps.filter((a) => a.status === 'published').slice(0, 4);
  const cardsList = sampleApps.length
    ? sampleApps
    : [
        { name: 'Adhan Aden', platform: 'android', icon_url: '' },
        { name: 'Rasd', platform: 'android', icon_url: '' }
      ];

  const heroTitle = secMap.get('hero')?.title || 'برمجيات مصممة بعناية، وإصدارات رسمية مباشرة.';
  const heroDesc = secMap.get('hero')?.description || 'منصة Nasser Apps الرسمية لاستعراض وتنزيل التطبيقات.';
  const appsTitle = secMap.get('apps')?.title || 'مكتبة التطبيقات والمشاريع';
  const showHeader = secMap.get('header')?.enabled !== false;
  const showHero = secMap.get('hero')?.enabled !== false;
  const showApps = secMap.get('apps')?.enabled !== false;

  const extraActiveSections = draft.sections
    .filter((s) => s.enabled && !['header', 'hero', 'apps', 'search', 'categoryFilters', 'platformFilters', 'devBio', 'devContact', 'devSocials'].includes(s.id))
    .map((s) => {
      const m = SECTION_META_MAP.get(s.id);
      return `<div class="preview-section-pill"><span>${escapeHTML(s.title || m?.labelAr || s.id)}</span><span class="mono">#${s.order}</span></div>`;
    }).join('');

  els.websiteAppearancePreviewHost.innerHTML = `
    <div
      class="preview-canvas ${isMobileFrame ? 'is-mobile-frame' : ''}"
      data-theme="${escapeHTML(previewTheme)}"
      data-card-style="${escapeHTML(draft.components.cardStyle)}"
      data-btn-style="${escapeHTML(draft.components.buttonStyle)}"
      data-header-style="${escapeHTML(draft.components.headerStyle)}"
      data-image-fit="${escapeHTML(draft.components.imagePresentation)}"
      style="${escapeHTML(styleAttr)}"
    >
      ${showHeader ? `
        <div class="preview-header">
          <span class="preview-brand">Nasser Apps</span>
          <div class="preview-nav-links">
            <span>التطبيقات</span>
            <span>المطور</span>
            ${draft.theme.allowPublicThemeSwitch ? '<span>◐</span>' : ''}
          </div>
        </div>
      ` : ''}

      ${showHero ? `
        <div class="preview-hero" style="display:flex;align-items:center;justify-content:space-between;gap:12px">
          <div style="min-width:0;flex:1">
            <h4>${escapeHTML(heroTitle)}</h4>
            <p>${escapeHTML(heroDesc)}</p>
            <span class="preview-primary-btn">استكشف التطبيقات</span>
          </div>
          ${!isMobileFrame ? `
            <div style="width:52px;aspect-ratio:9/18;border-radius:10px;border:2px solid var(--accent-border);background:#091019;overflow:hidden;flex-shrink:0;display:grid;place-items:center;box-shadow:0 8px 18px rgba(0,0,0,0.28)">
              ${(() => {
                const br = draft.branding || {};
                const pMode = (br.heroPhoneDisplayMode === 'image' || br.heroPhoneDisplayMode === 'logo' || br.heroPhoneDisplayMode === 'data')
                  ? br.heroPhoneDisplayMode
                  : (br.heroPhoneImageUrl ? 'image' : 'data');
                const imgSrc = state.heroPhoneImageFile?.previewUrl || br.heroPhoneImageUrl || '';
                const logoSrc = br.heroPhoneLogoUrl || br.logoUrl || '';
                const fit = br.heroPhoneImageFit === 'contain' ? 'contain' : 'cover';
                if (pMode === 'image' && imgSrc) {
                  return `<img src="${escapeHTML(imgSrc)}" alt="" style="width:100%;height:100%;object-fit:${fit}">`;
                }
                if (pMode === 'logo' && logoSrc) {
                  return `<img src="${escapeHTML(logoSrc)}" alt="" style="width:72%;height:72%;object-fit:contain">`;
                }
                return `<span style="font-size:11px;font-weight:800;color:var(--accent)">${pMode === 'logo' ? 'N' : escapeHTML((br.heroPhoneTitleAr || 'N').slice(0, 1))}</span>`;
              })()}
            </div>
          ` : ''}
        </div>
      ` : ''}

      ${showApps ? `
        <div>
          <div style="font-size:12px;font-weight:700;margin-bottom:6px;color:var(--text)">${escapeHTML(appsTitle)}</div>
          <div class="preview-apps-grid">
            ${cardsList.slice(0, 2).map((app) => `
              <div class="preview-app-card">
                <div class="preview-app-head">
                  <div class="preview-app-icon">${app.icon_url ? `<img src="${escapeHTML(app.icon_url)}" alt="">` : 'smartphone'}</div>
                  <div class="preview-app-title">${escapeHTML(app.name)}</div>
                </div>
                <div class="preview-app-meta">
                  <span>v1.0.0</span>
                  <span class="preview-primary-btn" style="padding:2px 7px;font-size:10px">تنزيل</span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}

      ${extraActiveSections}
    </div>
  `;
}

// Bind Design Control Center interactive listeners
if (els.designControlTabs) {
  els.designControlTabs.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('[data-design-tab]');
    if (!tabBtn) return;
    state.designTab = tabBtn.dataset.designTab;
    renderDesignControlCenter();
  });
}

if (els.designCustomizeColors) {
  els.designCustomizeColors.addEventListener('change', () => {
    state.draftPlatformSettings.theme.customizeColors = Boolean(els.designCustomizeColors.checked);
    renderWebsiteAppearancePreview();
  });
}

if (els.designPaletteModeSwitch) {
  els.designPaletteModeSwitch.addEventListener('click', (e) => {
    const modeBtn = e.target.closest('[data-palette-mode]');
    if (!modeBtn) return;
    state.designPaletteMode = modeBtn.dataset.paletteMode === 'light' ? 'light' : 'dark';
    state.previewTheme = state.designPaletteMode;
    renderDesignControlCenter();
    renderWebsiteAppearancePreview();
  });
}

if (els.designPresetGrid) {
  els.designPresetGrid.addEventListener('click', (e) => {
    const presetBtn = e.target.closest('[data-design-preset]');
    if (!presetBtn) return;
    const preset = THEME_PRESETS.find((p) => p.id === presetBtn.dataset.designPreset);
    if (!preset) return;
    state.draftPlatformSettings.theme.presetId = preset.id;
    state.draftPlatformSettings.theme.customizeColors = preset.id !== 'nasser-teal';
    state.draftPlatformSettings.theme.dark = { ...preset.dark };
    state.draftPlatformSettings.theme.light = { ...preset.light };
    renderDesignControlCenter();
    renderWebsiteAppearancePreview();
  });
}

if (els.designColorInputsGrid) {
  els.designColorInputsGrid.addEventListener('input', (e) => {
    const picker = e.target.closest('[data-color-picker]');
    const hexInput = e.target.closest('[data-color-hex]');
    const palMode = state.designPaletteMode === 'light' ? 'light' : 'dark';
    if (picker) {
      const key = picker.getAttribute('data-color-picker');
      const normalizedHex = sanitizeHexColor(picker.value, state.draftPlatformSettings.theme[palMode][key]);
      state.draftPlatformSettings.theme.customizeColors = true;
      state.draftPlatformSettings.theme.presetId = 'custom';
      state.draftPlatformSettings.theme[palMode][key] = normalizedHex;
      if (els.designCustomizeColors) els.designCustomizeColors.checked = true;
      const twin = document.getElementById(`colorHex-${key}`);
      if (twin) twin.value = normalizedHex;
      renderWebsiteAppearancePreview();
    } else if (hexInput) {
      const key = hexInput.getAttribute('data-color-hex');
      const raw = hexInput.value.trim();
      if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(raw)) {
        const normalizedHex = sanitizeHexColor(raw, state.draftPlatformSettings.theme[palMode][key]);
        state.draftPlatformSettings.theme.customizeColors = true;
        state.draftPlatformSettings.theme.presetId = 'custom';
        state.draftPlatformSettings.theme[palMode][key] = normalizedHex;
        if (els.designCustomizeColors) els.designCustomizeColors.checked = true;
        const twinPicker = els.designColorInputsGrid.querySelector(`[data-color-picker="${key}"]`);
        if (twinPicker) twinPicker.value = normalizedHex;
        renderWebsiteAppearancePreview();
      }
    }
  });
}

if (els.designDefaultTheme) {
  els.designDefaultTheme.addEventListener('change', () => {
    state.draftPlatformSettings.theme.defaultTheme = els.designDefaultTheme.value;
    if (els.designDefaultTheme.value === 'light' || els.designDefaultTheme.value === 'dark') {
      state.previewTheme = els.designDefaultTheme.value;
    }
    renderWebsiteAppearancePreview();
  });
}

if (els.designAllowPublicThemeSwitch) {
  els.designAllowPublicThemeSwitch.addEventListener('change', () => {
    state.draftPlatformSettings.theme.allowPublicThemeSwitch = Boolean(els.designAllowPublicThemeSwitch.checked);
    renderWebsiteAppearancePreview();
  });
}

if (els.designMainFont) {
  els.designMainFont.addEventListener('change', () => {
    const val = els.designMainFont.value;
    state.draftPlatformSettings.typography.mainFont = val;
    state.draftPlatformSettings.typography.headingFont = val;
    state.draftPlatformSettings.typography.bodyFont = val;
    if (els.designHeadingFont) els.designHeadingFont.value = val;
    if (els.designBodyFont) els.designBodyFont.value = val;
    renderWebsiteAppearancePreview();
  });
}
if (els.designHeadingFont) {
  els.designHeadingFont.addEventListener('change', () => {
    state.draftPlatformSettings.typography.headingFont = els.designHeadingFont.value;
    renderWebsiteAppearancePreview();
  });
}
if (els.designBodyFont) {
  els.designBodyFont.addEventListener('change', () => {
    state.draftPlatformSettings.typography.bodyFont = els.designBodyFont.value;
    renderWebsiteAppearancePreview();
  });
}
if (els.designBaseFontSize) {
  els.designBaseFontSize.addEventListener('input', () => {
    const px = Number(els.designBaseFontSize.value) || 15;
    state.draftPlatformSettings.typography.baseFontSize = px;
    if (els.designBaseFontSizeVal) els.designBaseFontSizeVal.textContent = `${px}px`;
    renderWebsiteAppearancePreview();
  });
}
if (els.designHeadingWeight) {
  els.designHeadingWeight.addEventListener('change', () => {
    state.draftPlatformSettings.typography.headingWeight = Number(els.designHeadingWeight.value) || 800;
    renderWebsiteAppearancePreview();
  });
}
if (els.designBodyWeight) {
  els.designBodyWeight.addEventListener('change', () => {
    state.draftPlatformSettings.typography.bodyWeight = Number(els.designBodyWeight.value) || 400;
    renderWebsiteAppearancePreview();
  });
}

if (els.designSectionsList) {
  els.designSectionsList.addEventListener('change', (e) => {
    const toggle = e.target.closest('[data-sec-toggle]');
    if (!toggle) return;
    const secId = toggle.getAttribute('data-sec-toggle');
    state.draftPlatformSettings.sections = state.draftPlatformSettings.sections.map((s) => (
      s.id === secId ? { ...s, enabled: Boolean(toggle.checked) } : s
    ));
    renderWebsiteAppearancePreview();
  });

  els.designSectionsList.addEventListener('input', (e) => {
    const titleInput = e.target.closest('[data-sec-title]');
    const descInput = e.target.closest('[data-sec-desc]');
    if (titleInput) {
      const secId = titleInput.getAttribute('data-sec-title');
      state.draftPlatformSettings.sections = state.draftPlatformSettings.sections.map((s) => (
        s.id === secId ? { ...s, title: titleInput.value.slice(0, 140) } : s
      ));
      renderWebsiteAppearancePreview();
    } else if (descInput) {
      const secId = descInput.getAttribute('data-sec-desc');
      state.draftPlatformSettings.sections = state.draftPlatformSettings.sections.map((s) => (
        s.id === secId ? { ...s, description: descInput.value.slice(0, 280) } : s
      ));
      renderWebsiteAppearancePreview();
    }
  });

  els.designSectionsList.addEventListener('click', (e) => {
    const moveBtn = e.target.closest('[data-sec-move]');
    if (!moveBtn) return;
    const secId = moveBtn.getAttribute('data-sec-target');
    const delta = Number(moveBtn.getAttribute('data-sec-move'));
    const list = [...state.draftPlatformSettings.sections];
    const idx = list.findIndex((s) => s.id === secId);
    const targetIdx = idx + delta;
    if (idx >= 0 && targetIdx >= 0 && targetIdx < list.length) {
      const [moved] = list.splice(idx, 1);
      list.splice(targetIdx, 0, moved);
      state.draftPlatformSettings.sections = list.map((s, i) => ({ ...s, order: i + 1 }));
      renderDesignControlCenter();
      renderWebsiteAppearancePreview();
    }
  });
}

if (els.designBorderRadius) {
  els.designBorderRadius.addEventListener('input', () => {
    const val = Number(els.designBorderRadius.value) || 14;
    state.draftPlatformSettings.components.borderRadius = val;
    if (els.designBorderRadiusVal) els.designBorderRadiusVal.textContent = `${val}px`;
    if (els.designRadiusPresets) {
      els.designRadiusPresets.querySelectorAll('[data-radius-val]').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.radiusVal) === val);
      });
    }
    renderWebsiteAppearancePreview();
  });
}
if (els.designRadiusPresets) {
  els.designRadiusPresets.addEventListener('click', (e) => {
    const pill = e.target.closest('[data-radius-val]');
    if (!pill) return;
    const val = Number(pill.dataset.radiusVal) || 14;
    state.draftPlatformSettings.components.borderRadius = val;
    renderDesignControlCenter();
    renderWebsiteAppearancePreview();
  });
}
[
  ['designCardStyle', 'cardStyle'],
  ['designButtonStyle', 'buttonStyle'],
  ['designCardShadow', 'cardShadow'],
  ['designSpacingScale', 'spacingScale'],
  ['designHeaderStyle', 'headerStyle'],
  ['designNavigationStyle', 'navigationStyle'],
  ['designImagePresentation', 'imagePresentation']
].forEach(([elKey, propKey]) => {
  const sel = els[elKey];
  if (!sel) return;
  sel.addEventListener('change', () => {
    state.draftPlatformSettings.components[propKey] = sel.value;
    renderWebsiteAppearancePreview();
  });
});

if (els.previewModeButtons) {
  els.previewModeButtons.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-preview-viewport]');
    if (!btn) return;
    state.previewViewport = btn.dataset.previewViewport === 'mobile' ? 'mobile' : 'desktop';
    renderWebsiteAppearancePreview();
  });
}
if (els.previewThemeToggleButtons) {
  els.previewThemeToggleButtons.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-preview-theme]');
    if (!btn) return;
    state.previewTheme = btn.dataset.previewTheme === 'light' ? 'light' : 'dark';
    renderWebsiteAppearancePreview();
  });
}

if (els.previewPlatformDesignBtn) {
  els.previewPlatformDesignBtn.addEventListener('click', () => {
    const normalized = normalizePlatformSettings(state.draftPlatformSettings);
    writeCachedPlatformSettings(normalized);
    renderWebsiteAppearancePreview();
    showAlert(
      els.platformDesignAlert,
      'تم تحديث المعاينة وتطبيقها مؤقتاً على المتصفح الحالي. اضغط "حفظ التغييرات" لاعتمادها لجميع الزوار.',
      'info'
    );
  });
}

const MAX_HERO_PHONE_RAW_BYTES = 5 * 1024 * 1024;
const MAX_HERO_PHONE_OPTIMIZED_BYTES = 2 * 1024 * 1024;

function clearStagedHeroPhoneFile() {
  if (state.heroPhoneImageFile?.previewUrl) {
    try { URL.revokeObjectURL(state.heroPhoneImageFile.previewUrl); } catch {}
  }
  state.heroPhoneImageFile = null;
}

async function optimizeHeroPhoneImage(file) {
  if (!file) throw new Error('لم يتم اختيار أي صورة.');
  const lowerName = String(file.name || '').toLowerCase();
  const hasAllowedExt = /\.(png|jpe?g|webp)$/i.test(lowerName);
  const hasAllowedMime = ALLOWED_ICON_MIMES.includes(String(file.type || '').toLowerCase());
  if (!hasAllowedExt && !hasAllowedMime) {
    throw new Error('صيغة الصورة غير مدعومة. يرجى اختيار PNG أو JPG أو WEBP فقط.');
  }
  if (file.size <= 0) {
    throw new Error('ملف الصورة فارغ.');
  }
  if (file.size > MAX_HERO_PHONE_RAW_BYTES) {
    throw new Error(`حجم الصورة (${formatFileSize(file.size)}) يتجاوز الحد الأقصى المسموح به (5 MB).`);
  }

  const img = await loadImageFromFile(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) {
    throw new Error('أبعاد الصورة غير صالحة.');
  }

  const maxW = 900;
  const maxH = 1800;
  const scale = Math.min(1, maxW / srcW, maxH / srcH);
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  let blob = await canvasToBlob(canvas, 'image/webp', 0.88).catch(() => null);
  let mimeType = 'image/webp';
  if (!blob || blob.type !== 'image/webp') {
    const fallbackMime = String(file.type || '').toLowerCase() === 'image/png' ? 'image/png' : 'image/jpeg';
    blob = await canvasToBlob(canvas, fallbackMime, 0.88);
    mimeType = fallbackMime;
  }

  // If original file is already within target dimensions and smaller than re-encoded blob, keep original
  if (scale === 1 && file.size < blob.size && file.size <= MAX_HERO_PHONE_OPTIMIZED_BYTES) {
    blob = file;
    mimeType = ALLOWED_ICON_MIMES.includes(String(file.type || '').toLowerCase()) ? file.type : mimeType;
  }

  if (blob.size > MAX_HERO_PHONE_OPTIMIZED_BYTES) {
    blob = await canvasToBlob(canvas, 'image/jpeg', 0.82);
    mimeType = 'image/jpeg';
  }
  if (blob.size > MAX_HERO_PHONE_OPTIMIZED_BYTES) {
    throw new Error(`حجم الصورة بعد التحسين (${formatFileSize(blob.size)}) يتجاوز 2 MB. اختر صورة أصغر.`);
  }

  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/jpeg' ? 'jpg' : 'webp';
  const previewUrl = URL.createObjectURL(blob);
  return {
    blob,
    previewUrl,
    mimeType,
    ext,
    width: targetW,
    height: targetH,
    originalSize: file.size
  };
}

function renderPlatformLogoSettings() {
  const url = state.draftPlatformSettings?.branding?.logoUrl || '';
  if (els.platformLogoPreview && !state.platformLogoFile) {
    els.platformLogoPreview.innerHTML = url
      ? `<img src="${escapeHTML(url)}" alt="شعار المنصة">`
      : 'N';
  }
  if (els.removePlatformLogoBtn) {
    els.removePlatformLogoBtn.disabled = !url && !state.platformLogoFile;
  }
}

function getActiveHeroPhoneMode(branding = {}) {
  const raw = branding.heroPhoneDisplayMode;
  if (raw === 'data' || raw === 'logo' || raw === 'image') return raw;
  return (state.heroPhoneImageFile?.previewUrl || branding.heroPhoneImageUrl) ? 'image' : 'data';
}

function renderHeroPhoneSettings() {
  const branding = state.draftPlatformSettings?.branding || {};
  const mode = getActiveHeroPhoneMode(branding);
  const heroFields = [
    ['heroTitlePrefixArInput', 'heroTitlePrefixAr'], ['heroTitleAccentArInput', 'heroTitleAccentAr'],
    ['heroTitleSuffixArInput', 'heroTitleSuffixAr'], ['heroDescriptionArInput', 'heroDescriptionAr'],
    ['heroTitlePrefixEnInput', 'heroTitlePrefixEn'], ['heroTitleAccentEnInput', 'heroTitleAccentEn'],
    ['heroTitleSuffixEnInput', 'heroTitleSuffixEn'], ['heroDescriptionEnInput', 'heroDescriptionEn'],
    ['heroPhoneTaglineArInput', 'heroPhoneTaglineAr'], ['heroPhoneVerifiedArInput', 'heroPhoneVerifiedAr'],
    ['heroPhoneTitleArInput', 'heroPhoneTitleAr'], ['heroPhoneTitleEnInput', 'heroPhoneTitleEn'],
    ['heroPhoneBadgeArInput', 'heroPhoneBadgeAr'], ['heroPhoneBadgeEnInput', 'heroPhoneBadgeEn'],
    ['heroPhoneTaglineEnInput', 'heroPhoneTaglineEn'], ['heroPhoneVerifiedEnInput', 'heroPhoneVerifiedEn'],
    ['heroPhoneLogoUrlInput', 'heroPhoneLogoUrl'], ['heroPhoneImageUrlInput', 'heroPhoneImageUrl']
  ];
  heroFields.forEach(([id, key]) => {
    const input = els[id];
    if (input && document.activeElement !== input && input.value !== (branding[key] || '')) input.value = branding[key] || '';
  });

  if (els.heroPhoneImageFitSelect) {
    els.heroPhoneImageFitSelect.value = branding.heroPhoneImageFit === 'contain' ? 'contain' : 'cover';
  }

  if (els.heroPhoneModeSwitch) {
    els.heroPhoneModeSwitch.querySelectorAll('[data-hero-phone-mode]').forEach((btn) => {
      const isSelected = btn.dataset.heroPhoneMode === mode;
      btn.classList.toggle('active', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
    });
  }
  if (els.heroPhonePanelData) els.heroPhonePanelData.classList.toggle('hidden', mode !== 'data');
  if (els.heroPhonePanelLogo) els.heroPhonePanelLogo.classList.toggle('hidden', mode !== 'logo');
  if (els.heroPhonePanelImage) els.heroPhonePanelImage.classList.toggle('hidden', mode !== 'image');

  const stagedUrl = state.heroPhoneImageFile?.previewUrl || '';
  const savedUrl = branding.heroPhoneImageUrl || '';
  const activeUrl = stagedUrl || savedUrl;
  const activeLogoUrl = branding.heroPhoneLogoUrl || branding.logoUrl || '';
  const imageFit = branding.heroPhoneImageFit === 'contain' ? 'contain' : 'cover';

  if (els.heroPhoneImageAltInput) {
    const nextAlt = branding.heroPhoneImageAlt || '';
    if (els.heroPhoneImageAltInput.value !== nextAlt && document.activeElement !== els.heroPhoneImageAltInput) {
      els.heroPhoneImageAltInput.value = nextAlt;
    }
  }

  if (els.heroPhoneImagePreview) {
    if (mode === 'image' && activeUrl) {
      const altText = branding.heroPhoneImageAlt || 'معاينة شاشة الهاتف';
      els.heroPhoneImagePreview.innerHTML = `<img src="${escapeHTML(activeUrl)}" alt="${escapeHTML(altText)}" class="${imageFit === 'contain' ? 'is-contain' : ''}">`;
    } else if (mode === 'logo') {
      els.heroPhoneImagePreview.innerHTML = `
        <div class="hero-phone-mini-logo-only">
          <div class="hero-phone-mini-mark">
            ${activeLogoUrl ? `<img src="${escapeHTML(activeLogoUrl)}" alt="">` : 'N'}
          </div>
        </div>
      `;
    } else {
      const titleText = branding.heroPhoneTitleAr || 'Nasser Apps';
      const subText = branding.heroPhoneTaglineAr || 'تطبيقات أندرويد آمنة ومحدثة';
      els.heroPhoneImagePreview.innerHTML = `
        <div class="hero-phone-mini-default">
          <div class="hero-phone-mini-mark">${activeLogoUrl ? `<img src="${escapeHTML(activeLogoUrl)}" alt="" style="width:78%;height:78%;object-fit:contain">` : 'N'}</div>
          <span>${escapeHTML(titleText)}</span>
          <small>${escapeHTML(subText)}</small>
        </div>
      `;
    }
  }

  if (els.removeHeroPhoneImageBtn) {
    els.removeHeroPhoneImageBtn.disabled = !activeUrl;
  }
}

if (els.platformLogoInput) {
  els.platformLogoInput.addEventListener('change', () => {
    const file = els.platformLogoInput.files?.[0] || null;
    state.platformLogoFile = file;
    if (!file) {
      showAlert(els.platformLogoStatus, '');
      renderPlatformLogoSettings();
      return;
    }
    if (!ALLOWED_ICON_MIMES.includes(file.type) || file.size > MAX_ICON_SIZE_BYTES) {
      state.platformLogoFile = null;
      els.platformLogoInput.value = '';
      showAlert(els.platformLogoStatus, 'اختر PNG أو JPG أو WEBP بحجم لا يتجاوز 2MB.', 'error');
      renderPlatformLogoSettings();
      return;
    }
    if (state.platformLogoPreviewUrl) URL.revokeObjectURL(state.platformLogoPreviewUrl);
    state.platformLogoPreviewUrl = URL.createObjectURL(file);
    if (els.platformLogoPreview) {
      els.platformLogoPreview.innerHTML = `<img src="${state.platformLogoPreviewUrl}" alt="معاينة شعار المنصة">`;
    }
    if (els.removePlatformLogoBtn) els.removePlatformLogoBtn.disabled = false;
    applyAdminPlatformBranding(state.draftPlatformSettings);
    showAlert(els.platformLogoStatus, 'تم تحديث معاينة الشعار في لوحة الأدمن. اضغط «حفظ التغييرات» لنشره على المنصة وكل صفحاتها.', 'info');
  });
}

if (els.removePlatformLogoBtn) {
  els.removePlatformLogoBtn.addEventListener('click', () => {
    state.platformLogoFile = null;
    if (state.platformLogoPreviewUrl) URL.revokeObjectURL(state.platformLogoPreviewUrl);
    state.platformLogoPreviewUrl = '';
    state.draftPlatformSettings.branding = { ...(state.draftPlatformSettings.branding || {}), logoUrl: '', logoAlt: 'Nasser Apps' };
    if (els.platformLogoInput) els.platformLogoInput.value = '';
    renderPlatformLogoSettings();
    showAlert(els.platformLogoStatus, 'سيتم إزالة الشعار المخصص عند حفظ التغييرات.', 'info');
    applyAdminPlatformBranding(state.draftPlatformSettings);
  });
}

if (els.heroPhoneModeSwitch) {
  els.heroPhoneModeSwitch.querySelectorAll('[data-hero-phone-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = btn.dataset.heroPhoneMode;
      if (nextMode !== 'data' && nextMode !== 'logo' && nextMode !== 'image') return;
      state.draftPlatformSettings.branding = {
        ...(state.draftPlatformSettings.branding || {}),
        heroPhoneDisplayMode: nextMode
      };
      renderHeroPhoneSettings();
      renderWebsiteAppearancePreview();
    });
  });
}

if (els.heroPhoneSelectBtn && els.heroPhoneImageInput) {
  els.heroPhoneSelectBtn.addEventListener('click', () => {
    els.heroPhoneImageInput.click();
  });
}

if (els.heroPhoneImageInput) {
  els.heroPhoneImageInput.addEventListener('change', async () => {
    const file = els.heroPhoneImageInput.files?.[0] || null;
    if (!file) return;
    showAlert(els.heroPhoneImageStatus, 'جاري فحص الصورة وتحسينها للمتجر...', 'info');
    try {
      const optimized = await optimizeHeroPhoneImage(file);
      clearStagedHeroPhoneFile();
      state.heroPhoneImageFile = optimized;
      state.draftPlatformSettings.branding = {
        ...(state.draftPlatformSettings.branding || {}),
        heroPhoneDisplayMode: 'image'
      };
      renderHeroPhoneSettings();
      renderWebsiteAppearancePreview();
      showAlert(
        els.heroPhoneImageStatus,
        `تم تجهيز الصورة (${optimized.width}×${optimized.height} · ${formatFileSize(optimized.blob.size)}) — اضغط "حفظ التغييرات" لرفعها وعرضها في الصفحة الرئيسية.`,
        'info'
      );
    } catch (err) {
      clearStagedHeroPhoneFile();
      els.heroPhoneImageInput.value = '';
      renderHeroPhoneSettings();
      showAlert(els.heroPhoneImageStatus, err?.message || 'تعذر تجهيز صورة شاشة الهاتف.', 'error');
    }
  });
}

if (els.removeHeroPhoneImageBtn) {
  els.removeHeroPhoneImageBtn.addEventListener('click', () => {
    clearStagedHeroPhoneFile();
    if (els.heroPhoneImageInput) els.heroPhoneImageInput.value = '';
    state.draftPlatformSettings.branding = {
      ...(state.draftPlatformSettings.branding || {}),
      heroPhoneImageUrl: ''
    };
    renderHeroPhoneSettings();
    renderWebsiteAppearancePreview();
    showAlert(els.heroPhoneImageStatus, 'تم حذف صورة شاشة الهاتف من المعاينة. اضغط "حفظ التغييرات" لاعتمادها.', 'info');
  });
}

if (els.heroPhoneImageFitSelect) {
  els.heroPhoneImageFitSelect.addEventListener('change', () => {
    state.draftPlatformSettings.branding = {
      ...(state.draftPlatformSettings.branding || {}),
      heroPhoneImageFit: els.heroPhoneImageFitSelect.value === 'contain' ? 'contain' : 'cover'
    };
    renderHeroPhoneSettings();
    renderWebsiteAppearancePreview();
  });
}

const HERO_COPY_FIELDS = [
  ['heroTitlePrefixArInput', 'heroTitlePrefixAr'], ['heroTitleAccentArInput', 'heroTitleAccentAr'],
  ['heroTitleSuffixArInput', 'heroTitleSuffixAr'], ['heroDescriptionArInput', 'heroDescriptionAr'],
  ['heroTitlePrefixEnInput', 'heroTitlePrefixEn'], ['heroTitleAccentEnInput', 'heroTitleAccentEn'],
  ['heroTitleSuffixEnInput', 'heroTitleSuffixEn'], ['heroDescriptionEnInput', 'heroDescriptionEn'],
  ['heroPhoneTaglineArInput', 'heroPhoneTaglineAr'], ['heroPhoneVerifiedArInput', 'heroPhoneVerifiedAr'],
  ['heroPhoneTitleArInput', 'heroPhoneTitleAr'], ['heroPhoneTitleEnInput', 'heroPhoneTitleEn'],
  ['heroPhoneBadgeArInput', 'heroPhoneBadgeAr'], ['heroPhoneBadgeEnInput', 'heroPhoneBadgeEn'],
  ['heroPhoneTaglineEnInput', 'heroPhoneTaglineEn'], ['heroPhoneVerifiedEnInput', 'heroPhoneVerifiedEn'],
  ['heroPhoneLogoUrlInput', 'heroPhoneLogoUrl'], ['heroPhoneImageUrlInput', 'heroPhoneImageUrl']
];
HERO_COPY_FIELDS.forEach(([id, key]) => {
  const input = els[id];
  if (!input) return;
  input.addEventListener('input', () => {
    const val = input.value.slice(0, input.maxLength > 0 ? input.maxLength : 320);
    if (key === 'heroPhoneImageUrl' && val.trim()) {
      clearStagedHeroPhoneFile();
      if (els.heroPhoneImageInput) els.heroPhoneImageInput.value = '';
    }
    state.draftPlatformSettings.branding = {
      ...(state.draftPlatformSettings.branding || {}),
      [key]: val
    };
    if (key.startsWith('heroPhone')) {
      renderHeroPhoneSettings();
      renderWebsiteAppearancePreview();
    }
  });
});

if (els.heroPhoneImageAltInput) {
  els.heroPhoneImageAltInput.addEventListener('input', () => {
    state.draftPlatformSettings.branding = {
      ...(state.draftPlatformSettings.branding || {}),
      heroPhoneImageAlt: els.heroPhoneImageAltInput.value.trim().slice(0, 120) || 'Nasser Apps Preview'
    };
  });
}

if (els.savePlatformDesignBtn) {
  els.savePlatformDesignBtn.addEventListener('click', async () => {
    showAlert(els.platformDesignAlert, '');
    // Validate any manually typed HEX inputs in the currently rendered color grid
    if (els.designColorInputsGrid) {
      const invalidHex = Array.from(els.designColorInputsGrid.querySelectorAll('[data-color-hex]')).find(
        (inp) => !/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(inp.value.trim())
      );
      if (invalidHex) {
        showAlert(els.platformDesignAlert, `قيمة اللون غير صالحة (${invalidHex.value}). استخدم صيغة HEX مثل #0F766E.`, 'error');
        invalidHex.focus();
        return;
      }
    }

    const cleanSettings = normalizePlatformSettings(state.draftPlatformSettings);
    els.savePlatformDesignBtn.disabled = true;
    try {
      let cachedToken = '';
      if (state.platformLogoFile || state.heroPhoneImageFile) {
        await ensurePreUploadConditions();
        cachedToken = await getFreshAdminAccessToken();
      }

      if (state.platformLogoFile) {
        const file = state.platformLogoFile;
        const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
        const objectPath = `icons/platform/brand-${Date.now()}-${Math.random().toString(36).slice(2,8)}.${ext}`;
        await uploadFormDataWithXHR({ objectPath, fileOrBlob: file, fileName: objectPath.split('/').pop(), mimeType: file.type, accessToken: cachedToken, timeoutMs: ICON_UPLOAD_TIMEOUT_MS });
        const { data: publicData } = supabase.storage.from('apks').getPublicUrl(objectPath);
        if (!publicData?.publicUrl || !safeURL(publicData.publicUrl)) throw new Error('تم رفع الشعار لكن تعذر إنشاء رابطه العام.');
        cleanSettings.branding = { ...(cleanSettings.branding || {}), logoUrl: publicData.publicUrl, logoAlt: 'Nasser Apps' };
      }

      if (state.heroPhoneImageFile) {
        const prepared = state.heroPhoneImageFile;
        const objectPath = `icons/platform/hero-phone-${Date.now()}-${Math.random().toString(36).slice(2,8)}.${prepared.ext}`;
        await uploadFormDataWithXHR({
          objectPath,
          fileOrBlob: prepared.blob,
          fileName: objectPath.split('/').pop(),
          mimeType: prepared.mimeType,
          accessToken: cachedToken,
          timeoutMs: ICON_UPLOAD_TIMEOUT_MS
        });
        const { data: publicData } = supabase.storage.from('apks').getPublicUrl(objectPath);
        if (!publicData?.publicUrl || !safeURL(publicData.publicUrl)) throw new Error('تم رفع صورة شاشة الهاتف لكن تعذر إنشاء رابطها العام.');
        cleanSettings.branding = {
          ...(cleanSettings.branding || {}),
          heroPhoneDisplayMode: 'image',
          heroPhoneImageUrl: publicData.publicUrl,
          heroPhoneImageAlt: cleanSettings.branding?.heroPhoneImageAlt || 'Nasser Apps Preview'
        };
      }

      const payload = {
        id: 1,
        settings: cleanSettings,
        updated_at: new Date().toISOString()
      };
      const { error } = await supabase
        .from('platform_settings')
        .upsert(payload, { onConflict: 'id' });

      if (error) {
        if (isMissingRelationError(error)) {
          state.platformTableMissing = true;
          if (els.platformDesignSchemaNotice) els.platformDesignSchemaNotice.classList.remove('hidden');
          throw new Error('جدول platform_settings غير موجود بعد في Supabase. انسخ كود SQL ونفّذه في محرر SQL أولاً.');
        }
        throw error;
      }

      state.platformTableMissing = false;
      if (els.platformDesignSchemaNotice) els.platformDesignSchemaNotice.classList.add('hidden');
      state.platformSettings = cleanSettings;
      state.draftPlatformSettings = normalizePlatformSettings(cleanSettings);
      const activeAdminTheme = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      applyPlatformDesignToElement(document.documentElement, cleanSettings, activeAdminTheme, { lang: 'ar', doc: document });
      state.platformLogoFile = null;
      if (state.platformLogoPreviewUrl) URL.revokeObjectURL(state.platformLogoPreviewUrl);
      state.platformLogoPreviewUrl = '';
      applyAdminPlatformBranding(cleanSettings);
      clearStagedHeroPhoneFile();
      if (els.platformLogoInput) els.platformLogoInput.value = '';
      if (els.heroPhoneImageInput) els.heroPhoneImageInput.value = '';
      showAlert(els.platformLogoStatus, '');
      showAlert(els.heroPhoneImageStatus, '');
      renderPlatformLogoSettings();
      renderHeroPhoneSettings();
      writeCachedPlatformSettings(cleanSettings);
      renderDesignControlCenter();
      renderWebsiteAppearancePreview();
      showAlert(els.platformDesignAlert, 'تم حفظ إعدادات التصميم والمظهر وشاشة الهاتف ونشرها على المتجر بنجاح.', 'success');
      showGlobalAlert('تم حفظ ونشر إعدادات تصميم المنصة بنجاح.', 'success');
    } catch (err) {
      showAlert(els.platformDesignAlert, err.message || 'تعذر حفظ إعدادات التصميم.', 'error');
    } finally {
      els.savePlatformDesignBtn.disabled = false;
    }
  });
}

if (els.resetPlatformDesignBtn) {
  els.resetPlatformDesignBtn.addEventListener('click', async () => {
    const confirmed = await confirmAction(
      'استعادة الإعدادات الافتراضية',
      'هل تريد استعادة جميع الألوان والخطوط وترتيب الأقسام ومكونات الواجهة إلى التصميم الافتراضي الأصلي لـ Nasser Apps؟',
      'استعادة الافتراضي',
      true
    );
    if (!confirmed) return;

    const defaults = createDefaultPlatformSettings();
    state.platformLogoFile = null;
    clearStagedHeroPhoneFile();
    if (els.platformLogoInput) els.platformLogoInput.value = '';
    if (els.heroPhoneImageInput) els.heroPhoneImageInput.value = '';
    showAlert(els.platformLogoStatus, '');
    showAlert(els.heroPhoneImageStatus, '');
    state.draftPlatformSettings = defaults;
    state.designPaletteMode = 'dark';
    state.previewTheme = 'dark';
    writeCachedPlatformSettings(defaults);
    renderDesignControlCenter();
    renderWebsiteAppearancePreview();

    if (!state.platformTableMissing) {
      try {
        const { error } = await supabase
          .from('platform_settings')
          .upsert({ id: 1, settings: defaults, updated_at: new Date().toISOString() }, { onConflict: 'id' });
        if (!error) {
          state.platformSettings = createDefaultPlatformSettings();
          showAlert(els.platformDesignAlert, 'تمت استعادة الإعدادات الافتراضية وحفظها بنجاح.', 'success');
          showGlobalAlert('تمت استعادة الإعدادات الافتراضية للمنصة.', 'success');
          return;
        }
      } catch {
        // fallback alert below
      }
    }
    showAlert(els.platformDesignAlert, 'تمت استعادة القيم الافتراضية في المحرر والمعاينة.', 'info');
  });
}

// Initialize Auth State cleanly without duplicate boot calls or stale race conditions
const { data: initialAuth } = await supabase.auth.getSession();
await verifyAdminAndBoot(initialAuth ? initialAuth.session : null);

supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') {
    // Initial session is handled by the bootstrap below; fresh password sign-ins
    // are verified explicitly by the login form after signInWithPassword resolves.
    return;
  }

  if (event === 'SIGNED_OUT') {
    if (isForcingSignOut) {
      return;
    }
    authCheckSeq += 1;
    dataLoadSeq += 1;
    state.session = null;
    clearAdminState();
    showView('auth');
    return;
  }

  if (
    event === 'TOKEN_REFRESHED' &&
    session &&
    session.user &&
    state.profile &&
    state.profile.user_id === session.user.id &&
    state.profile.role === 'admin'
  ) {
    state.session = session;
    return;
  }

  // Supabase auth callbacks run while the auth lock is held. Defer profile/database
  // verification until after the callback returns to avoid auth-lock deadlocks.
  setTimeout(() => {
    verifyAdminAndBoot(session).catch((err) => {
      console.error('Admin session verification failed:', err);
      showAlert(els.loginMessage, 'تعذر التحقق من جلسة الدخول. حدّث الصفحة وحاول مرة أخرى.', 'error');
      showView('auth');
    });
  }, 0);
});
