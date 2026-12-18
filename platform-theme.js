/* ==========================================================================
   NASSER APPS — PLATFORM DESIGN CONTROL SYSTEM & PUBLIC THEME LOADER
   Central schema, validation, font lazy-loading, preset palettes, CSS variable
   binding, and non-blocking storefront section/layout orchestrator.
   ========================================================================== */

export const PLATFORM_SETTINGS_STORAGE_KEY = 'nasser_apps_platform_settings_v1';

export const FONT_OPTIONS = Object.freeze([
  {
    key: 'Tajawal',
    labelAr: 'Tajawal (الافتراضي)',
    labelEn: 'Tajawal (Default)',
    cssStack: "'Tajawal', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    googleHref: ''
  },
  {
    key: 'IBM Plex Sans Arabic',
    labelAr: 'IBM Plex Sans Arabic — هندسي دقيق',
    labelEn: 'IBM Plex Sans Arabic',
    cssStack: "'IBM Plex Sans Arabic', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    googleHref: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap'
  },
  {
    key: 'Cairo',
    labelAr: 'Cairo — حديث ومتوازن',
    labelEn: 'Cairo',
    cssStack: "'Cairo', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    googleHref: 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&display=swap'
  },
  {
    key: 'Noto Sans Arabic',
    labelAr: 'Noto Sans Arabic — واضح ومقروء',
    labelEn: 'Noto Sans Arabic',
    cssStack: "'Noto Sans Arabic', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    googleHref: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;500;600;700;800&display=swap'
  },
  {
    key: 'Plus Jakarta Sans',
    labelAr: 'Plus Jakarta Sans — إنجليزي أنيق',
    labelEn: 'Plus Jakarta Sans',
    cssStack: "'Plus Jakarta Sans', 'Tajawal', system-ui, -apple-system, sans-serif",
    googleHref: ''
  }
]);

export const THEME_PRESETS = Object.freeze([
  {
    id: 'nasser-teal',
    nameAr: 'Nasser Studio (الافتراضي)',
    nameEn: 'Nasser Studio (Default)',
    dark: {
      primary: '#2DD4BF',
      secondary: '#14B8A6',
      accent: '#F59E0B',
      background: '#07090D',
      surface: '#11161F',
      text: '#F4F7FB',
      muted: '#7B889D',
      border: '#1F2937',
      success: '#34D399',
      warning: '#FBBF24',
      error: '#FB7185'
    },
    light: {
      primary: '#0F766E',
      secondary: '#0D5E58',
      accent: '#B45309',
      background: '#F8F9FB',
      surface: '#FFFFFF',
      text: '#0B1017',
      muted: '#64748B',
      border: '#E2E8F0',
      success: '#047857',
      warning: '#B45309',
      error: '#B91C1C'
    }
  },
  {
    id: 'midnight-indigo',
    nameAr: 'نيلي ليلي احترافي',
    nameEn: 'Midnight Indigo',
    dark: {
      primary: '#818CF8',
      secondary: '#6366F1',
      accent: '#38BDF8',
      background: '#080B14',
      surface: '#121826',
      text: '#F8FAFC',
      muted: '#94A3B8',
      border: '#232D42',
      success: '#34D399',
      warning: '#FBBF24',
      error: '#FB7185'
    },
    light: {
      primary: '#4F46E5',
      secondary: '#4338CA',
      accent: '#0284C7',
      background: '#F7F8FC',
      surface: '#FFFFFF',
      text: '#0F172A',
      muted: '#64748B',
      border: '#DCE1EE',
      success: '#059669',
      warning: '#D97706',
      error: '#DC2626'
    }
  },
  {
    id: 'emerald-gold',
    nameAr: 'زمردي وذهبي',
    nameEn: 'Emerald & Gold',
    dark: {
      primary: '#10B981',
      secondary: '#059669',
      accent: '#FBBF24',
      background: '#060C0A',
      surface: '#0F1A16',
      text: '#F2FBF7',
      muted: '#829C92',
      border: '#1D3029',
      success: '#34D399',
      warning: '#FBBF24',
      error: '#F87171'
    },
    light: {
      primary: '#047857',
      secondary: '#065F46',
      accent: '#B45309',
      background: '#F6FAF8',
      surface: '#FFFFFF',
      text: '#0B1612',
      muted: '#5D7269',
      border: '#DCE7E2',
      success: '#047857',
      warning: '#B45309',
      error: '#B91C1C'
    }
  },
  {
    id: 'arctic-blue',
    nameAr: 'أزرق تقني صافي',
    nameEn: 'Arctic Tech Blue',
    dark: {
      primary: '#38BDF8',
      secondary: '#0EA5E9',
      accent: '#F59E0B',
      background: '#070B10',
      surface: '#101823',
      text: '#F1F5F9',
      muted: '#8496AB',
      border: '#1E2C3E',
      success: '#22C55E',
      warning: '#F59E0B',
      error: '#EF4444'
    },
    light: {
      primary: '#0284C7',
      secondary: '#0369A1',
      accent: '#D97706',
      background: '#F5F9FC',
      surface: '#FFFFFF',
      text: '#0B131E',
      muted: '#5E7287',
      border: '#D9E5F0',
      success: '#15803D',
      warning: '#B45309',
      error: '#B91C1C'
    }
  },
  {
    id: 'obsidian-amber',
    nameAr: 'كهرماني داكن',
    nameEn: 'Obsidian Amber',
    dark: {
      primary: '#F59E0B',
      secondary: '#D97706',
      accent: '#2DD4BF',
      background: '#09090B',
      surface: '#151519',
      text: '#FAFAFA',
      muted: '#9494A3',
      border: '#27272E',
      success: '#34D399',
      warning: '#FBBF24',
      error: '#FB7185'
    },
    light: {
      primary: '#B45309',
      secondary: '#92400E',
      accent: '#0F766E',
      background: '#FAF9F6',
      surface: '#FFFFFF',
      text: '#141210',
      muted: '#6E685F',
      border: '#E8E3DA',
      success: '#047857',
      warning: '#B45309',
      error: '#B91C1C'
    }
  }
]);

export const DESIGN_SECTIONS_META = Object.freeze([
  { id: 'header', labelAr: 'الشريط العلوي (Header)', labelEn: 'Header', supportsCopy: false, group: 'chrome' },
  { id: 'hero', labelAr: 'القسم الرئيسي (Hero Banner)', labelEn: 'Hero Banner', supportsCopy: true, group: 'chrome' },
  { id: 'search', labelAr: 'شريط البحث', labelEn: 'Search Controls', supportsCopy: false, group: 'catalog' },
  { id: 'featured', labelAr: 'التطبيقات المميزة', labelEn: 'Featured Apps', supportsCopy: true, group: 'main' },
  { id: 'shelves', labelAr: 'الأبرز وأحدث الإصدارات', labelEn: 'Popular & Latest Shelves', supportsCopy: false, group: 'main' },
  { id: 'categoriesShowcase', labelAr: 'بطاقات استعراض التصنيفات', labelEn: 'Categories Showcase', supportsCopy: true, group: 'main' },
  { id: 'apps', labelAr: 'مكتبة التطبيقات الرئيسية', labelEn: 'Applications Catalog', supportsCopy: true, group: 'main' },
  { id: 'categoryFilters', labelAr: 'فلاتر التصنيفات', labelEn: 'Category Filters', supportsCopy: false, group: 'catalog' },
  { id: 'platformFilters', labelAr: 'فلاتر المنصات', labelEn: 'Platform Filters', supportsCopy: false, group: 'catalog' },
  { id: 'whatsNew', labelAr: 'سجل التحديثات (What\'s New)', labelEn: 'What\'s New', supportsCopy: true, group: 'main' },
  { id: 'developer', labelAr: 'قسم عن المطور', labelEn: 'About Developer Section', supportsCopy: true, group: 'main' },
  { id: 'devBio', labelAr: 'النبذة التعريفية للمطور', labelEn: 'Developer Bio', supportsCopy: false, group: 'developer' },
  { id: 'devContact', labelAr: 'أزرار التواصل المباشر للمطور', labelEn: 'Developer Contact Buttons', supportsCopy: false, group: 'developer' },
  { id: 'devSocials', labelAr: 'الروابط الاجتماعية للمطور', labelEn: 'Developer Social Links', supportsCopy: false, group: 'developer' },
  { id: 'about', labelAr: 'معلومات المنصة', labelEn: 'Platform Info', supportsCopy: true, group: 'main' },
  { id: 'footer', labelAr: 'تذييل الموقع (Footer)', labelEn: 'Footer', supportsCopy: false, group: 'chrome' },
  { id: 'bottomNav', labelAr: 'شريط التنقل السفلي للهاتف', labelEn: 'Mobile Bottom Bar', supportsCopy: false, group: 'chrome' }
]);

export const PROPOSED_PLATFORM_SETTINGS_SQL = `-- Nasser Apps — Platform Design Control Center Migration
-- Idempotent migration for public.platform_settings

CREATE TABLE IF NOT EXISTS public.platform_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view platform settings" ON public.platform_settings;
CREATE POLICY "Public can view platform settings"
  ON public.platform_settings FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins manage platform settings" ON public.platform_settings;
CREATE POLICY "Admins manage platform settings"
  ON public.platform_settings FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

GRANT SELECT ON TABLE public.platform_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.platform_settings TO authenticated;`;

function createDefaultSections() {
  return DESIGN_SECTIONS_META.map((sec, idx) => ({
    id: sec.id,
    enabled: true,
    order: idx + 1,
    title: '',
    description: ''
  }));
}

export function createDefaultPlatformSettings() {
  const basePreset = THEME_PRESETS[0];
  return {
    version: 1,
    branding: {
      logoUrl: '',
      logoAlt: 'Nasser Apps',
      heroPhoneImageUrl: '',
      heroPhoneImageAlt: 'Nasser Apps Preview',
      heroPhoneDisplayMode: 'data',
      heroPhoneImageFit: 'cover',
      heroPhoneLogoUrl: '',
      heroPhoneTitleAr: 'Nasser Apps',
      heroPhoneTitleEn: 'Nasser Apps',
      heroPhoneBadgeAr: 'رسمي',
      heroPhoneBadgeEn: 'Official',
      heroTitlePrefixAr: 'اكتشف أفضل',
      heroTitleAccentAr: 'التطبيقات',
      heroTitleSuffixAr: 'لجهازك الأندرويد',
      heroDescriptionAr: 'منصة Nasser Apps الرسمية لاستعراض وتنزيل تطبيقات ومشاريع ناصر البرمجية بحزم موثقة، مواصفات واضحة، وسجل تحديثات مستمر.',
      heroTitlePrefixEn: 'Discover the best',
      heroTitleAccentEn: 'apps',
      heroTitleSuffixEn: 'for your Android device',
      heroDescriptionEn: 'The official Nasser Apps platform to explore and download trusted Android apps and software projects, with clear specifications and continuous updates.',
      heroPhoneTaglineAr: 'تطبيقات أندرويد آمنة ومحدثة',
      heroPhoneTaglineEn: 'Verified & updated Android apps',
      heroPhoneVerifiedAr: 'إصدارات رسمية مباشرة',
      heroPhoneVerifiedEn: 'Direct Official Builds'
    },
    theme: {
      defaultTheme: 'dark',
      allowPublicThemeSwitch: true,
      presetId: basePreset.id,
      customizeColors: false,
      dark: { ...basePreset.dark },
      light: { ...basePreset.light }
    },
    typography: {
      mainFont: 'Tajawal',
      headingFont: 'Tajawal',
      bodyFont: 'Tajawal',
      baseFontSize: 15,
      headingWeight: 800,
      bodyWeight: 400
    },
    sections: createDefaultSections(),
    components: {
      borderRadius: 14,
      cardStyle: 'bordered',
      buttonStyle: 'solid',
      cardShadow: 'subtle',
      spacingScale: 'balanced',
      headerStyle: 'sticky-blur',
      navigationStyle: 'pills',
      imagePresentation: 'cover'
    }
  };
}

export const DEFAULT_PLATFORM_SETTINGS = createDefaultPlatformSettings();

export function sanitizeHexColor(value, fallback) {
  const raw = String(value || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(raw)) {
    const r = raw[1];
    const g = raw[2];
    const b = raw[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
}

function hexToRgb(hex) {
  const clean = sanitizeHexColor(hex, '#0F766E').slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
}

function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function adjustHex(hex, delta) {
  const { r, g, b } = hexToRgb(hex);
  const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const nr = clampByte(r + delta).toString(16).padStart(2, '0');
  const ng = clampByte(g + delta).toString(16).padStart(2, '0');
  const nb = clampByte(b + delta).toString(16).padStart(2, '0');
  return `#${nr}${ng}${nb}`.toUpperCase();
}

function getContrastOnHex(hex) {
  const { r, g, b } = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#041815' : '#FFFFFF';
}

function clampInt(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

const VALID_FONTS = new Set(FONT_OPTIONS.map((f) => f.key));
const VALID_MODES = new Set(['dark', 'light', 'system']);
const VALID_CARD_STYLES = new Set(['bordered', 'elevated', 'glass', 'flat']);
const VALID_BUTTON_STYLES = new Set(['solid', 'outline', 'soft']);
const VALID_SHADOW_STYLES = new Set(['none', 'subtle', 'medium', 'strong']);
const VALID_SPACING = new Set(['compact', 'balanced', 'spacious']);
const VALID_HEADER_STYLES = new Set(['sticky-blur', 'solid', 'minimal']);
const VALID_NAV_STYLES = new Set(['pills', 'underline', 'minimal']);
const VALID_IMAGE_FIT = new Set(['cover', 'contain', 'padded']);
const VALID_HERO_PHONE_MODES = new Set(['data', 'image', 'logo']);
const VALID_HERO_PHONE_IMAGE_FITS = new Set(['cover', 'contain']);

function normalizePaletteGroup(rawGroup, fallbackGroup) {
  const src = rawGroup && typeof rawGroup === 'object' ? rawGroup : {};
  const keys = ['primary', 'secondary', 'accent', 'background', 'surface', 'text', 'muted', 'border', 'success', 'warning', 'error'];
  const result = {};
  keys.forEach((k) => {
    result[k] = sanitizeHexColor(src[k], fallbackGroup[k]);
  });
  return result;
}

function cleanSettingText(value, fallback, maxLength) {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, maxLength) : fallback;
}

export function normalizePlatformSettings(raw) {
  const defaults = createDefaultPlatformSettings();
  if (!raw || typeof raw !== 'object') return defaults;

  const rawTheme = raw.theme && typeof raw.theme === 'object' ? raw.theme : {};
  const rawTypo = raw.typography && typeof raw.typography === 'object' ? raw.typography : {};
  const rawComp = raw.components && typeof raw.components === 'object' ? raw.components : {};
  const rawBranding = raw.branding && typeof raw.branding === 'object' ? raw.branding : {};

  // Sections normalization preserving canonical IDs and order
  const rawSectionsMap = new Map();
  if (Array.isArray(raw.sections)) {
    raw.sections.forEach((sec, idx) => {
      if (sec && typeof sec === 'object' && sec.id) {
        rawSectionsMap.set(String(sec.id), { ...sec, _idx: idx });
      }
    });
  } else if (raw.sections && typeof raw.sections === 'object') {
    Object.entries(raw.sections).forEach(([id, sec], idx) => {
      if (sec && typeof sec === 'object') {
        rawSectionsMap.set(id, { id, ...sec, _idx: idx });
      }
    });
  }

  const sections = DESIGN_SECTIONS_META.map((meta, idx) => {
    const incoming = rawSectionsMap.get(meta.id);
    return {
      id: meta.id,
      enabled: incoming ? incoming.enabled !== false : true,
      order: incoming && Number.isFinite(Number(incoming.order)) ? Number(incoming.order) : idx + 1,
      title: incoming && typeof incoming.title === 'string' ? incoming.title.trim().slice(0, 140) : '',
      description: incoming && typeof incoming.description === 'string' ? incoming.description.trim().slice(0, 280) : ''
    };
  });
  sections.sort((a, b) => a.order - b.order);
  const orderedSections = sections.map((sec, idx) => ({ ...sec, order: idx + 1 }));

  return {
    version: 1,
    branding: {
      logoUrl: typeof rawBranding.logoUrl === 'string' && /^https:\/\//i.test(rawBranding.logoUrl.trim()) ? rawBranding.logoUrl.trim().slice(0, 2048) : '',
      logoAlt: typeof rawBranding.logoAlt === 'string' && rawBranding.logoAlt.trim() ? rawBranding.logoAlt.trim().slice(0, 120) : defaults.branding.logoAlt,
      heroPhoneImageUrl: typeof rawBranding.heroPhoneImageUrl === 'string' && /^https:\/\//i.test(rawBranding.heroPhoneImageUrl.trim()) ? rawBranding.heroPhoneImageUrl.trim().slice(0, 2048) : '',
      heroPhoneImageAlt: typeof rawBranding.heroPhoneImageAlt === 'string' && rawBranding.heroPhoneImageAlt.trim() ? rawBranding.heroPhoneImageAlt.trim().slice(0, 120) : defaults.branding.heroPhoneImageAlt,
      heroPhoneDisplayMode: VALID_HERO_PHONE_MODES.has(rawBranding.heroPhoneDisplayMode)
        ? rawBranding.heroPhoneDisplayMode
        : (typeof rawBranding.heroPhoneImageUrl === 'string' && /^https:\/\//i.test(rawBranding.heroPhoneImageUrl.trim()) ? 'image' : defaults.branding.heroPhoneDisplayMode),
      heroPhoneImageFit: VALID_HERO_PHONE_IMAGE_FITS.has(rawBranding.heroPhoneImageFit) ? rawBranding.heroPhoneImageFit : defaults.branding.heroPhoneImageFit,
      heroPhoneLogoUrl: typeof rawBranding.heroPhoneLogoUrl === 'string' && /^https:\/\//i.test(rawBranding.heroPhoneLogoUrl.trim()) ? rawBranding.heroPhoneLogoUrl.trim().slice(0, 2048) : '',
      heroPhoneTitleAr: cleanSettingText(rawBranding.heroPhoneTitleAr, defaults.branding.heroPhoneTitleAr, 60),
      heroPhoneTitleEn: cleanSettingText(rawBranding.heroPhoneTitleEn, defaults.branding.heroPhoneTitleEn, 60),
      heroPhoneBadgeAr: cleanSettingText(rawBranding.heroPhoneBadgeAr, defaults.branding.heroPhoneBadgeAr, 24),
      heroPhoneBadgeEn: cleanSettingText(rawBranding.heroPhoneBadgeEn, defaults.branding.heroPhoneBadgeEn, 24),
      heroTitlePrefixAr: cleanSettingText(rawBranding.heroTitlePrefixAr, defaults.branding.heroTitlePrefixAr, 70),
      heroTitleAccentAr: cleanSettingText(rawBranding.heroTitleAccentAr, defaults.branding.heroTitleAccentAr, 50),
      heroTitleSuffixAr: cleanSettingText(rawBranding.heroTitleSuffixAr, defaults.branding.heroTitleSuffixAr, 70),
      heroDescriptionAr: cleanSettingText(rawBranding.heroDescriptionAr, defaults.branding.heroDescriptionAr, 320),
      heroTitlePrefixEn: cleanSettingText(rawBranding.heroTitlePrefixEn, defaults.branding.heroTitlePrefixEn, 70),
      heroTitleAccentEn: cleanSettingText(rawBranding.heroTitleAccentEn, defaults.branding.heroTitleAccentEn, 50),
      heroTitleSuffixEn: cleanSettingText(rawBranding.heroTitleSuffixEn, defaults.branding.heroTitleSuffixEn, 70),
      heroDescriptionEn: cleanSettingText(rawBranding.heroDescriptionEn, defaults.branding.heroDescriptionEn, 320),
      heroPhoneTaglineAr: cleanSettingText(rawBranding.heroPhoneTaglineAr, defaults.branding.heroPhoneTaglineAr, 100),
      heroPhoneTaglineEn: cleanSettingText(rawBranding.heroPhoneTaglineEn, defaults.branding.heroPhoneTaglineEn, 100),
      heroPhoneVerifiedAr: cleanSettingText(rawBranding.heroPhoneVerifiedAr, defaults.branding.heroPhoneVerifiedAr, 80),
      heroPhoneVerifiedEn: cleanSettingText(rawBranding.heroPhoneVerifiedEn, defaults.branding.heroPhoneVerifiedEn, 80)
    },
    theme: {
      defaultTheme: VALID_MODES.has(rawTheme.defaultTheme) ? rawTheme.defaultTheme : defaults.theme.defaultTheme,
      allowPublicThemeSwitch: rawTheme.allowPublicThemeSwitch !== false,
      presetId: typeof rawTheme.presetId === 'string' && rawTheme.presetId.trim() ? rawTheme.presetId.trim() : defaults.theme.presetId,
      customizeColors: Boolean(rawTheme.customizeColors),
      dark: normalizePaletteGroup(rawTheme.dark, defaults.theme.dark),
      light: normalizePaletteGroup(rawTheme.light, defaults.theme.light)
    },
    typography: {
      mainFont: VALID_FONTS.has(rawTypo.mainFont) ? rawTypo.mainFont : defaults.typography.mainFont,
      headingFont: VALID_FONTS.has(rawTypo.headingFont) ? rawTypo.headingFont : defaults.typography.headingFont,
      bodyFont: VALID_FONTS.has(rawTypo.bodyFont) ? rawTypo.bodyFont : defaults.typography.bodyFont,
      baseFontSize: clampInt(rawTypo.baseFontSize, 14, 19, defaults.typography.baseFontSize),
      headingWeight: [600, 700, 800].includes(Number(rawTypo.headingWeight)) ? Number(rawTypo.headingWeight) : defaults.typography.headingWeight,
      bodyWeight: [400, 500, 600].includes(Number(rawTypo.bodyWeight)) ? Number(rawTypo.bodyWeight) : defaults.typography.bodyWeight
    },
    sections: orderedSections,
    components: {
      borderRadius: clampInt(rawComp.borderRadius, 4, 26, defaults.components.borderRadius),
      cardStyle: VALID_CARD_STYLES.has(rawComp.cardStyle) ? rawComp.cardStyle : defaults.components.cardStyle,
      buttonStyle: VALID_BUTTON_STYLES.has(rawComp.buttonStyle) ? rawComp.buttonStyle : defaults.components.buttonStyle,
      cardShadow: VALID_SHADOW_STYLES.has(rawComp.cardShadow) ? rawComp.cardShadow : defaults.components.cardShadow,
      spacingScale: VALID_SPACING.has(rawComp.spacingScale) ? rawComp.spacingScale : defaults.components.spacingScale,
      headerStyle: VALID_HEADER_STYLES.has(rawComp.headerStyle) ? rawComp.headerStyle : defaults.components.headerStyle,
      navigationStyle: VALID_NAV_STYLES.has(rawComp.navigationStyle) ? rawComp.navigationStyle : defaults.components.navigationStyle,
      imagePresentation: VALID_IMAGE_FIT.has(rawComp.imagePresentation) ? rawComp.imagePresentation : defaults.components.imagePresentation
    }
  };
}

export function resolveEffectiveThemeMode(settings, storedVisitorTheme = null) {
  const normalized = normalizePlatformSettings(settings);
  if (normalized.theme.allowPublicThemeSwitch && (storedVisitorTheme === 'dark' || storedVisitorTheme === 'light')) {
    return storedVisitorTheme;
  }
  const defMode = normalized.theme.defaultTheme;
  if (defMode === 'system') {
    try {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  }
  return defMode === 'light' ? 'light' : 'dark';
}

export function getFontOption(fontKey) {
  return FONT_OPTIONS.find((f) => f.key === fontKey) || FONT_OPTIONS[0];
}

export function ensureFontLoaded(fontKey, targetDoc = typeof document !== 'undefined' ? document : null) {
  if (!targetDoc || !fontKey) return;
  const opt = getFontOption(fontKey);
  if (!opt.googleHref) return;
  const linkId = `nasser-font-${opt.key.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  if (targetDoc.getElementById(linkId)) return;
  const link = targetDoc.createElement('link');
  link.id = linkId;
  link.rel = 'stylesheet';
  link.href = opt.googleHref;
  targetDoc.head?.appendChild(link);
}

const ALL_TOKEN_PROPS = [
  '--color-primary',
  '--color-secondary',
  '--color-accent',
  '--color-background',
  '--color-surface',
  '--color-text',
  '--color-muted',
  '--accent',
  '--accent-hover',
  '--accent-bright',
  '--accent-soft',
  '--accent-border',
  '--accent-glow',
  '--stage-glow',
  '--btn-primary-bg',
  '--btn-primary-text',
  '--gold',
  '--gold-bright',
  '--gold-soft',
  '--gold-border',
  '--bg',
  '--bg-subtle',
  '--surface',
  '--surface-subtle',
  '--surface-hover',
  '--elevated',
  '--text',
  '--text-2',
  '--muted',
  '--border',
  '--border-strong',
  '--header-bg',
  '--bottom-nav-bg',
  '--glass-bg',
  '--success',
  '--success-bg',
  '--success-border',
  '--warning',
  '--warning-bg',
  '--warning-border',
  '--danger',
  '--danger-bg',
  '--danger-border'
];

export function buildCssVarsForSettings(rawSettings, activeTheme = 'dark', { lang = 'ar' } = {}) {
  const settings = normalizePlatformSettings(rawSettings);
  const mode = activeTheme === 'light' ? 'light' : 'dark';
  const palette = settings.theme[mode];
  const comp = settings.components;
  const typo = settings.typography;

  const vars = {};
  if (settings.theme.customizeColors) {
    const isDark = mode === 'dark';
    vars['--color-primary'] = palette.primary;
    vars['--color-secondary'] = palette.secondary;
    vars['--color-accent'] = palette.accent;
    vars['--color-background'] = palette.background;
    vars['--color-surface'] = palette.surface;
    vars['--color-text'] = palette.text;
    vars['--color-muted'] = palette.muted;

    vars['--accent'] = palette.primary;
    vars['--accent-hover'] = palette.secondary;
    vars['--accent-bright'] = adjustHex(palette.primary, isDark ? 24 : 18);
    vars['--accent-soft'] = rgba(palette.primary, isDark ? 0.13 : 0.09);
    vars['--accent-border'] = rgba(palette.primary, isDark ? 0.30 : 0.25);
    vars['--accent-glow'] = `0 1px 2px ${rgba(palette.primary, 0.2)}, 0 8px 24px ${rgba(palette.primary, 0.18)}`;
    vars['--stage-glow'] = `radial-gradient(760px 380px at 50% 0%, ${rgba(palette.primary, isDark ? 0.12 : 0.08)}, transparent 72%)`;

    vars['--btn-primary-bg'] = palette.primary;
    vars['--btn-primary-text'] = getContrastOnHex(palette.primary);

    vars['--gold'] = palette.accent;
    vars['--gold-bright'] = adjustHex(palette.accent, isDark ? 16 : 12);
    vars['--gold-soft'] = rgba(palette.accent, isDark ? 0.13 : 0.09);
    vars['--gold-border'] = rgba(palette.accent, isDark ? 0.32 : 0.26);

    vars['--bg'] = palette.background;
    vars['--bg-subtle'] = adjustHex(palette.background, isDark ? 8 : -7);
    vars['--surface'] = palette.surface;
    vars['--surface-subtle'] = adjustHex(palette.surface, isDark ? 8 : -5);
    vars['--surface-hover'] = adjustHex(palette.surface, isDark ? 16 : -10);
    vars['--elevated'] = adjustHex(palette.surface, isDark ? 10 : 0);

    vars['--text'] = palette.text;
    vars['--text-2'] = rgba(palette.text, isDark ? 0.74 : 0.76);
    vars['--muted'] = palette.muted;
    vars['--border'] = rgba(palette.border, isDark ? 0.72 : 0.85);
    vars['--border-strong'] = palette.border;
    vars['--header-bg'] = rgba(palette.background, isDark ? 0.84 : 0.88);
    vars['--bottom-nav-bg'] = rgba(palette.surface, isDark ? 0.92 : 0.94);
    vars['--glass-bg'] = rgba(palette.surface, isDark ? 0.76 : 0.82);

    vars['--success'] = palette.success;
    vars['--success-bg'] = rgba(palette.success, isDark ? 0.12 : 0.09);
    vars['--success-border'] = rgba(palette.success, 0.28);
    vars['--warning'] = palette.warning;
    vars['--warning-bg'] = rgba(palette.warning, isDark ? 0.12 : 0.09);
    vars['--warning-border'] = rgba(palette.warning, 0.28);
    vars['--danger'] = palette.error;
    vars['--danger-bg'] = rgba(palette.error, isDark ? 0.12 : 0.09);
    vars['--danger-border'] = rgba(palette.error, 0.28);
  }

  // Typography tokens
  const headingOpt = getFontOption(typo.headingFont || typo.mainFont);
  const bodyOpt = getFontOption(typo.bodyFont || typo.mainFont);
  if (lang === 'ar' || typo.headingFont !== 'Tajawal') {
    vars['--font-display'] = headingOpt.cssStack;
  }
  if (lang === 'ar' || typo.bodyFont !== 'Tajawal') {
    vars['--font-body'] = bodyOpt.cssStack;
  }
  vars['--base-font-size'] = `${typo.baseFontSize}px`;
  vars['--heading-weight'] = String(typo.headingWeight);
  vars['--body-weight'] = String(typo.bodyWeight);

  // Component tokens
  const r = comp.borderRadius;
  vars['--radius-xs'] = `${Math.max(4, Math.round(r * 0.45))}px`;
  vars['--radius-sm'] = `${Math.max(6, Math.round(r * 0.72))}px`;
  vars['--radius-md'] = `${r}px`;
  vars['--radius-lg'] = `${Math.min(26, r + 4)}px`;
  vars['--radius-xl'] = `${Math.min(30, r + 8)}px`;

  if (comp.cardShadow === 'none') {
    vars['--card-shadow-token'] = 'none';
    vars['--card-shadow-hover-token'] = 'none';
  } else if (comp.cardShadow === 'medium') {
    vars['--card-shadow-token'] = 'var(--shadow-md)';
    vars['--card-shadow-hover-token'] = 'var(--shadow-lg)';
  } else if (comp.cardShadow === 'strong') {
    vars['--card-shadow-token'] = 'var(--shadow-lg)';
    vars['--card-shadow-hover-token'] = 'var(--shadow-lg)';
  } else {
    vars['--card-shadow-token'] = 'var(--shadow-sm)';
    vars['--card-shadow-hover-token'] = 'var(--shadow-md)';
  }

  if (comp.spacingScale === 'compact') {
    vars['--section-gap-y'] = '30px';
    vars['--card-pad-desktop'] = '14px';
  } else if (comp.spacingScale === 'spacious') {
    vars['--section-gap-y'] = '58px';
    vars['--card-pad-desktop'] = '22px';
  } else {
    vars['--section-gap-y'] = '42px';
    vars['--card-pad-desktop'] = '18px';
  }

  return vars;
}

export function applyPlatformDesignToElement(targetEl, rawSettings, activeTheme = 'dark', { lang = 'ar', doc = typeof document !== 'undefined' ? document : null } = {}) {
  if (!targetEl) return;
  const settings = normalizePlatformSettings(rawSettings);

  if (doc) {
    ensureFontLoaded(settings.typography.mainFont, doc);
    ensureFontLoaded(settings.typography.headingFont, doc);
    ensureFontLoaded(settings.typography.bodyFont, doc);
  }

  // Clear previously customized inline color tokens before reapplying
  if (!settings.theme.customizeColors) {
    ALL_TOKEN_PROPS.forEach((prop) => targetEl.style.removeProperty(prop));
  }

  const vars = buildCssVarsForSettings(settings, activeTheme, { lang });
  Object.entries(vars).forEach(([k, v]) => {
    targetEl.style.setProperty(k, v);
  });

  const comp = settings.components;
  targetEl.setAttribute('data-card-style', comp.cardStyle);
  targetEl.setAttribute('data-btn-style', comp.buttonStyle);
  targetEl.setAttribute('data-shadow-style', comp.cardShadow);
  targetEl.setAttribute('data-spacing', comp.spacingScale);
  targetEl.setAttribute('data-header-style', comp.headerStyle);
  targetEl.setAttribute('data-nav-style', comp.navigationStyle);
  targetEl.setAttribute('data-image-fit', comp.imagePresentation);

  const themeMeta = doc?.querySelector('meta[name="theme-color"]');
  if (themeMeta && targetEl === doc?.documentElement) {
    const mode = activeTheme === 'light' ? 'light' : 'dark';
    const bgHex = settings.theme.customizeColors
      ? settings.theme[mode].background
      : (mode === 'dark' ? '#07090D' : '#F8F9FB');
    themeMeta.setAttribute('content', bgHex);
  }
}

export function applySectionLayoutToDocument(rawSettings, doc = typeof document !== 'undefined' ? document : null) {
  if (!doc) return;
  const settings = normalizePlatformSettings(rawSettings);

  // Sync theme switch visibility
  const allowSwitch = settings.theme.allowPublicThemeSwitch !== false;
  ['themeToggleBtn', 'drawerThemeBtn', 'footerThemeBtn'].forEach((id) => {
    const node = doc.getElementById(id);
    if (node) node.classList.toggle('hidden-by-design', !allowSwitch);
  });

  // Apply section visibility, flex order inside <main>, and custom text overrides
  settings.sections.forEach((sec) => {
    const nodes = doc.querySelectorAll(`[data-design-section="${sec.id}"]`);
    nodes.forEach((node) => {
      node.classList.toggle('section-disabled-by-admin', !sec.enabled);
      if (node.closest('main.main-content')) {
        node.style.order = String(sec.order);
      }

      if (sec.title) {
        const headingEl = node.querySelector('[data-design-title]');
        if (headingEl) {
          if (!headingEl.dataset.defaultText) {
            headingEl.dataset.defaultText = headingEl.textContent || '';
            headingEl.dataset.defaultHtml = headingEl.innerHTML || '';
          }
          headingEl.textContent = sec.title;
        }
      } else {
        const headingEl = node.querySelector('[data-design-title]');
        if (headingEl && (headingEl.dataset.defaultHtml || headingEl.dataset.defaultText)) {
          if (headingEl.dataset.defaultHtml) {
            headingEl.innerHTML = headingEl.dataset.defaultHtml;
          } else {
            headingEl.textContent = headingEl.dataset.defaultText;
          }
          delete headingEl.dataset.defaultHtml;
          delete headingEl.dataset.defaultText;
        }
      }

      if (sec.description) {
        const descEl = node.querySelector('[data-design-description]');
        if (descEl) {
          if (!descEl.dataset.defaultText) {
            descEl.dataset.defaultText = descEl.textContent || '';
          }
          descEl.textContent = sec.description;
        }
      } else {
        const descEl = node.querySelector('[data-design-description]');
        if (descEl && descEl.dataset.defaultText) {
          descEl.textContent = descEl.dataset.defaultText;
          delete descEl.dataset.defaultText;
        }
      }
    });
  });
}

export function readCachedPlatformSettings() {
  try {
    const raw = localStorage.getItem(PLATFORM_SETTINGS_STORAGE_KEY);
    if (!raw) return null;
    return normalizePlatformSettings(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeCachedPlatformSettings(settings) {
  try {
    const normalized = normalizePlatformSettings(settings);
    localStorage.setItem(PLATFORM_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // ignore storage quota errors
  }
}
