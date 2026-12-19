import { fetchPublicRest, createNetworkError } from './supabase-public.js?v=20261218-2';
import { lucideIcon, hydrateLucideIcons } from './icons.js?v=20261218-3';
import {
  normalizeSocialLinksData,
  getSocialDisplayLabel,
  renderSocialBrandIcon
} from './social-icons.js?v=20261218-2';
import {
  DEFAULT_PLATFORM_SETTINGS,
  normalizePlatformSettings,
  resolveEffectiveThemeMode,
  applyPlatformDesignToElement,
  applySectionLayoutToDocument,
  readCachedPlatformSettings,
  writeCachedPlatformSettings
} from './platform-theme.js?v=20261218-2';

/* ==========================================================================
   CONSTANTS & STORAGE KEYS
   ========================================================================== */
const PAGE_SIZE = 15;
const PUBLIC_CACHE_KEY = 'nasser_apps_public_cache_v4';
const VIEW_MODE_STORAGE_KEY = 'nasser_apps_view_mode_v1';
const THEME_STORAGE_KEY = 'nasser_apps_theme_v1';
const LANG_STORAGE_KEY = 'nasser_apps_lang_v1';
const CACHE_FRESH_MS = 3 * 60 * 1000;
const CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

const ANALYTICS_VISITOR_STORAGE_KEY = 'nasser_apps_visitor_id';
const hasAnalyticsConsent = () => window.NasserConsent?.allowsAnalytics?.() === true;
const ANALYTICS_SESSION_STORAGE_KEY = 'nasser_apps_session_id';
const UUID_V4_CHECK = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/* ==========================================================================
   I18N DICTIONARY (Arabic RTL / English LTR)
   ========================================================================== */
const TRANSLATIONS = {
  ar: {
    pageTitle: 'Nasser Apps | متجر تطبيقات ناصر',
    pageDesc: 'Nasser Apps - متجر التطبيقات والمشاريع البرمجية للمطور Nasser Mokhter. اكتشف أحدث التطبيقات والإصدارات الرسمية المباشرة.',
    navHome: 'الرئيسية',
    navFeatured: 'المميزة',
    navApps: 'التطبيقات',
    navUpdates: 'التحديثات',
    navDeveloper: 'عن المطور',
    navCategories: 'التصنيفات',
    navAbout: 'معلومات المنصة',
    navExploreCta: 'استكشف التطبيقات',
    heroBadge: 'المتجر الرسمي للمطور',
    heroHeadlinePrefix: 'اكتشف أفضل',
    heroHeadlineAccent: 'التطبيقات',
    heroHeadlineSuffix: 'لجهازك الأندرويد',
    heroHeadline: 'اكتشف أفضل التطبيقات لجهازك الأندرويد',
    heroDesc: 'منصة Nasser Apps الرسمية لاستعراض وتنزيل تطبيقات ومشاريع ناصر البرمجية بحزم موثقة، مواصفات واضحة، وسجل تحديثات مستمر.',
    heroPhoneBadge: 'رسمي',
    heroPhoneDefaultTagline: 'تطبيقات أندرويد آمنة ومحدثة',
    heroPhoneVerifiedPill: 'إصدارات رسمية مباشرة',
    heroAllCategories: 'كل التصنيفات',
    heroSearchPlaceholder: 'ابحث عن تطبيق، تصنيف، أو منصة...',
    searchPlaceholder: 'ابحث باسم التطبيق، التصنيف، أو المنصة...',
    searchBtn: 'بحث',
    heroPanelTitle: 'المتجر الرسمي للمطور',
    heroPanelTag: 'حزم رسمية مباشرة',
    heroLatestPulseLabel: 'آخر تحديث موثق',
    heroLatestPulseDefault: 'مزامنة مباشرة مع الكتالوج',
    metricApps: 'تطبيقاً منشوراً',
    metricCategories: 'تصنيفاً',
    metricFeatured: 'أعمال مميزة',
    featuredKicker: 'اختيارات المنصة',
    featuredTitle: 'التطبيقات المميزة',
    featuredSubtitle: 'أبرز التطبيقات والمشاريع المختارة من تطوير ناصر بإصداراتها المعتمدة.',
    popularTitle: 'الأبرز والأكثر طلباً',
    latestTitle: 'أحدث الإصدارات المنشورة',
    seeAll: 'عرض الكل',
    catalogKicker: 'الدليل الكامل',
    catalogTitle: 'مكتبة التطبيقات والمشاريع',
    catalogSubtitle: 'ابحث بالاسم أو التصنيف أو المنصة، واستعرض التفاصيل الكاملة وسجل الإصدارات.',
    refreshBtn: 'تحديث',
    refreshingBtn: 'جاري التحديث...',
    clearFilters: 'مسح الفلاتر',
    filtersBtn: 'التصنيفات والفلتر',
    sortLabel: 'ترتيب:',
    sortFeatured: 'الأبرز والمميزة',
    sortUpdated: 'المحدثة مؤخراً',
    sortNewest: 'الأحدث نشراً',
    sortName: 'حسب الاسم',
    viewGrid: 'شبكي',
    viewList: 'قائمة',
    viewCards: 'بطاقات',
    platformAll: 'كل المنصات',
    retryBtn: 'إعادة المحاولة',
    loadMore: 'عرض المزيد',
    whatsNewKicker: 'سجل الإصدارات المباشر',
    whatsNewTitle: 'التحديثات الأخيرة وما الجديد',
    whatsNewSubtitle: 'متابعة زمنية لأحدث التحديثات المنشورة عبر تطبيقات المنصة.',
    devKicker: 'ملف المطور',
    devSectionTitle: 'عن المطور',
    devSectionSubtitle: 'الملف الشخصي والخبرات البرمجية وقنوات التواصل المباشر مع مؤسس Nasser Apps.',
    devRole: 'مؤسس ومطور المنصة',
    devOwnership: 'جميع التطبيقات والمشاريع المعروضة في Nasser Apps هي من تصميم وتطوير ناصر، والمنصة مخصصة لعرض أعماله وإصداراتها الرسمية.',
    devContactEmpty: 'تُعرض قنوات التواصل وروابط المطور هنا فور إضافتها من لوحة الإدارة.',
    devBioHeading: 'نبذة تعريفية',
    devSkillsHeading: 'المهارات والتقنيات',
    devPortfolioHeading: 'معرض التطبيقات والمشاريع',
    loadingApps: 'جاري تحميل المشاريع...',
    aboutTitle: 'معلومات المنصة',
    aboutBody: 'Nasser Apps منصة شخصية تمثل مكتبتي الرقمية لعرض التطبيقات والمشاريع البرمجية التي أصممها وأطورها بنفسي. جميع التطبيقات والمشاريع المعروضة هي من تصميم وتطوير ناصر بإصداراتها الرسمية المباشرة.',
    pillar1Title: 'منصة شخصية مستقلة',
    pillar1Body: 'مساحة مخصصة لعرض مشاريعي وتطبيقاتي الخاصة بإدارة ومراقبة مباشرة.',
    pillar2Title: 'تطوير Nasser Mokhter',
    pillar2Body: 'جميع التطبيقات المعروضة من تصميم وتطوير صاحب المنصة دون وسطاء.',
    pillar3Title: 'روابط تنزيل رسمية',
    pillar3Body: 'تصدر روابط التنزيل الرسمية مباشرة من المنصة لضمان موثوقية الحزم.',
    pillar4Title: 'مراجعة واعتماد التحديثات',
    pillar4Body: 'يتم نشر التحديثات بعد مراجعتها واعتمادها مع توثيق سجل الإصدارات.',
    footerTagline: 'منصة شخصية لتطوير التطبيقات والبرمجيات — أفكار تتحول إلى تطبيقات وتجارب رقمية.',
    footerRightNote: 'جميع التطبيقات بإصداراتها الرسمية المباشرة',
    sheetTitle: 'التصنيفات وتصفية المنصة',
    sheetCategoryTitle: 'تصفية حسب التصنيف',
    sheetPlatformTitle: 'تصفية حسب المنصة',
    allLabel: 'الكل',
    closeBtn: 'إغلاق',
    backBtn: 'رجوع',
    shareBtn: 'مشاركة',
    appDetailsTitle: 'تفاصيل التطبيق',
    themeDark: 'الوضع الداكن',
    themeLight: 'الوضع الفاتح',
    featuredBadge: 'مميز',
    detailsBtn: 'التفاصيل',
    downloadBtn: 'تنزيل',
    downloadOfficialBtn: 'تنزيل الإصدار الرسمي',
    playProtectTitle: 'مرحباً بك في Nasser Apps',
    playProtectGreeting: 'عزيزي المستخدم، لا تقلق ❤️',
    playProtectBody1: 'نحن في بداية رحلتنا، ونعمل على توفير تطبيقاتنا للمستخدمين عبر منصتنا مباشرة، دون الحاجة إلى نشرها حالياً على متجر Google Play.',
    playProtectBody2: 'لذلك، قد يظهر لك فحص أمني من Google Play Protect عند تثبيت التطبيق، وهذا إجراء معتاد عند تثبيت التطبيقات من خارج المتجر.',
    playProtectBody3: 'اترك الفحص يكتمل واطّلع على نتيجته قبل التثبيت. ظهور الفحص وحده لا يعني أن التطبيق ضار.',
    playProtectThanks: 'شكراً لثقتك ودعمك لنا، وجودك معنا يساعدنا على التطور والاستمرار. ❤️',
    playProtectTagline: 'تطبيقاتك المفضلة، أقرب إليك.',
    playProtectAccept: 'موافق، متابعة التنزيل',
    playProtectCancel: 'إلغاء التنزيل',
    noReleaseYet: 'لا يوجد إصدار بعد',
    noPublishYet: 'قريباً',
    unreleasedApp: 'لم يُنشر إصدار للتنزيل بعد',
    generalCategory: 'تطبيقات',
    otherPlatform: 'أخرى',
    showingPrefix: 'عرض',
    ofWord: 'من',
    appsUnit: 'تطبيق',
    remainingSuffix: 'متبقٍ',
    noMatchingTitle: 'لا توجد تطبيقات مطابقة',
    noMatchingDesc: 'جرّب تغيير كلمة البحث أو إعادة ضبط التصنيف والمنصة لعرض كافة المشاريع.',
    emptyStoreTitle: 'المتجر جاهز لإضافة التطبيقات',
    emptyStoreDesc: 'لم تُنشر تطبيقات بعد. ستظهر الأعمال والإصدارات هنا فور نشرها من لوحة الإدارة.',
    offlineNotice: 'أنت غير متصل بالإنترنت — يتم عرض النسخة المحفوظة محلياً.',
    cachedFallbackNotice: 'تعذر تحديث البيانات من الخادم حالياً؛ يتم عرض النسخة المحفوظة.',
    networkErrorTitle: 'تعذر تحميل بيانات المتجر',
    loadingText: 'جاري التحميل...',
    updatedText: 'تم تحديث قائمة التطبيقات بنجاح.',
    updateFailText: 'تعذر تحديث البيانات حالياً. تحقق من الاتصال.',
    shareCopiedToast: 'تم نسخ رابط التطبيق إلى الحافظة.',
    shareCopyManual: 'انسخ رابط التطبيق:',
    specPlatform: 'المنصة',
    specCategory: 'التصنيف',
    specVersion: 'رقم الإصدار',
    specBuild: 'رقم البناء',
    specSize: 'حجم الملف',
    specMinOs: 'متطلبات النظام',
    specDate: 'تاريخ النشر',
    specSource: 'المصدر',
    specSourceOfficial: 'إصدار رسمي مباشر',
    highlightsTitle: 'أبرز المزايا',
    overviewTitle: 'نظرة عامة عن التطبيق',
    screenshotsTitle: 'لقطات الشاشة',
    releaseNotesTitle: 'ملاحظات آخر إصدار',
    versionHistoryTitle: 'سجل الإصدارات المنشورة',
    loadingHistory: 'جاري تحميل سجل الإصدارات...',
    noHistory: 'لا توجد إصدارات منشورة مسجلة بعد.',
    historyFail: 'تعذر جلب سجل الإصدارات الكامل الآن.',
    relatedAppsTitle: 'تطبيقات ذات صلة',
    latestTag: 'الأحدث',
    versionReleaseNotesLabel: 'ملاحظات الإصدار',
    emailLabel: 'البريد الإلكتروني',
    phoneLabel: 'اتصال مباشر',
    whatsappLabel: 'تواصل عبر WhatsApp',
    noDescFallback: 'تطبيق رقمي من تطوير ناصر مختار ضمن منصة Nasser Apps الرسمية.',
    noReleaseNotesFallback: 'إصدار رسمي مستقر متاح للتنزيل المباشر عبر Nasser Apps.',
    spotlightOpen: 'عرض التفاصيل',
    spotlightDefaultTitle: 'تطبيقات وأدوات برمجية موثوقة',
    spotlightDefaultSub: 'جاهز للاستكشاف والتنزيل المباشر',
    categoriesKicker: 'تصفح الأقسام',
    categoriesShowcaseTitle: 'استكشف حسب التصنيف',
    tabOverview: 'نظرة عامة',
    tabSpecs: 'المواصفات والتحديث',
    tabVersions: 'التحميل والإصدارات',
    downloadPreparingToast: 'جاري فتح رابط التنزيل الرسمي...',
    popularDownloadsLabel: 'تنزيل',
    popularViewsLabel: 'معاينة',
    breadcrumbsHome: 'الرئيسية',
    specsInfoTitle: 'المواصفات والتفاصيل الفنية',
    quickSearchHint: 'ابحث باسم التطبيق أو التصنيف',
    quickSearchEmptyTitle: 'لا توجد نتائج مطابقة',
    quickSearchEmptyDesc: 'جرّب كتابة كلمة أخرى أو اختر أحد التصنيفات السريعة.',
    quickSearchShowAll: 'عرض كل النتائج في المتجر',
    quickSearchMatchCount: 'نتائج مطابقة',
    aboutKicker: 'بنية التوزيع والاعتماد',
    toggleThemeAria: 'تبديل المظهر',
    factCategory: 'التصنيف',
    factPlatform: 'المنصة',
    factCurrentVersion: 'الإصدار الحالي',
    factSize: 'الحجم',
    shareOverviewNote: 'رابط مشاركة مباشر يعرض نظرة عامة تلقائياً عند الإرسال.',
    shareOverviewBtn: 'مشاركة نظرة عامة عن التطبيق',
    shareOverviewCopiedToast: 'تم نسخ رابط التطبيق مع نظرة عامة مختصرة إلى الحافظة.',
    lastUpdatedPrefix: 'آخر تحديث',
    zeroAppsLabel: '0 تطبيق',
    viewToggleAria: 'طريقة عرض التطبيقات',
    statusAvailable: 'متاح للتنزيل',
    statusPending: 'قيد التحضير',
    previewTag: 'معاينة التطبيق',
    officialReleaseTag: 'إصدار رسمي موثق',
    inPrepTag: 'قريباً في المتجر',
    specBuildShort: 'بناء',
    compatibilityLabel: 'التوافق',
    devCardContactBtn: 'تواصل معي',
    devMailAria: 'التواصل مع المطور عبر البريد'
  },
  en: {
    pageTitle: 'Nasser Apps | Official App Marketplace',
    pageDesc: 'Nasser Apps - Official app store & software showcase by Nasser Mokhter. Discover verified apps, direct official builds, and live release changelogs.',
    navHome: 'Home',
    navFeatured: 'Featured',
    navApps: 'Apps',
    navUpdates: 'Updates',
    navDeveloper: 'Developer',
    navCategories: 'Categories',
    navAbout: 'About',
    navExploreCta: 'Explore Apps',
    heroBadge: 'Official Developer Storefront',
    heroHeadlinePrefix: 'Discover Top',
    heroHeadlineAccent: 'Applications',
    heroHeadlineSuffix: 'for Your Android Device',
    heroHeadline: 'Discover Top Applications for Your Android Device',
    heroDesc: 'The official Nasser Apps marketplace to discover, inspect, and download verified software crafted by Nasser Mokhter.',
    heroPhoneBadge: 'Official',
    heroPhoneDefaultTagline: 'Safe & Updated Android Apps',
    heroPhoneVerifiedPill: 'Direct Official Builds',
    heroAllCategories: 'All Categories',
    heroSearchPlaceholder: 'Search apps, categories, or platforms...',
    searchPlaceholder: 'Search by app name, category, or platform...',
    searchBtn: 'Search',
    heroPanelTitle: 'Official Developer Hub',
    heroPanelTag: 'Direct Official Builds',
    heroLatestPulseLabel: 'Latest Verified Build',
    heroLatestPulseDefault: 'Live catalog sync',
    metricApps: 'Published Apps',
    metricCategories: 'Categories',
    metricFeatured: 'Featured Picks',
    featuredKicker: 'Platform Picks',
    featuredTitle: 'Featured Applications',
    featuredSubtitle: 'Curated flagship apps and software projects crafted and verified by Nasser Mokhter.',
    popularTitle: 'Popular & Highlighted',
    latestTitle: 'Latest Releases',
    seeAll: 'See all',
    catalogKicker: 'Full Catalog',
    catalogTitle: 'Apps & Software Directory',
    catalogSubtitle: 'Filter by category, platform, or keyword to inspect full details and official release builds.',
    refreshBtn: 'Refresh',
    refreshingBtn: 'Refreshing...',
    clearFilters: 'Clear filters',
    filtersBtn: 'Categories & Filters',
    sortLabel: 'Sort:',
    sortFeatured: 'Featured first',
    sortUpdated: 'Recently updated',
    sortNewest: 'Newest release',
    sortName: 'Alphabetical',
    viewGrid: 'Grid',
    viewList: 'List',
    viewCards: 'Cards',
    platformAll: 'All Platforms',
    retryBtn: 'Try Again',
    loadMore: 'Show More',
    whatsNewKicker: 'Live Release Feed',
    whatsNewTitle: "What's New & Recent Updates",
    whatsNewSubtitle: 'Chronological changelog of the latest verified builds shipped across Nasser Apps.',
    devKicker: 'Developer Spotlight',
    devSectionTitle: 'About the Developer',
    devSectionSubtitle: 'Engineering profile, core technical stack, and direct contact channels for Nasser Mokhter.',
    devRole: 'Founder & Lead Developer',
    devOwnership: 'Every application and software release on Nasser Apps is designed, engineered, and directly published by Nasser Mokhter.',
    devContactEmpty: 'Contact methods and developer links appear here once configured in the Admin Console.',
    devBioHeading: 'Biography',
    devSkillsHeading: 'Technical Stack & Skills',
    devPortfolioHeading: 'Featured Portfolio',
    loadingApps: 'Loading projects...',
    aboutTitle: 'Platform Trust & Verification',
    aboutBody: 'Nasser Apps is an independent developer-owned marketplace showcasing verified software products and direct official packages built by Nasser Mokhter.',
    pillar1Title: 'Independent Storefront',
    pillar1Body: 'Dedicated developer-owned catalog managed and monitored directly without third-party clutter.',
    pillar2Title: 'Engineered by Nasser Mokhter',
    pillar2Body: 'Every listed project is crafted and maintained directly by the platform creator.',
    pillar3Title: 'Official Direct Packages',
    pillar3Body: 'Release downloads link straight to verified builds hosted on the official platform storage.',
    pillar4Title: 'Audited Release History',
    pillar4Body: 'Every release is reviewed, versioned, and documented with clear changelogs.',
    footerTagline: 'Independent software engineering storefront — turning practical ideas into polished apps.',
    footerRightNote: 'All applications delivered with direct official builds',
    sheetTitle: 'Categories & Platform Filters',
    sheetCategoryTitle: 'Filter by Category',
    sheetPlatformTitle: 'Filter by Platform',
    allLabel: 'All',
    closeBtn: 'Close',
    backBtn: 'Back',
    shareBtn: 'Share',
    appDetailsTitle: 'Application Details',
    themeDark: 'Dark Mode',
    themeLight: 'Light Mode',
    featuredBadge: 'Featured',
    detailsBtn: 'Details',
    downloadBtn: 'Get',
    downloadOfficialBtn: 'Download Official Build',
    playProtectTitle: 'Welcome to Nasser Apps',
    playProtectGreeting: 'Dear user, no worries ❤️',
    playProtectBody1: 'We are at the beginning of our journey and are making our apps available directly through our platform, without publishing them on Google Play at this time.',
    playProtectBody2: 'You may therefore see a Google Play Protect security check when installing an app. This is a common step for apps installed from outside the store.',
    playProtectBody3: 'Let the scan finish and review its result before installing. Seeing the scan alone does not mean the app is harmful.',
    playProtectThanks: 'Thank you for your trust and support. Having you with us helps us grow and keep improving. ❤️',
    playProtectTagline: 'Your favorite apps, closer to you.',
    playProtectAccept: 'Continue to download',
    playProtectCancel: 'Cancel download',
    noReleaseYet: 'No release yet',
    noPublishYet: 'Soon',
    unreleasedApp: 'No downloadable build published yet',
    generalCategory: 'Apps',
    otherPlatform: 'Other',
    showingPrefix: 'Showing',
    ofWord: 'of',
    appsUnit: 'apps',
    remainingSuffix: 'remaining',
    noMatchingTitle: 'No matching applications found',
    noMatchingDesc: 'Try adjusting your search query or resetting category and platform filters.',
    emptyStoreTitle: 'Storefront Ready for Releases',
    emptyStoreDesc: 'No applications are published yet. New releases published from the Admin Console appear here immediately.',
    offlineNotice: 'You are currently offline — displaying locally cached catalog.',
    cachedFallbackNotice: 'Could not refresh from server; showing locally cached catalog.',
    networkErrorTitle: 'Unable to load store catalog',
    loadingText: 'Loading...',
    updatedText: 'Store catalog refreshed successfully.',
    updateFailText: 'Unable to refresh catalog right now. Please check your connection.',
    shareCopiedToast: 'Application link copied to clipboard.',
    shareCopyManual: 'Copy application link:',
    specPlatform: 'Platform',
    specCategory: 'Category',
    specVersion: 'Version',
    specBuild: 'Build',
    specSize: 'Package Size',
    specMinOs: 'Min System',
    specDate: 'Released',
    specSource: 'Distribution',
    specSourceOfficial: 'Official Direct Release',
    highlightsTitle: 'Key Highlights',
    overviewTitle: 'Overview',
    screenshotsTitle: 'Screenshots',
    releaseNotesTitle: "What's New in This Version",
    versionHistoryTitle: 'Release History',
    loadingHistory: 'Loading release history...',
    noHistory: 'No published releases recorded yet.',
    historyFail: 'Unable to load full release history right now.',
    relatedAppsTitle: 'Related Applications',
    latestTag: 'Latest',
    versionReleaseNotesLabel: 'Release notes',
    emailLabel: 'Email Developer',
    phoneLabel: 'Direct Call',
    whatsappLabel: 'WhatsApp Chat',
    noDescFallback: 'Official software project engineered by Nasser Mokhter on Nasser Apps.',
    noReleaseNotesFallback: 'Verified stable release available for direct download via Nasser Apps.',
    spotlightOpen: 'View App',
    spotlightDefaultTitle: 'Verified Software & Mobile Tools',
    spotlightDefaultSub: 'Ready to explore and download',
    categoriesKicker: 'Browse Categories',
    categoriesShowcaseTitle: 'Explore by Category',
    tabOverview: 'Overview',
    tabSpecs: 'Specs & Updates',
    tabVersions: 'Download & Releases',
    downloadPreparingToast: 'Opening official download...',
    popularDownloadsLabel: 'downloads',
    popularViewsLabel: 'views',
    breadcrumbsHome: 'Home',
    specsInfoTitle: 'Platform & Technical Specs',
    quickSearchHint: 'Search by app name or category',
    quickSearchEmptyTitle: 'No matching results',
    quickSearchEmptyDesc: 'Try another keyword or choose one of the quick categories.',
    quickSearchShowAll: 'View all matches in store',
    quickSearchMatchCount: 'matching apps',
    aboutKicker: 'Platform Architecture',
    toggleThemeAria: 'Toggle theme',
    factCategory: 'Category',
    factPlatform: 'Platform',
    factCurrentVersion: 'Current Version',
    factSize: 'Size',
    shareOverviewNote: 'Direct share link featuring an automatic app overview preview.',
    shareOverviewBtn: 'Share App Overview',
    shareOverviewCopiedToast: 'App link and summary copied to clipboard.',
    lastUpdatedPrefix: 'Updated',
    zeroAppsLabel: '0 apps',
    viewToggleAria: 'Application display mode',
    statusAvailable: 'Available',
    statusPending: 'Coming soon',
    previewTag: 'App Preview',
    officialReleaseTag: 'Verified Official Release',
    inPrepTag: 'In Preparation',
    specBuildShort: 'Build',
    compatibilityLabel: 'Compatibility',
    devCardContactBtn: 'Contact Me',
    devMailAria: 'Email developer'
  }
};

/* ==========================================================================
   STATE
   ========================================================================== */
const DEFAULT_DEV_PROFILE = {
  display_name: 'Nasser Mokhter',
  headline: 'مطور تطبيقات وأنظمة برمجية',
  headline_en: 'Software & Mobile App Developer',
  bio: 'منصتي الشخصية لتطوير التطبيقات والبرمجيات، حيث أجمع مشاريعي الرقمية وتطبيقاتي في مكان واحد. أركّز على بناء تطبيقات عملية سريعة الاستجابة بتجربة مستخدم واضحة وإصدارات موثوقة.',
  bio_en: 'My independent software storefront uniting mobile applications, developer tools, and web platforms focused on clean UX, reliability, and transparent releases.',
  avatar_url: '',
  skills: ['Android', 'Flutter', 'JavaScript', 'Supabase', 'REST APIs', 'UI/UX'],
  email: '',
  phone: '',
  whatsapp: '',
  social_links: {},
  default_view_mode: 'grid'
};

let allCategories = [];
let allApps = [];
let allRecentVersions = [];
let popularAnalyticsItems = [];
let developerSettings = { ...DEFAULT_DEV_PROFILE };
let platformDesignSettings = readCachedPlatformSettings() || normalizePlatformSettings(DEFAULT_PLATFORM_SETTINGS);

let currentLang = 'ar';
let currentTheme = 'dark';
let currentCategory = 'all';
let currentPlatform = 'all';
let currentSort = 'featured';
let currentViewMode = 'grid';
let searchTerm = '';
let visibleLimit = PAGE_SIZE;

let isFetchingCatalog = false;
let activeLoadController = null;
let loadSeq = 0;
let heroSpotlightIndex = 0;
let currentModalAppId = null;
let currentDetailTab = 'overview';
let lightboxShots = [];
let lightboxIndex = 0;
let lightboxTitle = '';

const versionsCache = new Map();

/* ==========================================================================
   DOM ELEMENTS
   ========================================================================== */
const el = {
  heroOwnerName: document.getElementById('heroOwnerName'),
  heroCategoryFilters: document.getElementById('heroCategoryFilters'),
  heroFloatingApps: document.getElementById('heroFloatingApps'),
  heroPhoneScreenViewport: document.getElementById('heroPhoneScreenViewport'),
  heroSpotlightMount: document.getElementById('heroSpotlightMount'),
  appCount: document.getElementById('appCount'),
  categoryCount: document.getElementById('categoryCount'),
  featuredCount: document.getElementById('featuredCount'),
  featuredSection: document.getElementById('featuredSection'),
  featuredGrid: document.getElementById('featuredGrid'),
  discoveryShelves: document.getElementById('discoveryShelves'),
  popularShelfCard: document.getElementById('popularShelfCard'),
  popularShelfList: document.getElementById('popularShelfList'),
  latestShelfCard: document.getElementById('latestShelfCard'),
  latestShelfList: document.getElementById('latestShelfList'),
  categoryShowcaseSection: document.getElementById('categoryShowcaseSection'),
  categoryShowcaseGrid: document.getElementById('categoryShowcaseGrid'),
  whatsNew: document.getElementById('whatsNew'),
  whatsNewTimeline: document.getElementById('whatsNewTimeline'),
  categories: document.getElementById('categories'),
  appGrid: document.getElementById('appGrid'),
  catalogPagination: document.getElementById('catalogPagination'),
  loadMoreAppsBtn: document.getElementById('loadMoreAppsBtn'),
  catalogNotice: document.getElementById('catalogNotice'),
  catalogNoticeText: document.getElementById('catalogNoticeText'),
  cacheStatusNote: document.getElementById('cacheStatusNote'),
  refreshCatalogBtn: document.getElementById('refreshCatalogBtn'),
  refreshCatalogLabel: document.getElementById('refreshCatalogLabel'),
  heroQuickSearchForm: document.getElementById('heroQuickSearchForm'),
  heroQuickSearchInput: document.getElementById('heroQuickSearchInput'),
  search: document.getElementById('search'),
  headerSearch: document.getElementById('headerSearch'),
  headerSearchBtn: document.getElementById('headerSearchBtn'),
  quickSearchDialog: document.getElementById('quickSearchDialog'),
  quickSearchCloseBtn: document.getElementById('quickSearchCloseBtn'),
  quickDialogSearchForm: document.getElementById('quickDialogSearchForm'),
  quickDialogSearchInput: document.getElementById('quickDialogSearchInput'),
  quickDialogClearBtn: document.getElementById('quickDialogClearBtn'),
  quickSearchScroll: document.getElementById('quickSearchScroll'),
  quickDialogResults: document.getElementById('quickDialogResults'),
  quickDialogDiscovery: document.getElementById('quickDialogDiscovery'),
  quickDialogCategories: document.getElementById('quickDialogCategories'),
  heroSearchForm: document.getElementById('heroSearchForm'),
  sortSelect: document.getElementById('sortSelect'),
  viewModeToggle: document.getElementById('viewModeToggle'),
  platformQuickBar: document.getElementById('platformQuickBar'),
  resultCount: document.getElementById('resultCount'),
  clearFiltersBtn: document.getElementById('clearFiltersBtn'),
  categoriesSheetTrigger: document.getElementById('categoriesSheetTrigger'),
  categoriesTriggerLabel: document.getElementById('categoriesTriggerLabel'),
  categoriesSheet: document.getElementById('categoriesSheet'),
  categoriesSheetCloseBtn: document.getElementById('categoriesSheetCloseBtn'),
  categoriesSheetList: document.getElementById('categoriesSheetList'),
  platformFilterList: document.getElementById('platformFilterList'),
  mobileMenuToggle: document.getElementById('mobileMenuToggle'),
  mobileNavBackdrop: document.getElementById('mobileNavBackdrop'),
  mobileNavDrawer: document.getElementById('mobileNavDrawer'),
  mobileNavCloseBtn: document.getElementById('mobileNavCloseBtn'),
  mobileBottomNav: document.getElementById('mobileBottomNav'),
  bottomNavCategoriesBtn: document.getElementById('bottomNavCategoriesBtn'),
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  themeToggleIcon: document.getElementById('themeToggleIcon'),
  langToggleBtn: document.getElementById('langToggleBtn'),
  langToggleText: document.getElementById('langToggleText'),
  drawerLangBtn: document.getElementById('drawerLangBtn'),
  drawerLangLabel: document.getElementById('drawerLangLabel'),
  drawerThemeBtn: document.getElementById('drawerThemeBtn'),
  drawerThemeIcon: document.getElementById('drawerThemeIcon'),
  drawerThemeLabel: document.getElementById('drawerThemeLabel'),
  footerThemeBtn: document.getElementById('footerThemeBtn'),
  footerThemeIcon: document.getElementById('footerThemeIcon'),
  footerThemeLabel: document.getElementById('footerThemeLabel'),
  heroLatestReleaseNote: document.getElementById('heroLatestReleaseNote'),
  toastContainer: document.getElementById('toastContainer'),
  details: document.getElementById('details'),
  modalCloseBtn: document.getElementById('modalCloseBtn'),
  modalTopbarTitle: document.getElementById('modalTopbarTitle'),
  modalShareBtn: document.getElementById('modalShareBtn'),
  modalContent: document.getElementById('modalContent'),
  modalBottomBar: document.getElementById('modalBottomBar'),
  lightboxDialog: document.getElementById('lightboxDialog'),
  lightboxCaption: document.getElementById('lightboxCaption'),
  lightboxPrevBtn: document.getElementById('lightboxPrevBtn'),
  lightboxNextBtn: document.getElementById('lightboxNextBtn'),
  lightboxCloseBtn: document.getElementById('lightboxCloseBtn'),
  lightboxImage: document.getElementById('lightboxImage'),
  devProfileCard: document.getElementById('devProfileCard'),
  devProfileMailBtn: document.getElementById('devProfileMailBtn'),
  devProfileAvatar: document.getElementById('devProfileAvatar'),
  devProfileAvatarImg: document.getElementById('devProfileAvatarImg'),
  devProfileAvatarSvg: document.getElementById('devProfileAvatarSvg'),
  devProfileName: document.getElementById('devProfileName'),
  devProfileHeadline: document.getElementById('devProfileHeadline'),
  devProfileBio: document.getElementById('devProfileBio'),
  devProfileSkills: document.getElementById('devProfileSkills'),
  devProfileProjects: document.getElementById('devProfileProjects'),
  devCardSocials: document.getElementById('devCardSocials'),
  devCardContactBtn: document.getElementById('devCardContactBtn'),
  devContactButtons: document.getElementById('devContactButtons'),
  devSocialLinks: document.getElementById('devSocialLinks'),
  devContactEmptyNote: document.getElementById('devContactEmptyNote'),
  year: document.getElementById('year'),
  storeSchemaJsonLd: document.getElementById('storeSchemaJsonLd')
};

/* ==========================================================================
   INITIALIZATION HELPERS (I18N, THEME, UTILS)
   ========================================================================== */
function t(key) {
  return (TRANSLATIONS[currentLang] && TRANSLATIONS[currentLang][key]) || TRANSLATIONS.ar[key] || key;
}

function formatAppsCountLabel(count) {
  const n = Number(count) || 0;
  if (currentLang === 'en') {
    return `${n} ${n === 1 ? 'app' : 'apps'}`;
  }
  if (n === 0) return '0 تطبيق';
  if (n === 1) return 'تطبيق واحد';
  if (n === 2) return 'تطبيقان';
  if (n >= 3 && n <= 10) return `${n} تطبيقات`;
  return `${n} تطبيق`;
}

function localizedName(item) {
  if (!item) return '';
  if (currentLang === 'en' && item.name_en && String(item.name_en).trim()) {
    return String(item.name_en).trim();
  }
  return String(item.name || item.name_en || '').trim();
}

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
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

function sanitizeImageURL(value) {
  const clean = safeURL(value);
  if (!clean) return '';
  if (/\.(apk|exe|zip|rar)(\?|$)/i.test(clean)) return '';
  return clean;
}

function formatFileSize(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return currentLang === 'en' ? 'Direct size' : 'حجم مباشر';
  if (n < 1024) return `${n} B`;
  const kb = n / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

function formatDate(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(currentLang === 'en' ? 'en-US' : 'ar-EG-u-nu-latn', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function normalizePlatform(value) {
  const raw = String(value || 'android').trim().toLowerCase();
  if (['android', 'web', 'ios', 'windows', 'other'].includes(raw)) return raw;
  return 'other';
}

function platformLabel(platform) {
  const map = {
    android: 'Android',
    web: 'Web',
    ios: 'iOS',
    windows: 'Windows',
    other: t('otherPlatform')
  };
  return map[normalizePlatform(platform)] || t('otherPlatform');
}

function normalizeViewMode(value) {
  const raw = String(value || '').trim().toLowerCase();
  return ['grid', 'list', 'cards'].includes(raw) ? raw : 'grid';
}

function getPreferredViewMode(serverDefault = 'grid') {
  try {
    const saved = localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    if (saved && ['grid', 'list', 'cards'].includes(saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return normalizeViewMode(serverDefault);
}

function setPreferredViewMode(mode, persistUserChoice = false) {
  const normalized = normalizeViewMode(mode);
  currentViewMode = normalized;
  if (persistUserChoice) {
    try {
      localStorage.setItem(VIEW_MODE_STORAGE_KEY, normalized);
    } catch {
      // ignore storage errors
    }
  }
  if (el.appGrid) {
    el.appGrid.classList.remove('is-list-view', 'is-cards-view');
    if (normalized === 'list') el.appGrid.classList.add('is-list-view');
    if (normalized === 'cards') el.appGrid.classList.add('is-cards-view');
  }
  if (el.viewModeToggle) {
    el.viewModeToggle.querySelectorAll('[data-view-mode]').forEach((btn) => {
      const active = btn.dataset.viewMode === normalized;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }
}

function showToast(message, type = 'info') {
  if (!el.toastContainer || !message) return;
  const toast = document.createElement('div');
  toast.className = `toast-item toast-${type}`;
  toast.textContent = String(message);
  el.toastContainer.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('is-visible'));
  setTimeout(() => {
    toast.classList.remove('is-visible');
    setTimeout(() => toast.remove(), 220);
  }, 3000);
}

/* ==========================================================================
   THEME & LANGUAGE SWITCHERS
   ========================================================================== */
function applyHeroCopySettings() {
  const branding = platformDesignSettings?.branding || {};
  const prefix = document.getElementById('heroHeadlinePrefix');
  const accent = document.getElementById('heroHeadlineAccent');
  const suffix = document.getElementById('heroHeadlineSuffix');
  const description = document.getElementById('heroDescription');
  if (prefix) prefix.textContent = branding[currentLang === 'en' ? 'heroTitlePrefixEn' : 'heroTitlePrefixAr'] || t('heroHeadlinePrefix');
  if (accent) accent.textContent = branding[currentLang === 'en' ? 'heroTitleAccentEn' : 'heroTitleAccentAr'] || t('heroHeadlineAccent');
  if (suffix) suffix.textContent = branding[currentLang === 'en' ? 'heroTitleSuffixEn' : 'heroTitleSuffixAr'] || t('heroHeadlineSuffix');
  if (description) description.textContent = branding[currentLang === 'en' ? 'heroDescriptionEn' : 'heroDescriptionAr'] || t('heroDesc');
  window.dispatchEvent(new CustomEvent('nasser:hero-copy-updated'));
}

function applyCurrentPlatformDesign({ respectVisitorPreference = true } = {}) {
  let storedVisitor = null;
  if (respectVisitorPreference) {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') storedVisitor = saved;
    } catch {
      // ignore
    }
  }
  const effectiveTheme = resolveEffectiveThemeMode(platformDesignSettings, storedVisitor);
  applyTheme(effectiveTheme, false);
  applyPlatformDesignToElement(document.documentElement, platformDesignSettings, effectiveTheme, {
    lang: currentLang,
    doc: document
  });
  applySectionLayoutToDocument(platformDesignSettings, document);
  const platformLogo = sanitizeImageURL(platformDesignSettings?.branding?.logoUrl || '');
  document.querySelectorAll('[data-platform-brand-mark]').forEach((node) => {
    if (!node.dataset.defaultBrandMarkup) node.dataset.defaultBrandMarkup = node.innerHTML;
    if (platformLogo) {
      node.replaceChildren();
      const image = document.createElement('img');
      image.src = platformLogo;
      image.alt = platformDesignSettings?.branding?.logoAlt || 'Nasser Apps';
      image.decoding = 'async';
      image.loading = 'eager';
      image.style.cssText = 'display:block;width:100%;height:100%;max-width:42px;max-height:42px;object-fit:contain;border-radius:inherit';
      image.onerror = () => {
        if (node.dataset.defaultBrandMarkup) node.innerHTML = node.dataset.defaultBrandMarkup;
      };
      node.appendChild(image);
      node.classList.add('has-platform-logo');
    } else if (node.dataset.defaultBrandMarkup) {
      node.classList.remove('has-platform-logo');
      node.innerHTML = node.dataset.defaultBrandMarkup;
    }
  });
  renderHeroPhoneScreen();
  applyHeroCopySettings();
}

function getInitialTheme() {
  let stored = null;
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'dark' || raw === 'light') stored = raw;
  } catch {
    // ignore
  }
  return resolveEffectiveThemeMode(platformDesignSettings, stored);
}

function applyTheme(theme, persist = true) {
  const allowSwitch = platformDesignSettings?.theme?.allowPublicThemeSwitch !== false;
  const next = allowSwitch
    ? (theme === 'dark' ? 'dark' : 'light')
    : resolveEffectiveThemeMode(platformDesignSettings, null);

  currentTheme = next;
  document.documentElement.setAttribute('data-theme', next);
  if (persist && allowSwitch) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }

  applyPlatformDesignToElement(document.documentElement, platformDesignSettings, next, {
    lang: currentLang,
    doc: document
  });

  const iconName = next === 'dark' ? 'sun' : 'moon';
  if (el.themeToggleIcon) {
    el.themeToggleIcon.setAttribute('data-lucide-icon', iconName);
    el.themeToggleIcon.innerHTML = lucideIcon(iconName, { size: 16 });
  }
  if (el.drawerThemeIcon) {
    el.drawerThemeIcon.setAttribute('data-lucide-icon', iconName);
    el.drawerThemeIcon.innerHTML = lucideIcon(iconName, { size: 16 });
  }
  if (el.drawerThemeLabel) {
    el.drawerThemeLabel.textContent = next === 'dark' ? t('themeLight') : t('themeDark');
  }
  if (el.footerThemeIcon) {
    el.footerThemeIcon.setAttribute('data-lucide-icon', iconName);
    el.footerThemeIcon.innerHTML = lucideIcon(iconName, { size: 14 });
  }
  if (el.footerThemeLabel) {
    el.footerThemeLabel.textContent = next === 'dark' ? t('themeLight') : t('themeDark');
  }
}

function getInitialLang() {
  const docLang = document.documentElement.lang;
  if (docLang === 'en' || docLang === 'ar') return docLang;
  try {
    const stored = localStorage.getItem(LANG_STORAGE_KEY);
    if (stored === 'en' || stored === 'ar') return stored;
  } catch {
    // ignore
  }
  return 'ar';
}

function applyLanguage(lang = 'ar', { persist = false, rerender = true } = {}) {
  const nextLang = lang === 'en' ? 'en' : 'ar';
  currentLang = nextLang;
  document.documentElement.lang = nextLang;
  document.documentElement.dir = nextLang === 'en' ? 'ltr' : 'rtl';
  if (persist) {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {
      // ignore
    }
  }

  document.title = t('pageTitle');
  const descMeta = document.querySelector('meta[name="description"]');
  if (descMeta) descMeta.setAttribute('content', t('pageDesc'));

  document.querySelectorAll('[data-i18n]').forEach((node) => {
    const key = node.getAttribute('data-i18n');
    if (key) node.textContent = t(key);
  });
  syncDownloadDialogDirection();

  document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
    const key = node.getAttribute('data-i18n-placeholder');
    if (key) node.setAttribute('placeholder', t(key));
  });

  document.querySelectorAll('[data-i18n-aria-label]').forEach((node) => {
    const key = node.getAttribute('data-i18n-aria-label');
    if (key) node.setAttribute('aria-label', t(key));
  });

  if (el.langToggleText) {
    el.langToggleText.textContent = nextLang === 'en' ? 'عربي' : 'EN';
  }
  if (el.drawerLangLabel) {
    el.drawerLangLabel.textContent = nextLang === 'en' ? 'العربية' : 'English';
  }

  if (el.drawerThemeLabel) {
    el.drawerThemeLabel.textContent = currentTheme === 'dark' ? t('themeLight') : t('themeDark');
  }
  if (el.footerThemeLabel) {
    el.footerThemeLabel.textContent = currentTheme === 'dark' ? t('themeLight') : t('themeDark');
  }

  if (el.modalCloseBtn) {
    const backArrow = nextLang === 'en' ? 'arrow-left' : 'arrow-right';
    el.modalCloseBtn.innerHTML = `${lucideIcon(backArrow, { size: 16 })}<span>${escapeHTML(t('backBtn'))}</span>`;
  }

  updateStoreJsonLd();

  // Clear cached default copy before overwriting with new language i18n strings
  document.querySelectorAll('[data-design-title], [data-design-description]').forEach((node) => {
    delete node.dataset.defaultText;
    delete node.dataset.defaultHtml;
  });

  if (rerender && allApps.length >= 0) {
    renderHeroPanel();
    renderFeatured();
    renderCategoryShowcase();
    renderDiscoveryShelves();
    renderCategories();
    renderApps();
    renderWhatsNewTimeline();
    renderDeveloperProfile();
    updateStats();
    if (currentModalAppId && el.details && el.details.open) {
      showDetails(currentModalAppId, { skipHistory: true, skipAnalytics: true });
    }
  }
  applyCurrentPlatformDesign({ respectVisitorPreference: true });
}

function updateStoreJsonLd() {
  if (!el.storeSchemaJsonLd) return;
  try {
    const schema = {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Nasser Apps',
      applicationCategory: 'SoftwareMarketplace',
      operatingSystem: 'Android, Web, iOS, Windows',
      inLanguage: currentLang,
      description: t('pageDesc'),
      url: window.location.origin,
      author: {
        '@type': 'Person',
        name: developerSettings?.display_name || 'Nasser Mokhter'
      }
    };
    el.storeSchemaJsonLd.textContent = JSON.stringify(schema);
  } catch {
    // ignore JSON-LD error
  }
}

/* ==========================================================================
   ANONYMOUS TELEMETRY & TRACKED DOWNLOADS
   ========================================================================== */
function generateFallbackUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function getAnalyticsVisitorId() {
  try {
    const existing = localStorage.getItem(ANALYTICS_VISITOR_STORAGE_KEY);
    if (existing && UUID_V4_CHECK.test(existing)) return existing;
    const created = generateFallbackUuid();
    localStorage.setItem(ANALYTICS_VISITOR_STORAGE_KEY, created);
    return created;
  } catch {
    return generateFallbackUuid();
  }
}

function getAnalyticsSessionId() {
  try {
    const existing = sessionStorage.getItem(ANALYTICS_SESSION_STORAGE_KEY);
    if (existing && UUID_V4_CHECK.test(existing)) return existing;
    const created = generateFallbackUuid();
    sessionStorage.setItem(ANALYTICS_SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    return generateFallbackUuid();
  }
}

function trackAnalyticsVisit(eventType, appOrId = null) {
  try {
    if (!hasAnalyticsConsent()) return;
    if (typeof fetch !== 'function') return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    const appObj = appOrId && typeof appOrId === 'object'
      ? appOrId
      : (appOrId ? getAppByKey(appOrId) : null);
    const resolvedAppId = appObj ? appObj.id : (typeof appOrId === 'string' ? appOrId : null);
    const cleanEventType = eventType === 'app_details_view' && resolvedAppId ? 'app_details_view' : 'page_view';

    let canonicalPath = `${window.location.pathname || '/'}`;
    if (cleanEventType === 'app_details_view' && resolvedAppId) {
      const slugOrId = (appObj && appObj.slug) ? appObj.slug : resolvedAppId;
      canonicalPath = `/apps/${encodeURIComponent(slugOrId)}`;
    } else if (window.location.pathname === '/' && currentCategory !== 'all') {
      const cat = getCategoryById(currentCategory);
      if (cat && cat.slug) canonicalPath = `/category/${encodeURIComponent(cat.slug)}`;
    }

    let referrerDomain = '';
    const rawReferrer = document.referrer ? String(document.referrer).slice(0, 500) : '';
    if (rawReferrer) {
      try {
        const refHost = new URL(rawReferrer).hostname.toLowerCase();
        if (refHost && refHost !== window.location.hostname.toLowerCase()) {
          referrerDomain = refHost;
        }
      } catch {
        // ignore invalid referrer
      }
    }

    const payload = {
      visitor_id: getAnalyticsVisitorId(),
      session_id: getAnalyticsSessionId(),
      event_id: generateFallbackUuid(),
      event_type: cleanEventType,
      page_path: canonicalPath.slice(0, 255),
      referrer: rawReferrer,
      ...(referrerDomain ? { referrer_domain: referrerDomain } : {}),
      user_agent: navigator.userAgent ? String(navigator.userAgent).slice(0, 500) : ''
    };
    if (cleanEventType === 'app_details_view' && resolvedAppId) {
      payload.app_id = String(resolvedAppId);
    }

    fetch('/api/analytics/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true
    }).catch(() => {});
  } catch {
    // Analytics must never interrupt UX
  }
}

async function loadPopularAnalytics() {
  try {
    if (typeof fetch !== 'function') return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch('/api/analytics/visit?popular=1', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) return;
    const data = await res.json().catch(() => null);
    if (data && data.ok && data.available && Array.isArray(data.items)) {
      popularAnalyticsItems = data.items;
      renderDiscoveryShelves();
      renderHeroFloatingApps();
    }
  } catch {
    // Popular shelf & hero floating icons fall back safely when analytics unavailable
  }
}

function buildTrackedDownloadUrl(appId, versionId, source = 'direct') {
  if (!appId || !versionId) return '';
  if (!hasAnalyticsConsent()) return `/api/download?${new URLSearchParams({ app_id: String(appId), version_id: String(versionId), source: String(source || 'direct') }).toString()}`;
  const params = new URLSearchParams({
    app_id: String(appId),
    version_id: String(versionId),
    source: String(source || 'direct'),
    visitor_id: getAnalyticsVisitorId(),
    session_id: getAnalyticsSessionId(),
    event_id: generateFallbackUuid()
  });
  return `/api/download?${params.toString()}`;
}

let pendingDownloadUrl = '';
function syncDownloadDialogDirection() {
  const dialog = document.getElementById('playProtectDialog');
  if (!dialog) return;
  const isEn = currentLang === 'en';
  const dir = isEn ? 'ltr' : 'rtl';
  const lang = isEn ? 'en' : 'ar';
  dialog.setAttribute('dir', dir);
  dialog.setAttribute('lang', lang);
  const card = dialog.querySelector('.play-protect-card');
  if (card) {
    card.setAttribute('dir', dir);
    card.setAttribute('lang', lang);
  }
}
function populateDownloadNoticeAppMeta(appId, verId) {
  const metaWrap = document.getElementById('playProtectAppMeta');
  const nameEl = document.getElementById('playProtectAppName');
  const versionEl = document.getElementById('playProtectAppVersion');
  if (!metaWrap || !nameEl || !versionEl) return;
  const app = Array.isArray(allApps) ? allApps.find((item) => item && String(item.id) === String(appId)) : null;
  if (!app) {
    metaWrap.classList.add('hidden');
    nameEl.textContent = '';
    versionEl.textContent = '';
    versionEl.classList.add('hidden');
    return;
  }
  const localizedName = currentLang === 'en' ? (app.name_en || app.name || '') : (app.name || app.name_en || '');
  const version = Array.isArray(app.app_versions)
    ? app.app_versions.find((v) => v && String(v.id) === String(verId))
    : null;
  nameEl.textContent = localizedName;
  if (version && version.version) {
    versionEl.textContent = `v${version.version}`;
    versionEl.classList.remove('hidden');
  } else {
    versionEl.textContent = '';
    versionEl.classList.add('hidden');
  }
  metaWrap.classList.toggle('hidden', !localizedName);
}
function closeDownloadNotice() {
  const dialog = document.getElementById('playProtectDialog');
  if (dialog && dialog.open) dialog.close();
  pendingDownloadUrl = '';
}
function continuePendingDownload() {
  const targetUrl = pendingDownloadUrl;
  closeDownloadNotice();
  if (!targetUrl) return;
  window.open(targetUrl, '_blank', 'noopener,noreferrer');
  showToast(t('downloadPreparingToast'), 'info');
}
document.addEventListener('click', (event) => {
  const link = event.target?.closest?.('a[data-tracked-download="1"]');
  if (!link) return;
  event.preventDefault();
  event.stopPropagation();
  const appId = link.dataset.appId;
  const verId = link.dataset.versionId;
  if (!appId || !verId) return;
  pendingDownloadUrl = buildTrackedDownloadUrl(appId, verId, link.dataset.downloadSource || 'direct');
  syncDownloadDialogDirection();
  populateDownloadNoticeAppMeta(appId, verId);
  const dialog = document.getElementById('playProtectDialog');
  if (dialog) {
    hydrateLucideIcons(dialog);
    const scrollArea = dialog.querySelector('.play-protect-scroll');
    if (scrollArea) scrollArea.scrollTop = 0;
    dialog.showModal();
  }
}, true);

/* ==========================================================================
   ICON, SCREENSHOTS & DATA HELPERS
   ========================================================================== */
function getLatestVersion(app) {
  const list = Array.isArray(app?.app_versions) ? app.app_versions : [];
  const published = list.filter((v) => v && v.is_published !== false);
  if (!published.length) return null;
  const sorted = [...published].sort((a, b) => {
    if (Boolean(b.is_latest) !== Boolean(a.is_latest)) return b.is_latest ? 1 : -1;
    const bBuild = Number(b.build_number || 0);
    const aBuild = Number(a.build_number || 0);
    if (bBuild !== aBuild) return bBuild - aBuild;
    return new Date(b.published_at || 0).getTime() - new Date(a.published_at || 0).getTime();
  });
  return sorted[0];
}

function getCategoryById(catId) {
  return allCategories.find((c) => String(c.id) === String(catId));
}

function getCategoryByKey(key) {
  const raw = String(key || '').trim();
  if (!raw) return null;
  return allCategories.find((c) => String(c.id) === raw || (c.slug && c.slug === raw)) || null;
}

function getAppByKey(key) {
  return allApps.find((a) => String(a.id) === String(key) || (a.slug && a.slug === String(key)));
}

function getRouteIntentFromLocation() {
  try {
    const pathname = window.location.pathname || '/';
    const appPathMatch = /^\/apps\/([^/]+)\/?$/i.exec(pathname);
    if (appPathMatch) {
      return { type: 'app', key: decodeURIComponent(appPathMatch[1]) };
    }
    const catPathMatch = /^\/category\/([^/]+)\/?$/i.exec(pathname);
    if (catPathMatch) {
      return { type: 'category', key: decodeURIComponent(catPathMatch[1]) };
    }
    if (window.location.hash.startsWith('#app=')) {
      return { type: 'app', key: decodeURIComponent(window.location.hash.slice(5)) };
    }
    const params = new URLSearchParams(window.location.search || '');
    if (params.get('app')) {
      return { type: 'app', key: params.get('app') };
    }
    if (params.get('category')) {
      return { type: 'category', key: params.get('category') };
    }
  } catch {
    // ignore malformed URI components
  }
  return null;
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

function getIconMarkup(app) {
  const safeIcon = sanitizeImageURL(app?.icon_url);
  if (safeIcon) {
    const alt = escapeHTML(localizedName(app));
    return `<img src="${escapeHTML(safeIcon)}" alt="${alt}" loading="lazy" referrerpolicy="no-referrer" onerror="this.hidden=true;this.nextElementSibling.hidden=false;"><span class="app-icon-fallback" hidden>${lucideIcon('smartphone', { size: 24 })}</span>`;
  }
  return `<span class="app-icon-fallback">${lucideIcon('smartphone', { size: 24 })}</span>`;
}

function getValidScreenshots(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map(sanitizeImageURL).filter(Boolean);
}

function getAppDateTimestamp(app) {
  const latest = getLatestVersion(app);
  const raw = (latest && latest.published_at) || app?.updated_at || app?.created_at;
  const ts = raw ? new Date(raw).getTime() : 0;
  return Number.isFinite(ts) ? ts : 0;
}

function extractHighlights(app, latest) {
  const sourceText = [app?.description, app?.short_description, latest?.release_notes]
    .filter((txt) => typeof txt === 'string' && txt.trim())
    .join('\n');
  if (!sourceText) return [];

  const lines = sourceText
    .split(/\n+|•|—|\u2022|\.\s+/)
    .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((line) => line.length >= 12 && line.length <= 130);

  const unique = [];
  for (const item of lines) {
    if (!unique.includes(item)) unique.push(item);
    if (unique.length >= 4) break;
  }
  return unique.length >= 2 ? unique : [];
}

function hasAnyActiveFilters() {
  return currentCategory !== 'all' || currentPlatform !== 'all' || currentSort !== 'featured' || Boolean(searchTerm.trim());
}

function syncSearchInputs(value, originEl = null) {
  [el.search, el.headerSearch, el.heroQuickSearchInput, el.quickDialogSearchInput].forEach((input) => {
    if (input && input !== originEl && input.value !== value) {
      input.value = value;
    }
  });
  if (el.quickDialogClearBtn) {
    el.quickDialogClearBtn.classList.toggle('hidden', !String(value || '').trim());
  }
}

/* ==========================================================================
   CACHE & SKELETONS
   ========================================================================== */
function readPublicCache() {
  try {
    const raw = localStorage.getItem(PUBLIC_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.apps)) return null;
    const age = Date.now() - Number(parsed.savedAt || 0);
    if (!Number.isFinite(age) || age < 0 || age > CACHE_MAX_AGE_MS) return null;
    return {
      categories: Array.isArray(parsed.categories) ? parsed.categories : [],
      apps: parsed.apps,
      recentVersions: Array.isArray(parsed.recentVersions) ? parsed.recentVersions : [],
      developerSettings: parsed.developerSettings && typeof parsed.developerSettings === 'object' ? parsed.developerSettings : null,
      platformSettings: parsed.platformSettings && typeof parsed.platformSettings === 'object' ? parsed.platformSettings : null,
      savedAt: Number(parsed.savedAt),
      isFresh: age <= CACHE_FRESH_MS
    };
  } catch {
    return null;
  }
}

function writePublicCache(data) {
  try {
    localStorage.setItem(PUBLIC_CACHE_KEY, JSON.stringify({
      savedAt: Date.now(),
      categories: data.categories || [],
      apps: data.apps || [],
      recentVersions: data.recentVersions || [],
      developerSettings: data.developerSettings || null,
      platformSettings: data.platformSettings || readCachedPlatformSettings() || null
    }));
  } catch {
    // ignore quota errors
  }
}

function setCatalogNotice(message = '', showRetry = false) {
  if (!el.catalogNotice || !el.catalogNoticeText) return;
  if (!message) {
    el.catalogNotice.classList.add('hidden');
    el.catalogNoticeText.textContent = '';
    return;
  }
  el.catalogNoticeText.textContent = message;
  const retryBtn = el.catalogNotice.querySelector('[data-retry]');
  if (retryBtn) retryBtn.classList.toggle('hidden', !showRetry);
  el.catalogNotice.classList.remove('hidden');
}

function setCacheStatusNote(text = '') {
  if (!el.cacheStatusNote) return;
  if (!text) {
    el.cacheStatusNote.classList.add('hidden');
    el.cacheStatusNote.textContent = '';
    return;
  }
  el.cacheStatusNote.textContent = text;
  el.cacheStatusNote.classList.remove('hidden');
}

function renderLoadingSkeletons() {
  if (!el.appGrid) return;
  const count = currentViewMode === 'grid' ? 6 : 4;
  el.appGrid.innerHTML = Array.from({ length: count }).map(() => {
    if (currentViewMode === 'list') {
      return `
        <div class="skeleton-card skeleton-list-card">
          <div class="skeleton-list-main">
            <div class="skel" style="width:50px;height:50px;border-radius:13px;flex-shrink:0"></div>
            <div style="flex:1;min-width:0">
              <div class="skel" style="height:15px;width:44%;margin-bottom:8px"></div>
              <div class="skel" style="height:12px;width:72%"></div>
            </div>
          </div>
          <div class="skeleton-list-actions">
            <div class="skel" style="height:38px;width:82px;border-radius:9px"></div>
            <div class="skel" style="height:38px;width:92px;border-radius:9px"></div>
          </div>
        </div>
      `;
    }
    if (currentViewMode === 'cards') {
      return `
        <div class="skeleton-card skeleton-cards-card">
          <div class="skel" style="height:176px;width:100%;border-radius:14px;margin-bottom:14px"></div>
          <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">
            <div class="skel" style="width:56px;height:56px;border-radius:15px;flex-shrink:0"></div>
            <div style="flex:1;min-width:0">
              <div class="skel" style="height:16px;width:62%;margin-bottom:7px"></div>
              <div class="skel" style="height:12px;width:42%"></div>
            </div>
          </div>
          <div class="skel" style="height:12px;width:96%;margin-bottom:6px"></div>
          <div class="skel" style="height:12px;width:78%;margin-bottom:14px"></div>
          <div class="skel" style="height:48px;width:100%;border-radius:10px;margin-bottom:14px"></div>
          <div class="skel" style="height:40px;width:100%;border-radius:10px"></div>
        </div>
      `;
    }
    return `
      <div class="skeleton-card">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">
          <div class="skel" style="width:54px;height:54px;border-radius:14px;flex-shrink:0"></div>
          <div style="flex:1;min-width:0">
            <div class="skel" style="height:15px;width:68%;margin-bottom:7px"></div>
            <div class="skel" style="height:12px;width:48%"></div>
          </div>
        </div>
        <div class="skel" style="height:12px;width:96%;margin-bottom:6px"></div>
        <div class="skel" style="height:12px;width:72%;margin-bottom:14px"></div>
        <div class="skel" style="height:40px;width:100%;border-radius:10px"></div>
      </div>
    `;
  }).join('');
}

/* ==========================================================================
   RENDERERS: HERO SPOTLIGHT, STATS, SHELVES, CATALOG, WHAT'S NEW, DEVELOPER
   ========================================================================== */
function updateStats() {
  const featured = allApps.filter((a) => a.featured).length;
  if (el.appCount) el.appCount.textContent = String(allApps.length);
  if (el.categoryCount) el.categoryCount.textContent = String(allCategories.length);
  if (el.featuredCount) el.featuredCount.textContent = String(featured);
}

function getHeroSpotlightList() {
  if (!allApps.length) return [];
  const featured = allApps.filter((a) => a.featured);
  const rest = allApps.filter((a) => !a.featured);
  return [...featured, ...rest].slice(0, 6);
}

function renderHeroPhoneDefaultScreen(viewport) {
  if (!viewport) return;
  const branding = platformDesignSettings?.branding || {};
  const logoUrl = sanitizeImageURL(branding.heroPhoneLogoUrl || branding.logoUrl || '');
  const logoMarkup = logoUrl
    ? `<img src="${escapeHTML(logoUrl)}" alt="${escapeHTML(branding.logoAlt || 'Nasser Apps')}">`
    : `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true">
         <path d="M5 19V5L13.5 15.5V5M19 5V19" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
       </svg>`;
  const phoneTitle = currentLang === 'en'
    ? (branding.heroPhoneTitleEn || 'Nasser Apps')
    : (branding.heroPhoneTitleAr || 'Nasser Apps');
  const phoneTagline = currentLang === 'en'
    ? (branding.heroPhoneTaglineEn || t('heroPhoneDefaultTagline'))
    : (branding.heroPhoneTaglineAr || t('heroPhoneDefaultTagline'));
  const phoneVerified = currentLang === 'en'
    ? (branding.heroPhoneVerifiedEn || t('heroPhoneVerifiedPill'))
    : (branding.heroPhoneVerifiedAr || t('heroPhoneVerifiedPill'));
  const phoneBadge = currentLang === 'en'
    ? (branding.heroPhoneBadgeEn || t('heroPhoneBadge'))
    : (branding.heroPhoneBadgeAr || t('heroPhoneBadge'));

  const badgeEl = document.querySelector('.hero-phone-signal-badge');
  if (badgeEl) badgeEl.textContent = phoneBadge;

  viewport.innerHTML = `
    <div class="hero-phone-default-ui">
      <div class="hero-phone-default-emblem">${logoMarkup}</div>
      <div class="hero-phone-default-title">${escapeHTML(phoneTitle)}</div>
      <div class="hero-phone-default-sub">${escapeHTML(phoneTagline)}</div>
      <div class="hero-phone-default-pill">
        ${lucideIcon('shield-check', { size: 13 })}
        <span>${escapeHTML(phoneVerified)}</span>
      </div>
    </div>
  `;
}

function renderHeroPhoneLogoOnlyScreen(viewport) {
  if (!viewport) return;
  const branding = platformDesignSettings?.branding || {};
  const logoUrl = sanitizeImageURL(branding.heroPhoneLogoUrl || branding.logoUrl || '');
  const logoMarkup = logoUrl
    ? `<img src="${escapeHTML(logoUrl)}" alt="${escapeHTML(branding.logoAlt || 'Nasser Apps')}">`
    : `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" aria-hidden="true">
         <path d="M5 19V5L13.5 15.5V5M19 5V19" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
       </svg>`;
  viewport.innerHTML = `
    <div class="hero-phone-logo-only">
      <div class="hero-phone-logo-only-emblem">${logoMarkup}</div>
    </div>
  `;
}

function renderHeroPhoneScreen() {
  const viewport = el.heroPhoneScreenViewport;
  if (!viewport) return;

  const branding = platformDesignSettings?.branding || {};
  const phoneScreenEl = viewport.closest('.hero-phone-screen');
  const screenUrl = sanitizeImageURL(branding.heroPhoneImageUrl || '');
  const screenAlt = String(branding.heroPhoneImageAlt || 'Nasser Apps Preview').trim() || 'Nasser Apps Preview';
  const imageFit = branding.heroPhoneImageFit === 'contain' ? 'contain' : 'cover';

  const rawMode = branding.heroPhoneDisplayMode;
  const mode = (rawMode === 'image' || rawMode === 'logo' || rawMode === 'data')
    ? rawMode
    : (screenUrl ? 'image' : 'data');

  if (phoneScreenEl) {
    phoneScreenEl.classList.remove('is-mode-data', 'is-mode-logo', 'is-mode-image');
    phoneScreenEl.classList.add(`is-mode-${mode}`);
  }

  if (mode === 'logo') {
    renderHeroPhoneLogoOnlyScreen(viewport);
    return;
  }

  if (mode === 'data' || !screenUrl) {
    renderHeroPhoneDefaultScreen(viewport);
    return;
  }

  const existingImg = viewport.querySelector('img.hero-phone-screen-img');
  if (existingImg && existingImg.dataset.srcUrl === screenUrl) {
    existingImg.alt = screenAlt;
    existingImg.classList.toggle('is-contain', imageFit === 'contain');
    return;
  }

  viewport.innerHTML = '';
  const img = document.createElement('img');
  img.className = `hero-phone-screen-img${imageFit === 'contain' ? ' is-contain' : ''}`;
  img.dataset.srcUrl = screenUrl;
  img.src = screenUrl;
  img.alt = screenAlt;
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  img.addEventListener('error', () => {
    if (phoneScreenEl) {
      phoneScreenEl.classList.remove('is-mode-image');
      phoneScreenEl.classList.add('is-mode-data');
    }
    renderHeroPhoneDefaultScreen(viewport);
  }, { once: true });
  viewport.appendChild(img);
}

function getHeroMostViewedApps(maxCount = 6) {
  if (!allApps.length) return [];
  const appById = new Map(allApps.map((a) => [String(a.id).toLowerCase(), a]));
  const picked = [];
  const seenIds = new Set();

  // Rank primarily by real view count from analytics, breaking ties with downloads
  const sortedAnalytics = [...popularAnalyticsItems]
    .filter((item) => Number(item?.views || item?.details_views || 0) > 0 || Number(item?.downloads || 0) > 0)
    .sort((a, b) => {
      const aViews = Number(a?.views ?? a?.details_views ?? 0);
      const bViews = Number(b?.views ?? b?.details_views ?? 0);
      if (bViews !== aViews) return bViews - aViews;
      return Number(b?.downloads || 0) - Number(a?.downloads || 0);
    });

  for (const item of sortedAnalytics) {
    const app = appById.get(String(item?.app_id || '').toLowerCase());
    if (!app) continue;
    const key = String(app.id).toLowerCase();
    if (seenIds.has(key)) continue;
    seenIds.add(key);
    picked.push(app);
    if (picked.length >= maxCount) return picked;
  }

  // Deterministic safe fallback from published apps if analytics is unavailable or < 4 apps
  const targetMin = Math.min(maxCount, allApps.length);
  if (picked.length < targetMin) {
    const fallbackSorted = [...allApps].sort((a, b) => {
      if (Boolean(b.featured) !== Boolean(a.featured)) return b.featured ? 1 : -1;
      const orderDiff = Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0);
      if (orderDiff !== 0) return orderDiff;
      return getAppDateTimestamp(b) - getAppDateTimestamp(a);
    });
    for (const app of fallbackSorted) {
      const key = String(app.id).toLowerCase();
      if (seenIds.has(key)) continue;
      seenIds.add(key);
      picked.push(app);
      if (picked.length >= maxCount) break;
    }
  }

  return picked;
}

function renderHeroFloatingApps() {
  if (!el.heroFloatingApps) return;
  const apps = getHeroMostViewedApps(6);
  if (!apps.length) {
    el.heroFloatingApps.innerHTML = '';
    return;
  }

  el.heroFloatingApps.innerHTML = apps.map((app, idx) => {
    const appTitle = localizedName(app) || 'App';
    return `
      <div class="hero-float-slot is-slot-${idx}">
        <button
          type="button"
          class="hero-float-app"
          data-open-id="${escapeHTML(app.id)}"
          title="${escapeHTML(appTitle)}"
          aria-label="${escapeHTML(appTitle)}"
        >
          <span class="hero-float-app-icon">${getIconMarkup(app)}</span>
          <span class="hero-float-tooltip" aria-hidden="true">${escapeHTML(appTitle)}</span>
        </button>
      </div>
    `;
  }).join('');
}

function renderHeroCategoryFilters() {
  if (!el.heroCategoryFilters) return;
  const isAllActive = currentCategory === 'all';
  const allChip = `
    <button
      type="button"
      class="hero-cat-chip ${isAllActive ? 'is-active' : ''}"
      data-hero-cat="all"
      role="tab"
      aria-selected="${isAllActive ? 'true' : 'false'}"
    >
      <span class="hero-cat-chip-icon">${lucideIcon('layout-grid', { size: 14 })}</span>
      <span>${escapeHTML(t('heroAllCategories'))}</span>
    </button>
  `;

  const catChips = allCategories.slice(0, 6).map((cat) => {
    const isActive = String(currentCategory) === String(cat.id);
    return `
      <button
        type="button"
        class="hero-cat-chip ${isActive ? 'is-active' : ''}"
        data-hero-cat="${escapeHTML(cat.id)}"
        role="tab"
        aria-selected="${isActive ? 'true' : 'false'}"
      >
        <span class="hero-cat-chip-icon">${lucideIcon(resolveCategoryIcon(cat.icon, cat), { size: 14 })}</span>
        <span>${escapeHTML(localizedName(cat))}</span>
      </button>
    `;
  }).join('');

  el.heroCategoryFilters.innerHTML = allChip + catChips;
}

function renderHeroPanel() {
  if (el.heroLatestReleaseNote) {
    const latestSorted = [...allApps]
      .map((a) => ({ app: a, ver: getLatestVersion(a) }))
      .filter((entry) => entry.ver)
      .sort((a, b) => new Date(b.ver.published_at || 0).getTime() - new Date(a.ver.published_at || 0).getTime());

    if (latestSorted.length) {
      const top = latestSorted[0];
      const dateStr = formatDate(top.ver.published_at || top.ver.created_at);
      el.heroLatestReleaseNote.textContent = `${localizedName(top.app)} · v${top.ver.version}${dateStr ? ` · ${dateStr}` : ''}`;
    } else {
      el.heroLatestReleaseNote.textContent = t('heroLatestPulseDefault');
    }
  }

  renderHeroPhoneScreen();
  renderHeroFloatingApps();
  renderHeroCategoryFilters();
}

function createCardHtml(app, isFeaturedSection = false, index = 0) {
  const cat = getCategoryById(app.category_id);
  const latest = getLatestVersion(app);
  const categoryName = cat ? localizedName(cat) : t('generalCategory');
  const appTitle = localizedName(app);
  const platformText = platformLabel(app.platform);
  const screenshots = getValidScreenshots(app.screenshots);
  const hasDownload = Boolean(latest && safeURL(latest.download_url));
  const downloadHref = hasDownload ? buildTrackedDownloadUrl(app.id, latest.id, 'card') : '';
  const sizeText = latest ? formatFileSize(latest.file_size_bytes) : '—';
  const versionText = latest ? `v${latest.version}` : t('noPublishYet');
  const buildText = latest?.build_number ? `${t('specBuildShort')} #${latest.build_number}` : '';
  const dateText = latest?.published_at ? formatDate(latest.published_at) : '';
  const rawMinAndroid = String(latest?.min_android_version || '').trim();
  const minOsText = rawMinAndroid
    ? `${/^android/i.test(rawMinAndroid) ? rawMinAndroid : `Android ${rawMinAndroid}`}${rawMinAndroid.endsWith('+') ? '' : '+'}`
    : platformText;
  const statusText = hasDownload ? t('statusAvailable') : t('statusPending');
  const desc = app.short_description || app.description || t('noDescFallback');
  const releaseSummary = String(latest?.release_notes || '').trim() || t('noReleaseNotesFallback');
  const isFlagshipFeatured = isFeaturedSection && index === 0;
  const arrowName = currentLang === 'en' ? 'arrow-up-right' : 'chevron-left';
  const iconFallback = (cat && cat.icon) || '\u{1F4F1}';

  const showcaseMarkup = !isFeaturedSection ? `
    <div class="app-card-showcase">
      ${screenshots.length
        ? `<div class="app-card-showcase-media">
             <img src="${escapeHTML(screenshots[0])}" alt="${escapeHTML(appTitle)}" loading="lazy" referrerpolicy="no-referrer">
             <div class="app-card-showcase-overlay">
               <span class="showcase-label">${escapeHTML(t('previewTag'))}</span>
               ${screenshots.length > 1 ? `<span class="showcase-count mono">${screenshots.length}</span>` : ''}
             </div>
           </div>`
        : `<div class="app-card-showcase-stage">
             <div class="showcase-stage-top">
               <div class="showcase-stage-kicker">
                 ${lucideIcon(hasDownload ? 'shield-check' : 'clock', { size: 14 })}
                 <span>${escapeHTML(hasDownload ? t('officialReleaseTag') : t('inPrepTag'))}</span>
               </div>
               <div class="showcase-stage-release">
                 <span class="showcase-stage-ver mono">${escapeHTML(versionText)}</span>
                 ${buildText ? `<span class="meta-sep" aria-hidden="true">·</span><span class="mono">${escapeHTML(buildText)}</span>` : ''}
               </div>
             </div>
             <p class="showcase-stage-notes">${escapeHTML(releaseSummary)}</p>
             <div class="showcase-stage-compat"><bdi dir="ltr">${escapeHTML(minOsText)}</bdi>${dateText ? ` <span class="meta-sep" aria-hidden="true">·</span> <span>${escapeHTML(dateText)}</span>` : ''}</div>
           </div>`
      }
    </div>
  ` : '';

  const flagshipPreviewMarkup = isFlagshipFeatured && screenshots.length ? `
    <div class="flagship-preview" aria-hidden="true">
      <img src="${escapeHTML(screenshots[0])}" alt="" loading="lazy" referrerpolicy="no-referrer">
    </div>
  ` : '';

  const cardsSpecsMarkup = !isFeaturedSection ? `
    <div class="app-card-specs">
      <div class="app-card-spec-cell">
        <span>${escapeHTML(t('specVersion'))}</span>
        <strong class="mono">${escapeHTML(versionText)}</strong>
      </div>
      <div class="app-card-spec-cell">
        <span>${escapeHTML(t('specSize'))}</span>
        <strong class="tabular">${escapeHTML(sizeText)}</strong>
      </div>
      <div class="app-card-spec-cell">
        <span>${escapeHTML(latest?.min_android_version ? t('compatibilityLabel') : t('specDate'))}</span>
        <strong class="tabular">${latest?.min_android_version ? `<bdi dir="ltr">${escapeHTML(minOsText)}</bdi>` : escapeHTML(dateText || statusText)}</strong>
      </div>
    </div>
  ` : '';

  const cardActionHtml = hasDownload
    ? `
      <button type="button" class="btn btn-secondary btn-sm card-details-btn" data-open-id="${escapeHTML(app.id)}">
        <span>${escapeHTML(t('detailsBtn'))}</span>
      </button>
      <a class="btn btn-primary btn-sm card-download-btn" data-tracked-download="1" data-app-id="${escapeHTML(app.id)}" data-version-id="${escapeHTML(latest.id)}" data-download-source="card" href="${escapeHTML(downloadHref)}" target="_blank" rel="noopener noreferrer">${lucideIcon('download', { size: 14 })}<span>${escapeHTML(t('downloadBtn'))}</span></a>
    `
    : `
      <button type="button" class="btn btn-secondary btn-sm card-details-btn card-details-only" data-open-id="${escapeHTML(app.id)}">
        <span>${escapeHTML(t('detailsBtn'))}</span>
        ${lucideIcon(arrowName, { size: 14 })}
      </button>
    `;

  return `
    <article class="app-card ${app.featured ? 'featured-card' : ''} ${isFlagshipFeatured ? 'is-flagship-featured' : ''} ${isFlagshipFeatured && screenshots.length ? 'has-flagship-preview' : ''}" data-open-id="${escapeHTML(app.id)}" tabindex="0">
      ${showcaseMarkup}
      <div class="app-card-content">
        <div class="app-card-main">
          <div class="app-card-head">
            <div class="app-icon-box">${getIconMarkup(app, iconFallback)}</div>
            <div class="app-title-wrap">
              <div class="app-title-row">
                <h3 class="app-title">${escapeHTML(appTitle)}</h3>
                ${app.featured ? `<span class="featured-marker">${lucideIcon('star', { size: 12, fill: 'currentColor' })}<span>${escapeHTML(t('featuredBadge'))}</span></span>` : ''}
              </div>
              <div class="app-sub">
                <span>${escapeHTML(categoryName)}</span>
                <span class="meta-sep" aria-hidden="true">·</span>
                <span>${escapeHTML(platformText)}</span>
              </div>
            </div>
          </div>
          <p class="app-summary">${escapeHTML(desc)}</p>
        </div>

        ${cardsSpecsMarkup}

        <div class="app-card-side">
          <div class="app-meta-line">
            <span class="meta-strong mono">${escapeHTML(versionText)}</span>
            <span class="meta-sep meta-platform-sep" aria-hidden="true">·</span>
            <span class="meta-platform-chip">${escapeHTML(platformText)}</span>
            <span class="meta-sep meta-status-sep" aria-hidden="true">·</span>
            <span class="meta-status ${hasDownload ? 'is-ready' : 'is-pending'}">${escapeHTML(statusText)}</span>
            <span class="meta-sep" aria-hidden="true">·</span>
            <span class="tabular">${escapeHTML(sizeText)}</span>
            ${dateText ? `<span class="meta-sep meta-date-sep" aria-hidden="true">·</span><span class="meta-date tabular">${escapeHTML(dateText)}</span>` : ''}
          </div>
          <div class="card-actions ${hasDownload ? 'has-download' : 'no-download'}">
            ${cardActionHtml}
          </div>
        </div>
      </div>
      ${flagshipPreviewMarkup}
    </article>
  `;
}

function renderFeatured() {
  if (!el.featuredSection || !el.featuredGrid) return;
  const featuredApps = allApps.filter((a) => a.featured).slice(0, 6);
  const hideForActiveFilter = hasAnyActiveFilters();

  if (!featuredApps.length || hideForActiveFilter) {
    el.featuredSection.classList.add('hidden');
    el.featuredGrid.innerHTML = '';
    return;
  }

  el.featuredSection.classList.remove('hidden');
  el.featuredGrid.classList.toggle('has-flagship', featuredApps.length > 1);
  el.featuredGrid.innerHTML = featuredApps.map((app, idx) => createCardHtml(app, true, idx)).join('');
}

function renderShelfRow(app, analyticsStat = null) {
  const cat = getCategoryById(app.category_id);
  const catLabel = cat ? localizedName(cat) : t('generalCategory');
  const latest = getLatestVersion(app);
  const hasDownload = Boolean(latest && safeURL(latest.download_url));
  const versionText = latest ? `v${latest.version}` : platformLabel(app.platform);
  const actionControl = hasDownload
    ? `<a class="shelf-row-cta" data-tracked-download="1" data-app-id="${escapeHTML(app.id)}" data-version-id="${escapeHTML(latest.id)}" data-download-source="card" href="${escapeHTML(buildTrackedDownloadUrl(app.id, latest.id, 'card'))}" target="_blank" rel="noopener noreferrer">${escapeHTML(t('downloadBtn'))}</a>`
    : `<button type="button" class="shelf-row-cta" data-open-id="${escapeHTML(app.id)}">${escapeHTML(t('detailsBtn'))}</button>`;

  let statSnippet = '';
  if (analyticsStat) {
    if (analyticsStat.downloads > 0) {
      statSnippet = ` · <span class="tabular">${escapeHTML(analyticsStat.downloads)} ${escapeHTML(t('popularDownloadsLabel'))}</span>`;
    } else if (analyticsStat.views > 0) {
      statSnippet = ` · <span class="tabular">${escapeHTML(analyticsStat.views)} ${escapeHTML(t('popularViewsLabel'))}</span>`;
    }
  }

  return `
    <div class="shelf-row" data-open-id="${escapeHTML(app.id)}" tabindex="0">
      <div class="shelf-row-main">
        <div class="shelf-row-icon">${getIconMarkup(app)}</div>
        <div style="min-width:0;flex:1">
          <div class="shelf-row-title">${escapeHTML(localizedName(app))}</div>
          <div class="shelf-row-meta">${escapeHTML(catLabel)} · <span class="tabular">${escapeHTML(versionText)}</span>${statSnippet}${!statSnippet && latest?.file_size_bytes ? ` · <span class="tabular">${escapeHTML(formatFileSize(latest.file_size_bytes))}</span>` : ''}</div>
        </div>
      </div>
      ${actionControl}
    </div>
  `;
}

function renderDiscoveryShelves() {
  if (!el.discoveryShelves || !el.popularShelfList || !el.latestShelfList) return;
  const hideForActiveFilter = hasAnyActiveFilters() || allApps.length < 2;

  if (hideForActiveFilter) {
    el.discoveryShelves.classList.add('hidden');
    return;
  }

  const appById = new Map(allApps.map((a) => [String(a.id).toLowerCase(), a]));
  const genuinePopular = [];
  for (const item of popularAnalyticsItems) {
    const app = appById.get(String(item?.app_id || '').toLowerCase());
    if (app && (Number(item.downloads || 0) > 0 || Number(item.views || 0) > 0)) {
      genuinePopular.push({ app, stat: item });
    }
    if (genuinePopular.length >= 4) break;
  }

  if (el.popularShelfCard) {
    if (genuinePopular.length > 0) {
      el.popularShelfList.innerHTML = genuinePopular.map(({ app, stat }) => renderShelfRow(app, stat)).join('');
      el.popularShelfCard.classList.remove('hidden');
      el.discoveryShelves.classList.remove('is-single-shelf');
    } else {
      el.popularShelfList.innerHTML = '';
      el.popularShelfCard.classList.add('hidden');
      el.discoveryShelves.classList.add('is-single-shelf');
    }
  }

  const latestApps = [...allApps]
    .sort((a, b) => getAppDateTimestamp(b) - getAppDateTimestamp(a))
    .slice(0, 4);

  el.latestShelfList.innerHTML = latestApps.map((app) => renderShelfRow(app)).join('');
  el.discoveryShelves.classList.remove('hidden');
}

function renderCategoryShowcase() {
  const tones = ['blue', 'purple', 'gold', 'emerald'];
  const countByCat = new Map();
  allApps.forEach((app) => {
    const key = String(app.category_id || '');
    countByCat.set(key, (countByCat.get(key) || 0) + 1);
  });

  const makeCardsHtml = (limit = 8) => allCategories.slice(0, limit).map((cat, idx) => {
    const count = countByCat.get(String(cat.id)) || 0;
    const isActive = String(currentCategory) === String(cat.id);
    const tone = tones[idx % tones.length];
    const iconHtml = lucideIcon(resolveCategoryIcon(cat.icon, cat), { size: 20 });

    return `
      <button type="button" class="category-showcase-card ${isActive ? 'active' : ''}" data-showcase-cat="${escapeHTML(cat.id)}" data-tone="${tone}">
        <span class="category-showcase-icon">${iconHtml}</span>
        <span class="category-showcase-title">${escapeHTML(localizedName(cat))}</span>
        <span class="category-showcase-count tabular">${escapeHTML(formatAppsCountLabel(count))}</span>
      </button>
    `;
  }).join('');

  if (el.categoryShowcaseSection && el.categoryShowcaseGrid) {
    if (!allCategories.length || hasAnyActiveFilters()) {
      el.categoryShowcaseSection.classList.add('hidden');
      el.categoryShowcaseGrid.innerHTML = '';
    } else {
      el.categoryShowcaseGrid.innerHTML = makeCardsHtml(8);
      el.categoryShowcaseSection.classList.remove('hidden');
    }
  }

  if (el.quickDialogCategories) {
    el.quickDialogCategories.innerHTML = allCategories.length ? makeCardsHtml(4) : '';
  }
}

function updatePlatformControlsUI() {
  if (el.platformQuickBar) {
    el.platformQuickBar.querySelectorAll('[data-quick-platform]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.quickPlatform === currentPlatform);
    });
  }
  if (el.platformFilterList) {
    el.platformFilterList.querySelectorAll('[data-platform-filter]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.platformFilter === currentPlatform);
    });
  }
}

function renderCategories() {
  const countByCat = new Map();
  allApps.forEach((app) => {
    const key = String(app.category_id || '');
    countByCat.set(key, (countByCat.get(key) || 0) + 1);
  });

  const activeCat = allCategories.find((c) => String(c.id) === String(currentCategory));
  if (el.categoriesSheetTrigger) {
    const hasFilter = currentCategory !== 'all' || currentPlatform !== 'all';
    el.categoriesSheetTrigger.classList.toggle('has-filter', hasFilter);
    if (el.categoriesTriggerLabel) {
      if (activeCat && currentPlatform !== 'all') {
        el.categoriesTriggerLabel.textContent = `${localizedName(activeCat)} · ${platformLabel(currentPlatform)}`;
      } else if (activeCat) {
        el.categoriesTriggerLabel.textContent = localizedName(activeCat);
      } else if (currentPlatform !== 'all') {
        el.categoriesTriggerLabel.textContent = platformLabel(currentPlatform);
      } else {
        el.categoriesTriggerLabel.textContent = t('filtersBtn');
      }
    }
  }

  const allTabHtml = `
    <button type="button" class="category-btn ${currentCategory === 'all' ? 'active' : ''}" data-cat="all" role="tab" aria-selected="${currentCategory === 'all'}">
      <span class="cat-icon">${lucideIcon('layers', { size: 15 })}</span>
      <span>${escapeHTML(t('allLabel'))}</span>
      <span class="cat-count tabular">(${allApps.length})</span>
    </button>
  `;

  const catTabsHtml = allCategories.map((cat) => {
    const count = countByCat.get(String(cat.id)) || 0;
    const isActive = String(currentCategory) === String(cat.id);
    return `
      <button type="button" class="category-btn ${isActive ? 'active' : ''}" data-cat="${escapeHTML(cat.id)}" role="tab" aria-selected="${isActive}">
        <span class="cat-icon">${lucideIcon(resolveCategoryIcon(cat.icon, cat), { size: 15 })}</span>
        <span>${escapeHTML(localizedName(cat))}</span>
        <span class="cat-count tabular">(${count})</span>
      </button>
    `;
  }).join('');

  if (el.categories) {
    el.categories.innerHTML = allTabHtml + catTabsHtml;
  }

  if (el.categoriesSheetList) {
    const sheetAll = `
      <button type="button" class="sheet-option-btn ${currentCategory === 'all' ? 'active' : ''}" data-sheet-cat="all">
        <span>${escapeHTML(t('allLabel'))}</span>
        <span class="tabular">${allApps.length}</span>
      </button>
    `;
    const sheetCats = allCategories.map((cat) => {
      const count = countByCat.get(String(cat.id)) || 0;
      const isActive = String(currentCategory) === String(cat.id);
      return `
        <button type="button" class="sheet-option-btn ${isActive ? 'active' : ''}" data-sheet-cat="${escapeHTML(cat.id)}">
          <span>${lucideIcon(resolveCategoryIcon(cat.icon, cat), { size: 15 })} ${escapeHTML(localizedName(cat))}</span>
          <span class="tabular">${count}</span>
        </button>
      `;
    }).join('');
    el.categoriesSheetList.innerHTML = sheetAll + sheetCats;
  }

  updatePlatformControlsUI();
  renderHeroCategoryFilters();
}

function getFilteredApps() {
  const q = searchTerm.trim().toLowerCase();
  const filtered = allApps.filter((app) => {
    const matchesCat = currentCategory === 'all' || String(app.category_id) === String(currentCategory);
    const matchesPlatform = currentPlatform === 'all' || normalizePlatform(app.platform) === currentPlatform;
    if (!matchesCat || !matchesPlatform) return false;
    if (!q) return true;

    const cat = getCategoryById(app.category_id);
    const haystack = [
      app.name,
      app.name_en,
      app.short_description,
      app.description,
      app.platform,
      cat ? cat.name : '',
      cat ? cat.name_en : ''
    ].join(' ').toLowerCase();

    return haystack.includes(q);
  });

  filtered.sort((a, b) => {
    if (currentSort === 'name') {
      return localizedName(a).localeCompare(localizedName(b), currentLang === 'en' ? 'en' : 'ar');
    }
    if (currentSort === 'newest') {
      return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    }
    if (currentSort === 'updated') {
      return getAppDateTimestamp(b) - getAppDateTimestamp(a);
    }
    if (Boolean(b.featured) !== Boolean(a.featured)) return b.featured ? 1 : -1;
    const orderDiff = Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0);
    if (orderDiff !== 0) return orderDiff;
    return getAppDateTimestamp(b) - getAppDateTimestamp(a);
  });

  return filtered;
}

function renderApps() {
  if (!el.appGrid || !el.resultCount) return;

  const list = getFilteredApps();
  const isFiltered = hasAnyActiveFilters();
  if (el.clearFiltersBtn) {
    el.clearFiltersBtn.classList.toggle('hidden', !isFiltered);
  }

  renderFeatured();
  renderDiscoveryShelves();
  renderCategoryShowcase();

  if (!list.length) {
    el.resultCount.textContent = t('zeroAppsLabel');
    if (el.catalogPagination) el.catalogPagination.classList.add('hidden');

    if (allApps.length > 0 && isFiltered) {
      el.appGrid.innerHTML = `
        <div class="state-panel">
          <div class="state-icon">${lucideIcon('search', { size: 22 })}</div>
          <h3>${escapeHTML(t('noMatchingTitle'))}</h3>
          <p>${escapeHTML(t('noMatchingDesc'))}</p>
          <button type="button" class="btn btn-secondary" data-clear-all="true">${escapeHTML(t('clearFilters'))}</button>
        </div>
      `;
    } else {
      el.appGrid.innerHTML = `
        <div class="state-panel">
          <div class="state-icon">${lucideIcon('package', { size: 22 })}</div>
          <h3>${escapeHTML(t('emptyStoreTitle'))}</h3>
          <p>${escapeHTML(t('emptyStoreDesc'))}</p>
        </div>
      `;
    }
    return;
  }

  const shown = list.slice(0, visibleLimit);
  el.resultCount.textContent = currentLang === 'en'
    ? `Showing ${shown.length} of ${formatAppsCountLabel(list.length)}`
    : `${t('showingPrefix')} ${shown.length} ${t('ofWord')} ${formatAppsCountLabel(list.length)}`;
  el.appGrid.innerHTML = shown.map((app) => createCardHtml(app, false)).join('');

  if (el.catalogPagination && el.loadMoreAppsBtn) {
    const remaining = list.length - shown.length;
    if (remaining > 0) {
      el.loadMoreAppsBtn.textContent = `${t('loadMore')} (${remaining} ${t('remainingSuffix')})`;
      el.catalogPagination.classList.remove('hidden');
    } else {
      el.catalogPagination.classList.add('hidden');
    }
  }
}

function renderWhatsNewTimeline() {
  if (!el.whatsNew || !el.whatsNewTimeline) return;
  const appById = new Map(allApps.map((a) => [String(a.id), a]));

  let feed = [];
  if (allRecentVersions.length) {
    feed = allRecentVersions
      .filter((v) => v && v.is_published !== false && appById.has(String(v.app_id)))
      .map((v) => ({ version: v, app: appById.get(String(v.app_id)) }));
  }

  if (!feed.length) {
    feed = allApps
      .map((app) => ({ app, version: getLatestVersion(app) }))
      .filter((item) => item.version)
      .sort((a, b) => new Date(b.version.published_at || 0).getTime() - new Date(a.version.published_at || 0).getTime());
  }

  const topFeed = feed.slice(0, 6);
  if (!topFeed.length) {
    el.whatsNew.classList.add('hidden');
    el.whatsNewTimeline.innerHTML = '';
    return;
  }

  el.whatsNewTimeline.innerHTML = topFeed.map(({ app, version }) => {
    const cat = getCategoryById(app.category_id);
    const hasDownload = Boolean(safeURL(version.download_url));
    const dateStr = formatDate(version.published_at || version.created_at) || '—';
    const notes = String(version.release_notes || t('noReleaseNotesFallback')).trim();

    return `
      <article class="timeline-item">
        <div class="timeline-top">
          <div class="timeline-app" data-open-id="${escapeHTML(app.id)}" tabindex="0" role="button">
            <div class="timeline-icon">${getIconMarkup(app)}</div>
            <div style="min-width:0">
              <div class="timeline-title">${escapeHTML(localizedName(app))} · <span class="tabular" style="color:var(--blue)">v${escapeHTML(version.version)}</span></div>
              <div class="timeline-sub">${escapeHTML(platformLabel(app.platform))} · <span class="tabular">${escapeHTML(dateStr)}</span>${version.file_size_bytes ? ` · <span class="tabular">${escapeHTML(formatFileSize(version.file_size_bytes))}</span>` : ''}</div>
            </div>
          </div>
          <div class="timeline-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-open-id="${escapeHTML(app.id)}">${escapeHTML(t('detailsBtn'))}</button>
            ${hasDownload ? `<a class="btn btn-primary btn-sm" data-tracked-download="1" data-app-id="${escapeHTML(app.id)}" data-version-id="${escapeHTML(version.id)}" data-download-source="card" href="${escapeHTML(buildTrackedDownloadUrl(app.id, version.id, 'card'))}" target="_blank" rel="noopener noreferrer">${lucideIcon('download', { size: 14 })}<span>${escapeHTML(t('downloadBtn'))}</span></a>` : ''}
          </div>
        </div>
        <p class="timeline-notes">${escapeHTML(notes)}</p>
      </article>
    `;
  }).join('');

  el.whatsNew.classList.remove('hidden');
}

function getInitials(name) {
  const parts = String(name || 'Nasser Mokhter').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'NM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

/*
From Uiverse.io by Smit-Prajapati - https://uiverse.io/Smit-Prajapati/stupid-bullfrog-39
MIT License, Copyright (c) Smit-Prajapati (Smit Prajapati)
*/
function getDevCardSocialSvg(key) {
  if (key === 'instagram') {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 15.999" aria-hidden="true"><path d="M6-582H-2a4,4,0,0,1-4-4v-8a4,4,0,0,1,4-4H6a4,4,0,0,1,4,4v8A4,4,0,0,1,6-582ZM2-594a4,4,0,0,0-4,4,4,4,0,0,0,4,4,4,4,0,0,0,4-4A4.005,4.005,0,0,0,2-594Zm4.5-2a1,1,0,0,0-1,1,1,1,0,0,0,1,1,1,1,0,0,0,1-1A1,1,0,0,0,6.5-596ZM2-587.5A2.5,2.5,0,0,1-.5-590,2.5,2.5,0,0,1,2-592.5,2.5,2.5,0,0,1,4.5-590,2.5,2.5,0,0,1,2-587.5Z" transform="translate(6 598)"></path></svg>';
  }
  if (key === 'x') {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" aria-hidden="true"><path d="M389.2 48h70.6L305.6 224.2 487 464H345L233.7 318.6 106.5 464H35.8L200.7 275.5 26.8 48H172.4L272.9 180.9 389.2 48zM364.4 421.8h39.1L151.1 88h-42L364.4 421.8z"></path></svg>';
  }
  if (key === 'github') {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 496 512" aria-hidden="true"><path d="M165.9 397.4c0 2-2.3 3.6-5.2 3.6-3.3.3-5.6-1.3-5.6-3.6 0-2 2.3-3.6 5.2-3.6 3-.3 5.6 1.3 5.6 3.6zm-31.1-4.5c-.7 2 1.3 4.3 4.3 4.9 2.6 1 5.6 0 6.2-2s-1.3-4.3-4.3-5.2c-2.6-.7-5.5.3-6.2 2.3zm44.2-1.7c-2.9.7-4.9 2.6-4.6 4.9.3 2 2.9 3.3 5.9 2.6 2.9-.7 4.9-2.6 4.6-4.6-.3-1.9-3-3.2-5.9-2.9zM244.8 8C106.1 8 0 113.3 0 252c0 110.9 69.8 205.8 169.5 239.2 12.8 2.3 17.3-5.6 17.3-12.1 0-6.2-.3-40.4-.3-61.4 0 0-70 15-84.7-29.8 0 0-11.4-29.1-27.8-36.6 0 0-22.9-15.7 1.6-15.4 0 0 24.9 2 38.6 25.8 21.9 38.6 58.6 27.5 72.9 20.9 2.3-16 8.8-27.1 16-33.7-55.9-6.2-112.3-14.3-112.3-110.5 0-27.5 7.6-41.3 23.6-58.9-2.6-6.5-11.1-33.3 2.6-67.9 20.9-6.5 69 27 69 27 20-5.6 41.5-8.5 62.8-8.5s42.8 2.9 62.8 8.5c0 0 48.1-33.6 69-27 13.7 34.7 5.2 61.4 2.6 67.9 16 17.7 25.8 31.5 25.8 58.9 0 96.5-58.9 104.2-114.8 110.5 9.2 7.9 17 22.9 17 46.4 0 33.7-.3 75.4-.3 83.6 0 6.5 4.6 14.4 17.3 12.1C428.2 457.8 496 362.9 496 252 496 113.3 383.5 8 244.8 8zM97.2 352.9c-1.3 1-1 3.3.7 5.2 1.6 1.6 3.9 2.3 5.2 1 1.3-1 1-3.3-.7-5.2-1.6-1.6-3.9-2.3-5.2-1zm-10.8-8.1c-.7 1.3.3 2.9 2.3 3.9 1.6 1 3.6.7 4.3-.7.7-1.3-.3-2.9-2.3-3.9-2-.6-3.6-.3-4.3.7zm32.4 35.6c-1.6 1.3-1 4.3 1.3 6.2 2.3 2.3 5.2 2.6 6.5 1 1.3-1.3.7-4.3-1.3-6.2-2.2-2.3-5.2-2.6-6.5-1zm-11.4-14.7c-1.6 1-1.6 3.6 0 5.9 1.6 2.3 4.3 3.3 5.6 2.3 1.6-1.3 1.6-3.9 0-6.2-1.4-2.3-4-3.3-5.6-2z"></path></svg>';
  }
  if (key === 'linkedin') {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/></svg>';
  }
  if (key === 'telegram') {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 0 0-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z"/></svg>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.93 6h-2.95a15.65 15.65 0 0 0-1.38-3.56A8.03 8.03 0 0 1 18.93 8zM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96zM4.26 14C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2s.06 1.34.14 2H4.26zm.81 2h2.95c.32 1.25.78 2.45 1.38 3.56A8.03 8.03 0 0 1 5.07 16zm2.95-8H5.07a8.03 8.03 0 0 1 4.33-3.56C8.8 5.55 8.34 6.75 8.02 8zM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96zM14.34 14H9.66c-.09-.66-.16-1.32-.16-2s.07-1.35.16-2h4.68c.09.65.16 1.32.16 2s-.07 1.34-.16 2zm.26 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95a8.03 8.03 0 0 1-4.33 3.56zM16.36 14c.08-.66.14-1.32.14-2s-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2h-3.38z"/></svg>';
}

function renderDeveloperProfile() {
  const profile = { ...DEFAULT_DEV_PROFILE, ...(developerSettings || {}) };
  const displayName = String(profile.display_name || 'Nasser Mokhter').trim();
  const headline = currentLang === 'en'
    ? (profile.headline_en || (profile.headline && profile.headline !== DEFAULT_DEV_PROFILE.headline ? profile.headline : DEFAULT_DEV_PROFILE.headline_en))
    : (profile.headline || DEFAULT_DEV_PROFILE.headline);
  const bio = currentLang === 'en'
    ? (profile.bio_en || (profile.bio && profile.bio !== DEFAULT_DEV_PROFILE.bio ? profile.bio : DEFAULT_DEV_PROFILE.bio_en))
    : (profile.bio || DEFAULT_DEV_PROFILE.bio);

  if (el.heroOwnerName) el.heroOwnerName.textContent = displayName;
  if (el.devProfileName) el.devProfileName.textContent = displayName;
  if (el.devProfileHeadline) el.devProfileHeadline.textContent = headline;
  if (el.devProfileBio) el.devProfileBio.textContent = bio;
  if (el.devProfileCard) el.devProfileCard.setAttribute('aria-label', `${t('devRole')} - ${displayName}`);

  const avatarImg = el.devProfileAvatarImg || document.getElementById('devProfileAvatarImg');
  const avatarSvg = el.devProfileAvatarSvg || document.getElementById('devProfileAvatarSvg');
  if (avatarImg && avatarSvg) {
    const safeAvatar = sanitizeImageURL(profile.avatar_url);
    if (safeAvatar) {
      avatarImg.alt = displayName;
      avatarImg.onerror = () => {
        avatarImg.hidden = true;
        avatarSvg.removeAttribute('hidden');
      };
      avatarImg.src = safeAvatar;
      avatarImg.hidden = false;
      avatarSvg.setAttribute('hidden', '');
    } else {
      avatarImg.hidden = true;
      avatarImg.removeAttribute('src');
      avatarSvg.removeAttribute('hidden');
    }
  }

  const skills = Array.isArray(profile.skills) && profile.skills.length
    ? profile.skills
    : DEFAULT_DEV_PROFILE.skills;

  if (el.devProfileSkills) {
    el.devProfileSkills.innerHTML = skills
      .filter((s) => typeof s === 'string' && s.trim())
      .map((skill) => `<span class="skill-item">${escapeHTML(skill.trim())}</span>`)
      .join('');
  }

  if (el.devProfileProjects) {
    if (!allApps.length) {
      el.devProfileProjects.innerHTML = `<div class="skill-item">${escapeHTML(t('emptyStoreTitle'))}</div>`;
    } else {
      const portfolioApps = [...allApps].slice(0, 6);
      el.devProfileProjects.innerHTML = portfolioApps.map((app) => {
        const cat = getCategoryById(app.category_id);
        const latest = getLatestVersion(app);
        return `
          <button type="button" class="dev-project-btn" data-open-id="${escapeHTML(app.id)}">
            <span class="dev-project-main">
              <span class="dev-project-icon">${getIconMarkup(app)}</span>
              <span style="min-width:0">
                <span class="dev-project-name" style="display:block">${escapeHTML(localizedName(app))}</span>
                <span class="dev-project-meta" style="display:block">${escapeHTML(platformLabel(app.platform))}${latest ? ` · v${escapeHTML(latest.version)}` : ''}</span>
              </span>
            </span>
            <span>${lucideIcon('arrow-up-right', { size: 16 })}</span>
          </button>
        `;
      }).join('');
    }
  }

  const contactBtns = [];
  const cleanEmail = String(profile.email || '').trim();
  const cleanPhone = String(profile.phone || '').trim();
  const cleanWhatsapp = String(profile.whatsapp || '').replace(/[^\d]/g, '');

  if (cleanEmail) {
    contactBtns.push(`<a class="contact-btn contact-btn-email" href="mailto:${escapeHTML(cleanEmail)}">${lucideIcon('mail', { size: 16 })}<span>${escapeHTML(t('emailLabel'))}</span></a>`);
  }
  if (cleanPhone) {
    contactBtns.push(`<a class="contact-btn contact-btn-phone" href="tel:${escapeHTML(cleanPhone)}">${lucideIcon('phone', { size: 16 })}<span class="ltr-text">${escapeHTML(cleanPhone)}</span></a>`);
  }
  if (cleanWhatsapp) {
    contactBtns.push(`<a class="contact-btn contact-btn-whatsapp" href="https://wa.me/${escapeHTML(cleanWhatsapp)}" target="_blank" rel="noopener noreferrer">${lucideIcon('message-circle', { size: 16 })}<span>${escapeHTML(t('whatsappLabel'))}</span></a>`);
  }

  if (el.devContactButtons) el.devContactButtons.innerHTML = contactBtns.join('');

  const normalizedSocials = normalizeSocialLinksData(profile.social_links)
    .filter((item) => item.enabled)
    .map((item) => ({
      ...item,
      displayLabel: getSocialDisplayLabel(item, currentLang)
    }));

  const socialButtons = normalizedSocials.map((item) => {
    const extAttrs = item.isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a class="social-link-btn" data-platform="${escapeHTML(item.platform)}" href="${escapeHTML(item.href)}"${extAttrs} aria-label="${escapeHTML(item.displayLabel)}">${renderSocialBrandIcon(item.platform, { size: 16 })}<span>${escapeHTML(item.displayLabel)}</span>${item.isExternal ? lucideIcon('arrow-up-right', { size: 13 }) : ''}</a>`;
  });

  if (el.devSocialLinks) el.devSocialLinks.innerHTML = socialButtons.join('');
  if (el.devContactEmptyNote) {
    el.devContactEmptyNote.classList.toggle('hidden', contactBtns.length > 0 || socialButtons.length > 0);
  }

  if (el.devCardSocials) {
    const cardSocialIcons = normalizedSocials.slice(0, 6).map((item) => {
      const extAttrs = item.isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `<a href="${escapeHTML(item.href)}"${extAttrs} aria-label="${escapeHTML(item.displayLabel)}" title="${escapeHTML(item.displayLabel)}">${renderSocialBrandIcon(item.platform, { size: 16 })}</a>`;
    });
    if (!cardSocialIcons.length && cleanWhatsapp) {
      cardSocialIcons.push(`<a href="https://wa.me/${escapeHTML(cleanWhatsapp)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHTML(t('whatsappLabel'))}" title="${escapeHTML(t('whatsappLabel'))}">${renderSocialBrandIcon('whatsapp', { size: 16 })}</a>`);
    }
    el.devCardSocials.innerHTML = cardSocialIcons.join('');
  }

  const mailHref = cleanEmail
    ? `mailto:${cleanEmail}`
    : (cleanWhatsapp ? `https://wa.me/${cleanWhatsapp}` : (cleanPhone ? `tel:${cleanPhone}` : '#devContactArea'));
  const primaryContactHref = cleanEmail
    ? `mailto:${cleanEmail}`
    : (cleanWhatsapp ? `https://wa.me/${cleanWhatsapp}` : (cleanPhone ? `tel:${cleanPhone}` : '#devContactArea'));
  const hasAnyContact = Boolean(cleanEmail || cleanWhatsapp || cleanPhone);

  if (el.devProfileMailBtn) {
    el.devProfileMailBtn.setAttribute('href', mailHref);
    el.devProfileMailBtn.setAttribute('aria-label', t('devMailAria'));
    el.devProfileMailBtn.dataset.noContact = cleanEmail || cleanWhatsapp || cleanPhone ? '0' : '1';
    if (!cleanEmail && cleanWhatsapp) {
      el.devProfileMailBtn.setAttribute('target', '_blank');
      el.devProfileMailBtn.setAttribute('rel', 'noopener noreferrer');
    } else {
      el.devProfileMailBtn.removeAttribute('target');
      el.devProfileMailBtn.removeAttribute('rel');
    }
  }

  if (el.devCardContactBtn) {
    el.devCardContactBtn.setAttribute('href', primaryContactHref);
    el.devCardContactBtn.textContent = t('devCardContactBtn');
    el.devCardContactBtn.dataset.noContact = hasAnyContact ? '0' : '1';
    if (!cleanEmail && cleanWhatsapp) {
      el.devCardContactBtn.setAttribute('target', '_blank');
      el.devCardContactBtn.setAttribute('rel', 'noopener noreferrer');
    } else {
      el.devCardContactBtn.removeAttribute('target');
      el.devCardContactBtn.removeAttribute('rel');
    }
  }
}

/* ==========================================================================
   MODAL & LIGHTBOX
   ========================================================================== */
function openLightbox(index = 0) {
  if (!el.lightboxDialog || !lightboxShots.length) return;
  const max = lightboxShots.length;
  lightboxIndex = ((index % max) + max) % max;
  if (el.lightboxImage) {
    el.lightboxImage.src = lightboxShots[lightboxIndex];
    el.lightboxImage.alt = `${lightboxTitle} screenshot ${lightboxIndex + 1}`;
  }
  if (el.lightboxCaption) {
    el.lightboxCaption.textContent = `${lightboxTitle} — ${lightboxIndex + 1} / ${max}`;
  }
  if (el.lightboxPrevBtn) el.lightboxPrevBtn.disabled = max <= 1;
  if (el.lightboxNextBtn) el.lightboxNextBtn.disabled = max <= 1;

  if (typeof el.lightboxDialog.showModal === 'function') {
    if (!el.lightboxDialog.open) el.lightboxDialog.showModal();
  } else {
    el.lightboxDialog.setAttribute('open', 'true');
  }
}

function closeLightbox() {
  if (!el.lightboxDialog) return;
  if (typeof el.lightboxDialog.close === 'function' && el.lightboxDialog.open) {
    el.lightboxDialog.close();
  } else {
    el.lightboxDialog.removeAttribute('open');
  }
}

function renderVersionHistoryRows(appId, versions) {
  const container = document.getElementById('modalVersionHistory');
  if (!container) return;

  if (!versions.length) {
    container.innerHTML = `<div class="version-history-row"><span class="version-history-meta">${escapeHTML(t('noHistory'))}</span></div>`;
    return;
  }

  container.innerHTML = versions.map((v) => {
    const validDownload = safeURL(v.download_url);
    const trackedHref = validDownload ? buildTrackedDownloadUrl(appId, v.id, 'version_history') : '';
    const dateLabel = formatDate(v.published_at || v.created_at) || '—';
    const metaStr = `${dateLabel} · ${formatFileSize(v.file_size_bytes)}${v.build_number ? ` · Build ${v.build_number}` : ''}${v.min_android_version ? ` · ${v.min_android_version}` : ''}`;
    const releaseNotes = String(v.release_notes || '').trim();
    const statusLabel = v.is_latest
      ? t('latestTag')
      : (currentLang === 'en' ? 'Previous release' : 'إصدار سابق');

    return `
      <details class="version-history-item" ${v.is_latest ? 'open' : ''}>
        <summary class="version-history-summary">
          <span class="version-history-summary-main">
            <strong class="version-download-title tabular">v${escapeHTML(v.version)}</strong>
            <span class="version-history-status ${v.is_latest ? 'is-current' : 'is-previous'}">${escapeHTML(statusLabel)}</span>
            <span class="version-history-meta tabular">${escapeHTML(metaStr)}</span>
          </span>
          <span class="version-history-chevron" aria-hidden="true">${lucideIcon('chevron-down', { size: 17 })}</span>
        </summary>
        <div class="version-history-expanded">
          ${releaseNotes
            ? `<p class="version-release-notes"><strong>${escapeHTML(t('versionReleaseNotesLabel'))}:</strong> ${escapeHTML(releaseNotes)}</p>`
            : `<p class="version-release-notes">${escapeHTML(currentLang === 'en' ? 'No release notes provided.' : 'لا توجد ملاحظات لهذا الإصدار.')}</p>`}
          ${trackedHref
            ? `<a class="btn btn-primary btn-sm version-history-download" data-tracked-download="1" data-app-id="${escapeHTML(appId)}" data-version-id="${escapeHTML(v.id)}" data-download-source="version_history" href="${escapeHTML(trackedHref)}" target="_blank" rel="noopener noreferrer">${lucideIcon('download', { size: 15 })}<span>${escapeHTML(t('downloadBtn'))}</span></a>`
            : `<span class="version-history-unavailable">${escapeHTML(t('noReleaseYet'))}</span>`}
        </div>
      </details>
    `;
  }).join('');
}

async function loadAppVersionsHistory(app) {
  const container = document.getElementById('modalVersionHistory');
  if (!container || !app) return;

  if (versionsCache.has(String(app.id))) {
    renderVersionHistoryRows(app.id, versionsCache.get(String(app.id)));
    return;
  }

  try {
    const rows = await fetchPublicRest(
      `app_versions?select=id,version,build_number,release_notes,download_url,file_size_bytes,min_android_version,is_latest,is_published,published_at,created_at&app_id=eq.${encodeURIComponent(app.id)}&is_published=eq.true&order=build_number.asc,published_at.asc,created_at.asc`,
      { timeoutMs: 12000, retries: 1 }
    );
    const list = Array.isArray(rows) ? rows : [];
    list.sort((a, b) => {
      const aBuild = Number(a.build_number);
      const bBuild = Number(b.build_number);
      const aHasBuild = a.build_number !== null && a.build_number !== undefined && Number.isFinite(aBuild);
      const bHasBuild = b.build_number !== null && b.build_number !== undefined && Number.isFinite(bBuild);
      if (aHasBuild && bHasBuild && aBuild !== bBuild) return aBuild - bBuild;
      if (aHasBuild !== bHasBuild) return aHasBuild ? -1 : 1;
      const aDate = new Date(a.published_at || a.created_at || 0).getTime();
      const bDate = new Date(b.published_at || b.created_at || 0).getTime();
      return aDate - bDate;
    });
    versionsCache.set(String(app.id), list);
    if (String(currentModalAppId) === String(app.id)) {
      renderVersionHistoryRows(app.id, list);
      const latest = list.find((version) => version.is_latest) || list[list.length - 1];
      const notesEl = document.getElementById('modalReleaseNotesText');
      if (notesEl && latest && latest.release_notes) {
        notesEl.textContent = latest.release_notes;
      }
    }
  } catch (err) {
    if (String(currentModalAppId) !== String(app.id)) return;
    container.innerHTML = `
      <div class="modal-inline-status is-error">
        <span>${escapeHTML(err?.message || t('historyFail'))}</span>
        <button type="button" class="btn btn-secondary btn-sm" id="retryVersionsBtn">${escapeHTML(t('retryBtn'))}</button>
      </div>
    `;
    const retryBtn = document.getElementById('retryVersionsBtn');
    if (retryBtn) {
      retryBtn.addEventListener('click', () => loadAppVersionsHistory(app));
    }
  }
}

function getRelatedApps(app) {
  const candidates = allApps.filter((other) => String(other.id) !== String(app.id));
  const sameCategory = candidates.filter((other) => String(other.category_id) === String(app.category_id));
  const samePlatform = candidates.filter(
    (other) => String(other.category_id) !== String(app.category_id) && normalizePlatform(other.platform) === normalizePlatform(app.platform)
  );
  const rest = candidates.filter(
    (other) => String(other.category_id) !== String(app.category_id) && normalizePlatform(other.platform) !== normalizePlatform(app.platform)
  );
  return [...sameCategory, ...samePlatform, ...rest].slice(0, 4);
}

function setActiveModalTab(tabKey) {
  const validTab = ['overview', 'specs', 'versions'].includes(tabKey) ? tabKey : 'overview';
  currentDetailTab = validTab;
  if (!el.modalContent) return;
  el.modalContent.querySelectorAll('[data-detail-tab]').forEach((btn) => {
    const active = btn.dataset.detailTab === validTab;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  el.modalContent.querySelectorAll('[data-tab-panel]').forEach((panel) => {
    panel.classList.toggle('hidden', panel.dataset.tabPanel !== validTab);
  });
}

function buildCanonicalAppUrl(app) {
  if (!app) return window.location.href;
  const slugOrId = String(app.slug || app.id || '').trim();
  return `${window.location.origin}/apps/${encodeURIComponent(slugOrId)}`;
}

function buildAppOverviewSummary(app, latest, cat) {
  const appTitle = localizedName(app) || 'Nasser Apps';
  const catLabel = cat ? localizedName(cat) : t('generalCategory');
  const platLabel = platformLabel(app.platform);
  const rawDesc = String(app.short_description || app.description || '').replace(/\s+/g, ' ').trim();
  const excerpt = rawDesc.length > 180 ? `${rawDesc.slice(0, 177)}...` : rawDesc;
  const verText = latest ? `v${latest.version}` : '';
  const sizeText = latest?.file_size_bytes ? formatFileSize(latest.file_size_bytes) : '';
  const metaLine = [catLabel, platLabel, verText, sizeText].filter(Boolean).join(' · ');
  const isEn = currentLang === 'en';
  return {
    title: isEn
      ? `${appTitle} | Overview & Download — Nasser Apps`
      : `${appTitle} | نظرة عامة وتنزيل — Nasser Apps`,
    shareTitle: `${appTitle} — Nasser Apps`,
    metaLine,
    description: isEn
      ? (excerpt
          ? `${appTitle} overview: ${excerpt}${metaLine ? ` (${metaLine})` : ''}`
          : `${appTitle} (${metaLine}) — Direct official download via Nasser Apps.`)
      : (excerpt
          ? `نظرة عامة عن ${appTitle}: ${excerpt}${metaLine ? ` (${metaLine})` : ''}`
          : `نظرة عامة عن ${appTitle} (${metaLine}) — تنزيل مباشر عبر متجر Nasser Apps.`),
    url: buildCanonicalAppUrl(app),
    image: sanitizeImageURL(app.icon_url) || (getValidScreenshots(app.screenshots)[0] || '')
  };
}

function setMetaTagContent(selector, attrName, attrVal, content) {
  let node = document.querySelector(selector);
  if (!content) {
    if (node && selector.includes('image')) node.remove();
    return;
  }
  if (!node) {
    node = document.createElement('meta');
    node.setAttribute(attrName, attrVal);
    document.head.appendChild(node);
  }
  node.setAttribute('content', content);
}

function updateAppMetaTags(app, latest, cat) {
  const info = buildAppOverviewSummary(app, latest, cat);
  document.title = info.title;
  setMetaTagContent('meta[name="description"]', 'name', 'description', info.description);
  setMetaTagContent('meta[property="og:title"]', 'property', 'og:title', info.title);
  setMetaTagContent('meta[property="og:description"]', 'property', 'og:description', info.description);
  setMetaTagContent('meta[property="og:url"]', 'property', 'og:url', info.url);
  setMetaTagContent('meta[name="twitter:title"]', 'name', 'twitter:title', info.title);
  setMetaTagContent('meta[name="twitter:description"]', 'name', 'twitter:description', info.description);
  if (info.image) {
    setMetaTagContent('meta[property="og:image"]', 'property', 'og:image', info.image);
    setMetaTagContent('meta[name="twitter:image"]', 'name', 'twitter:image', info.image);
  }
  const canonicalLink = document.querySelector('link[rel="canonical"]');
  if (canonicalLink) canonicalLink.setAttribute('href', info.url);
}

function resetHomeMetaTags() {
  document.title = t('pageTitle');
  const homeUrl = `${window.location.origin}/`;
  setMetaTagContent('meta[name="description"]', 'name', 'description', t('pageDesc'));
  setMetaTagContent('meta[property="og:title"]', 'property', 'og:title', t('pageTitle'));
  setMetaTagContent('meta[property="og:description"]', 'property', 'og:description', t('pageDesc'));
  setMetaTagContent('meta[property="og:url"]', 'property', 'og:url', homeUrl);
  setMetaTagContent('meta[name="twitter:title"]', 'name', 'twitter:title', t('pageTitle'));
  setMetaTagContent('meta[name="twitter:description"]', 'name', 'twitter:description', t('pageDesc'));
  const canonicalLink = document.querySelector('link[rel="canonical"]');
  if (canonicalLink) canonicalLink.setAttribute('href', homeUrl);
}

async function shareCurrentApp(app) {
  const targetApp = app || (currentModalAppId ? getAppByKey(currentModalAppId) : null);
  const cat = targetApp ? getCategoryById(targetApp.category_id) : null;
  const latest = targetApp ? getLatestVersion(targetApp) : null;
  const info = targetApp
    ? buildAppOverviewSummary(targetApp, latest, cat)
    : { shareTitle: 'Nasser Apps', description: t('pageDesc'), url: window.location.href };

  const shareText = `${info.shareTitle}\n${info.description}\n${info.url}`;

  if (navigator.share) {
    try {
      await navigator.share({
        title: info.shareTitle,
        text: info.description,
        url: info.url
      });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }

  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(shareText);
      showToast(t('shareOverviewCopiedToast'), 'success');
      return;
    } catch {
      // fallback below
    }
  }
  showToast(`${t('shareCopyManual')} ${info.url}`, 'info');
}

function showDetails(appId, { skipHistory = false, skipAnalytics = false } = {}) {
  const app = getAppByKey(appId);
  if (!app || !el.details || !el.modalContent || !el.modalBottomBar) return;

  currentModalAppId = app.id;
  currentDetailTab = 'versions';
  if (!skipAnalytics) {
    trackAnalyticsVisit('app_details_view', app);
    setTimeout(() => {
      loadPopularAnalytics();
    }, 1600);
  }

  const cat = getCategoryById(app.category_id);
  const latest = getLatestVersion(app);
  const screenshots = getValidScreenshots(app.screenshots);
  const hasDownload = Boolean(latest && safeURL(latest.download_url));
  const downloadBoxUrl = hasDownload ? buildTrackedDownloadUrl(app.id, latest.id, 'modal_box') : '';
  const downloadBottomUrl = hasDownload ? buildTrackedDownloadUrl(app.id, latest.id, 'modal_bottom') : '';
  const appTitle = localizedName(app);
  const catLabel = cat ? localizedName(cat) : t('generalCategory');
  const platLabel = platformLabel(app.platform);
  const highlights = extractHighlights(app, latest);
  const related = getRelatedApps(app);

  lightboxShots = screenshots;
  lightboxTitle = appTitle;

  if (el.modalTopbarTitle) el.modalTopbarTitle.textContent = appTitle;
  updateAppMetaTags(app, latest, cat);

  const canonicalPath = `/apps/${encodeURIComponent(app.slug || app.id)}`;
  if (!skipHistory && window.location.pathname !== canonicalPath) {
    try {
      history.pushState({ appId: app.id }, '', canonicalPath);
    } catch {
      window.location.hash = `#app=${encodeURIComponent(app.slug || app.id)}`;
    }
  }

  el.modalContent.innerHTML = `
    <nav class="modal-breadcrumbs" aria-label="Breadcrumb">
      <button type="button" class="modal-crumb-btn" data-crumb-home="1">${escapeHTML(t('breadcrumbsHome'))}</button>
      <span>/</span>
      ${cat ? `<button type="button" class="modal-crumb-btn" data-crumb-cat="${escapeHTML(cat.id)}">${escapeHTML(catLabel)}</button><span>/</span>` : ''}
      <span class="modal-crumb-current">${escapeHTML(appTitle)}</span>
    </nav>

    <div class="modal-hero">
      <div class="modal-app-id">
        <div class="app-icon-box modal-icon">${getIconMarkup(app)}</div>
        <div>
          <h2 id="modalAppTitle">${escapeHTML(appTitle)}</h2>
          <div class="modal-app-sub">
            ${escapeHTML(developerSettings?.display_name || 'Nasser Mokhter')} · ${escapeHTML(catLabel)} · ${escapeHTML(platLabel)}
          </div>
          ${app.featured ? `<div class="featured-marker" style="margin-top:6px">${lucideIcon('star', { size: 13, fill: 'currentColor' })}<span>${escapeHTML(t('featuredBadge'))}</span></div>` : ''}
        </div>
      </div>

      <div class="modal-download-box">
        ${hasDownload
          ? `<a class="btn btn-primary" data-tracked-download="1" data-app-id="${escapeHTML(app.id)}" data-version-id="${escapeHTML(latest.id)}" data-download-source="modal_box" href="${escapeHTML(downloadBoxUrl)}" target="_blank" rel="noopener noreferrer">${lucideIcon('download', { size: 17 })}<span>${escapeHTML(t('downloadOfficialBtn'))}</span></a>
             <span class="modal-download-note tabular">v${escapeHTML(latest.version)}${latest.file_size_bytes ? ` · ${escapeHTML(formatFileSize(latest.file_size_bytes))}` : ''}</span>`
          : `<button type="button" class="btn btn-disabled" disabled>${escapeHTML(t('unreleasedApp'))}</button>`}
      </div>
    </div>

    ${screenshots.length ? `
      <section class="modal-section modal-screenshots-featured">
        <h3 class="modal-section-title">${lucideIcon('layers', { size: 16 })}<span>${escapeHTML(t('screenshotsTitle'))}</span></h3>
        <div class="screenshots-strip">
          ${screenshots.map((src, idx) => `
            <button type="button" class="screenshot-thumb-btn" data-shot-index="${idx}" aria-label="${escapeHTML(appTitle)} ${idx + 1}">
              <img src="${escapeHTML(src)}" alt="${escapeHTML(appTitle)} ${idx + 1}" loading="lazy" referrerpolicy="no-referrer">
            </button>
          `).join('')}
        </div>
      </section>
    ` : ''}

    <div class="modal-tabs" role="tablist">
      <button type="button" class="modal-tab-btn" data-detail-tab="overview" role="tab" aria-selected="false">${escapeHTML(t('tabOverview'))}</button>
      <button type="button" class="modal-tab-btn" data-detail-tab="specs" role="tab" aria-selected="false">${escapeHTML(t('tabSpecs'))}</button>
      <button type="button" class="modal-tab-btn active" data-detail-tab="versions" role="tab" aria-selected="true">${escapeHTML(t('tabVersions'))}</button>
    </div>

    <div class="modal-tab-panel hidden" data-tab-panel="overview">
      <section class="modal-section">
        <h3 class="modal-section-title">${lucideIcon('sparkles', { size: 16 })}<span>${escapeHTML(t('overviewTitle'))}</span></h3>
        <div class="modal-overview-card">
          <div class="modal-overview-facts">
            <div class="modal-overview-fact"><span>${escapeHTML(t('factCategory'))}</span><strong>${escapeHTML(catLabel)}</strong></div>
            <div class="modal-overview-fact"><span>${escapeHTML(t('factPlatform'))}</span><strong>${escapeHTML(platLabel)}</strong></div>
            <div class="modal-overview-fact"><span>${escapeHTML(t('factCurrentVersion'))}</span><strong class="mono">${latest ? `v${escapeHTML(latest.version)}` : escapeHTML(t('noPublishYet'))}</strong></div>
            <div class="modal-overview-fact"><span>${escapeHTML(t('factSize'))}</span><strong class="tabular">${latest ? escapeHTML(formatFileSize(latest.file_size_bytes)) : '—'}</strong></div>
          </div>
          <p class="modal-description">${escapeHTML(app.description || app.short_description || t('noDescFallback'))}</p>
          <div class="modal-overview-actions">
            <span class="modal-share-note">${escapeHTML(t('shareOverviewNote'))}</span>
            <button type="button" class="btn btn-secondary btn-sm" data-share-app="1">
              ${lucideIcon('share-2', { size: 15 })}
              <span>${escapeHTML(t('shareOverviewBtn'))}</span>
            </button>
          </div>
        </div>
      </section>

      ${highlights.length ? `
        <section class="modal-section">
          <h3 class="modal-section-title">${lucideIcon('check-circle-2', { size: 16 })}<span>${escapeHTML(t('highlightsTitle'))}</span></h3>
          <ul class="feature-highlights-list">
            ${highlights.map((line) => `
              <li class="feature-highlight-item">
                ${lucideIcon('check-circle-2', { size: 16 })}
                <span>${escapeHTML(line)}</span>
              </li>
            `).join('')}
          </ul>
        </section>
      ` : ''}

      ${related.length ? `
        <section class="modal-section">
          <h3 class="modal-section-title">${lucideIcon('layout-grid', { size: 16 })}<span>${escapeHTML(t('relatedAppsTitle'))}</span></h3>
          <div class="related-apps-grid">
            ${related.map((rel) => {
              const relCat = getCategoryById(rel.category_id);
              const relVer = getLatestVersion(rel);
              return `
                <button type="button" class="related-app-card" data-open-id="${escapeHTML(rel.id)}">
                  <span class="related-app-icon">${getIconMarkup(rel)}</span>
                  <span style="min-width:0;flex:1">
                    <span class="related-app-name" style="display:block">${escapeHTML(localizedName(rel))}</span>
                    <span class="related-app-meta" style="display:block">${escapeHTML(platformLabel(rel.platform))}${relVer ? ` · v${escapeHTML(relVer.version)}` : ''}</span>
                  </span>
                </button>
              `;
            }).join('')}
          </div>
        </section>
      ` : ''}
    </div>

    <div class="modal-tab-panel hidden" data-tab-panel="specs">
      <section class="modal-section">
        <h3 class="modal-section-title">${lucideIcon('hard-drive', { size: 16 })}<span>${escapeHTML(t('specsInfoTitle'))}</span></h3>
        <div class="specs-grid">
          <div class="spec-item"><span>${escapeHTML(t('specPlatform'))}</span><strong>${escapeHTML(platLabel)}</strong></div>
          <div class="spec-item"><span>${escapeHTML(t('specCategory'))}</span><strong>${escapeHTML(catLabel)}</strong></div>
          <div class="spec-item"><span>${escapeHTML(t('specVersion'))}</span><strong class="tabular">${latest ? `v${escapeHTML(latest.version)}` : t('noPublishYet')}</strong></div>
          <div class="spec-item"><span>${escapeHTML(t('specBuild'))}</span><strong class="tabular">${latest?.build_number ? `#${escapeHTML(latest.build_number)}` : '—'}</strong></div>
          <div class="spec-item"><span>${escapeHTML(t('specSize'))}</span><strong class="tabular">${latest ? escapeHTML(formatFileSize(latest.file_size_bytes)) : '—'}</strong></div>
          <div class="spec-item"><span>${escapeHTML(t('specMinOs'))}</span><strong class="ltr-text">${escapeHTML(latest?.min_android_version || '—')}</strong></div>
          <div class="spec-item"><span>${escapeHTML(t('specDate'))}</span><strong class="tabular">${latest?.published_at ? escapeHTML(formatDate(latest.published_at)) : '—'}</strong></div>
          <div class="spec-item"><span>${escapeHTML(t('specSource'))}</span><strong>${escapeHTML(t('specSourceOfficial'))}</strong></div>
        </div>
      </section>

      <section class="modal-section">
        <h3 class="modal-section-title">${lucideIcon('history', { size: 16 })}<span>${escapeHTML(t('releaseNotesTitle'))}</span></h3>
        <div id="modalReleaseNotesText" class="release-notes-box">${escapeHTML((latest && latest.release_notes) || t('noReleaseNotesFallback'))}</div>
      </section>
    </div>

    <div class="modal-tab-panel" data-tab-panel="versions">
      <section class="modal-section">
        <h3 class="modal-section-title">${lucideIcon('package', { size: 16 })}<span>${escapeHTML(t('versionHistoryTitle'))}</span></h3>
        <div id="modalVersionHistory" class="versions-history">
          <div class="version-history-row"><span class="version-history-meta">${escapeHTML(t('loadingHistory'))}</span></div>
        </div>
      </section>
    </div>
  `;

  el.modalBottomBar.innerHTML = `
    <div class="modal-bottom-meta">
      <strong>${escapeHTML(appTitle)}</strong>
      <span class="tabular">${latest ? `v${escapeHTML(latest.version)} · ${escapeHTML(formatFileSize(latest.file_size_bytes))}` : escapeHTML(platLabel)}</span>
    </div>
    ${hasDownload
      ? `<a class="btn btn-primary modal-bottom-cta" data-tracked-download="1" data-app-id="${escapeHTML(app.id)}" data-version-id="${escapeHTML(latest.id)}" data-download-source="modal_bottom" href="${escapeHTML(downloadBottomUrl)}" target="_blank" rel="noopener noreferrer">${lucideIcon('download', { size: 16 })}<span>${escapeHTML(t('downloadBtn'))}</span></a>`
      : `<button type="button" class="btn btn-disabled modal-bottom-cta" disabled>${escapeHTML(t('noReleaseYet'))}</button>`}
  `;

  if (typeof el.details.showModal === 'function') {
    if (!el.details.open) el.details.showModal();
  } else {
    el.details.setAttribute('open', 'true');
  }

  el.modalContent.scrollTop = 0;
  loadAppVersionsHistory(app);
}

function closeDetailsModal({ skipHistory = false } = {}) {
  currentModalAppId = null;
  if (!el.details) return;
  if (typeof el.details.close === 'function' && el.details.open) {
    el.details.close();
  } else {
    el.details.removeAttribute('open');
  }
  resetHomeMetaTags();
  if (!skipHistory) {
    if (window.location.hash.startsWith('#app=')) {
      try {
        history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
      } catch {
        window.location.hash = '';
      }
    } else if (/^\/apps\//i.test(window.location.pathname || '')) {
      try {
        history.replaceState(null, '', '/');
      } catch {
        // ignore history error
      }
    }
  }
}

/* ==========================================================================
   MOBILE DRAWER & FILTER SHEET
   ========================================================================== */
function openMobileDrawer() {
  if (!el.mobileNavDrawer || !el.mobileNavBackdrop) return;
  el.mobileNavBackdrop.classList.remove('hidden');
  el.mobileNavDrawer.classList.add('is-open');
  document.body.classList.add('drawer-open');
  if (el.mobileMenuToggle) el.mobileMenuToggle.setAttribute('aria-expanded', 'true');
}

function closeMobileDrawer() {
  if (!el.mobileNavDrawer || !el.mobileNavBackdrop) return;
  el.mobileNavBackdrop.classList.add('hidden');
  el.mobileNavDrawer.classList.remove('is-open');
  document.body.classList.remove('drawer-open');
  if (el.mobileMenuToggle) el.mobileMenuToggle.setAttribute('aria-expanded', 'false');
}

function openCategoriesSheet() {
  if (!el.categoriesSheet) return;
  if (typeof el.categoriesSheet.showModal === 'function') {
    if (!el.categoriesSheet.open) el.categoriesSheet.showModal();
  } else {
    el.categoriesSheet.setAttribute('open', 'true');
  }
}

function closeCategoriesSheet() {
  if (!el.categoriesSheet) return;
  if (typeof el.categoriesSheet.close === 'function' && el.categoriesSheet.open) {
    el.categoriesSheet.close();
  } else {
    el.categoriesSheet.removeAttribute('open');
  }
}

let quickSearchViewportHandler = null;

function syncQuickSearchViewport() {
  if (!el.quickSearchDialog) return;
  const vv = window.visualViewport;
  if (vv && Number.isFinite(vv.height) && vv.height > 120) {
    el.quickSearchDialog.style.setProperty('--vv-height', `${Math.round(vv.height)}px`);
    el.quickSearchDialog.style.setProperty('--vv-offset-top', `${Math.max(0, Math.round(vv.offsetTop || 0))}px`);
  } else {
    el.quickSearchDialog.style.removeProperty('--vv-height');
    el.quickSearchDialog.style.removeProperty('--vv-offset-top');
  }
}

function bindQuickSearchViewport() {
  syncQuickSearchViewport();
  if (!window.visualViewport || quickSearchViewportHandler) return;
  quickSearchViewportHandler = () => syncQuickSearchViewport();
  window.visualViewport.addEventListener('resize', quickSearchViewportHandler);
  window.visualViewport.addEventListener('scroll', quickSearchViewportHandler);
}

function unbindQuickSearchViewport() {
  if (window.visualViewport && quickSearchViewportHandler) {
    window.visualViewport.removeEventListener('resize', quickSearchViewportHandler);
    window.visualViewport.removeEventListener('scroll', quickSearchViewportHandler);
    quickSearchViewportHandler = null;
  }
  if (el.quickSearchDialog) {
    el.quickSearchDialog.style.removeProperty('--vv-height');
    el.quickSearchDialog.style.removeProperty('--vv-offset-top');
  }
}

function getQuickSearchMatches(query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  return allApps.filter((app) => {
    const cat = getCategoryById(app.category_id);
    const haystack = [
      app.name,
      app.name_en,
      app.short_description,
      app.platform,
      cat ? cat.name : '',
      cat ? cat.name_en : ''
    ].join(' ').toLowerCase();
    return haystack.includes(q);
  });
}

function renderQuickSearchResults() {
  if (!el.quickDialogResults || !el.quickDialogDiscovery) return;
  const rawQuery = el.quickDialogSearchInput ? el.quickDialogSearchInput.value : searchTerm;
  const trimmed = String(rawQuery || '').trim();

  if (el.quickDialogClearBtn) {
    el.quickDialogClearBtn.classList.toggle('hidden', !trimmed);
  }

  if (!trimmed) {
    el.quickDialogResults.classList.add('hidden');
    el.quickDialogResults.innerHTML = '';
    el.quickDialogDiscovery.classList.remove('hidden');
    return;
  }

  const matches = getQuickSearchMatches(trimmed);
  el.quickDialogDiscovery.classList.add('hidden');
  el.quickDialogResults.classList.remove('hidden');

  if (!matches.length) {
    el.quickDialogResults.innerHTML = `
      <div class="quick-search-empty">
        <div class="quick-search-empty-icon">${lucideIcon('search', { size: 20 })}</div>
        <h3>${escapeHTML(t('quickSearchEmptyTitle'))}</h3>
        <p>${escapeHTML(t('quickSearchEmptyDesc'))}</p>
        <button type="button" class="btn btn-secondary btn-sm" data-quick-reset="1">${escapeHTML(t('clearFilters'))}</button>
      </div>
    `;
    return;
  }

  const shown = matches.slice(0, 8);
  const arrowIcon = currentLang === 'en' ? 'chevron-right' : 'chevron-left';
  const rowsHtml = shown.map((app) => {
    const cat = getCategoryById(app.category_id);
    const catLabel = cat ? localizedName(cat) : t('generalCategory');
    const latest = getLatestVersion(app);
    const verText = latest ? `v${latest.version}` : platformLabel(app.platform);
    return `
      <button type="button" class="quick-result-row" data-quick-app-id="${escapeHTML(app.id)}">
        <span class="quick-result-icon">${getIconMarkup(app)}</span>
        <span class="quick-result-copy">
          <span class="quick-result-title">${escapeHTML(localizedName(app))}</span>
          <span class="quick-result-meta">${escapeHTML(catLabel)} · ${escapeHTML(platformLabel(app.platform))} · <span class="tabular">${escapeHTML(verText)}</span></span>
        </span>
        <span class="quick-result-arrow">${lucideIcon(arrowIcon, { size: 17 })}</span>
      </button>
    `;
  }).join('');

  el.quickDialogResults.innerHTML = `
    <div class="quick-search-results-head">
      <span class="tabular">${matches.length} ${escapeHTML(t('quickSearchMatchCount'))}</span>
      <button type="button" class="quick-search-jump-btn" data-quick-jump-apps="1">${escapeHTML(t('quickSearchShowAll'))}</button>
    </div>
    <div class="quick-search-results-list">${rowsHtml}</div>
  `;
}

let lastQuickSearchTrigger = null;

function openQuickSearchDialog() {
  if (!el.quickSearchDialog) return;
  if (!el.quickSearchDialog.open && document.activeElement instanceof HTMLElement) {
    lastQuickSearchTrigger = document.activeElement;
  }
  if (el.quickDialogSearchInput && el.quickDialogSearchInput.value !== searchTerm) {
    el.quickDialogSearchInput.value = searchTerm;
  }
  renderQuickSearchResults();
  if (typeof el.quickSearchDialog.showModal === 'function') {
    if (!el.quickSearchDialog.open) el.quickSearchDialog.showModal();
  } else {
    el.quickSearchDialog.setAttribute('open', 'true');
  }
  bindQuickSearchViewport();
  if (el.quickSearchScroll) el.quickSearchScroll.scrollTop = 0;
  setTimeout(() => {
    syncQuickSearchViewport();
    el.quickDialogSearchInput?.focus({ preventScroll: true });
  }, 60);
}

function restoreQuickSearchFocus() {
  const trigger = lastQuickSearchTrigger;
  lastQuickSearchTrigger = null;
  if (el.details?.open || el.categoriesSheet?.open || el.lightboxDialog?.open) return;
  const target =
    trigger && document.contains(trigger) && trigger.offsetParent !== null && !trigger.disabled
      ? trigger
      : el.headerSearchBtn;
  if (!target || !document.contains(target) || typeof target.focus !== 'function') return;
  requestAnimationFrame(() => {
    try {
      target.focus({ preventScroll: true });
    } catch {
      // ignore focus restore failure
    }
  });
}

function closeQuickSearchDialog({ restoreFocus = true } = {}) {
  if (!el.quickSearchDialog) return;
  unbindQuickSearchViewport();
  if (typeof el.quickSearchDialog.close === 'function' && el.quickSearchDialog.open) {
    el.quickSearchDialog.close();
  } else {
    el.quickSearchDialog.removeAttribute('open');
  }
  if (restoreFocus) {
    restoreQuickSearchFocus();
  } else {
    lastQuickSearchTrigger = null;
  }
}

/* ==========================================================================
   DATA LOADING FROM SUPABASE REST
   ========================================================================== */
function hydrateStoreState(payload, { isCached = false } = {}) {
  allCategories = Array.isArray(payload.categories) ? payload.categories : [];
  allApps = Array.isArray(payload.apps) ? payload.apps : [];
  allRecentVersions = Array.isArray(payload.recentVersions) ? payload.recentVersions : [];
  developerSettings = { ...DEFAULT_DEV_PROFILE, ...(payload.developerSettings || {}) };

  if (payload.platformSettings) {
    platformDesignSettings = normalizePlatformSettings(payload.platformSettings);
    applyCurrentPlatformDesign({ respectVisitorPreference: true });
  }

  setPreferredViewMode(getPreferredViewMode(developerSettings.default_view_mode), false);
  updateStats();
  updateStoreJsonLd();
  renderHeroPanel();
  renderCategories();
  renderApps();
  renderWhatsNewTimeline();
  renderDeveloperProfile();

  if (isCached && payload.savedAt) {
    setCacheStatusNote(`${t('lastUpdatedPrefix')} ${formatDate(new Date(payload.savedAt).toISOString())}`);
  } else {
    setCacheStatusNote('');
  }

  const routeIntent = getRouteIntentFromLocation();
  if (routeIntent?.type === 'category' && !hasAnyActiveFilters()) {
    const matchedCat = getCategoryByKey(routeIntent.key);
    if (matchedCat) {
      currentCategory = String(matchedCat.id);
      renderCategories();
      renderDiscoveryShelves();
      renderApps();
    }
  }

  if (routeIntent?.type === 'app' && !currentModalAppId) {
    const matched = getAppByKey(routeIntent.key);
    if (matched) {
      showDetails(matched.id, { skipHistory: true, skipAnalytics: false });
    }
  }
}

async function loadStoreData({ userInitiated = false } = {}) {
  const seq = ++loadSeq;
  if (activeLoadController) {
    try { activeLoadController.abort(); } catch {}
  }
  const controller = new AbortController();
  activeLoadController = controller;

  const cached = readPublicCache();
  if (cached && !allApps.length) {
    hydrateStoreState({
      ...cached,
      platformSettings: readCachedPlatformSettings() || null
    }, { isCached: true });
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setCatalogNotice(t('offlineNotice'), true);
      return;
    }
  } else if (!allApps.length) {
    renderLoadingSkeletons();
  }

  isFetchingCatalog = true;
  if (el.refreshCatalogBtn) el.refreshCatalogBtn.disabled = true;
  if (el.refreshCatalogLabel) el.refreshCatalogLabel.textContent = t('refreshingBtn');

  try {
    // Only the catalog is critical for the first usable paint.
    let categoriesRes = [];
    let appsRes = [];

    try {
      // Fast path: fetch the catalog with the latest published version embedded.
      [categoriesRes, appsRes] = await Promise.all([
        fetchPublicRest(
          'categories?select=id,name,name_en,slug,icon,sort_order&order=sort_order.asc,name.asc',
          { timeoutMs: 20000, signal: controller.signal, retries: 1 }
        ),
        fetchPublicRest(
          'apps?select=id,category_id,name,name_en,slug,short_description,description,icon_url,screenshots,platform,status,featured,sort_order,created_at,updated_at,app_versions(id,version,build_number,release_notes,download_url,file_size_bytes,min_android_version,is_latest,is_published,published_at)&status=eq.published&app_versions.is_published=eq.true&app_versions.order=is_latest.desc,published_at.desc&app_versions.limit=1&order=featured.desc,sort_order.asc,created_at.desc',
          { timeoutMs: 25000, signal: controller.signal, retries: 1 }
        )
      ]);
    } catch (primaryError) {
      if (controller.signal.aborted) throw primaryError;

      // Resilient fallback: an embedded PostgREST relationship can fail or time out
      // independently of the underlying tables. Fetch the base catalog and versions
      // separately so a slow version relationship cannot blank the entire storefront.
      const [categoriesResult, appsResult, versionsResult] = await Promise.allSettled([
        fetchPublicRest(
          'categories?select=id,name,name_en,slug,icon,sort_order&order=sort_order.asc,name.asc',
          { timeoutMs: 20000, signal: controller.signal, retries: 1 }
        ),
        fetchPublicRest(
          'apps?select=id,category_id,name,name_en,slug,short_description,description,icon_url,screenshots,platform,status,featured,sort_order,created_at,updated_at&status=eq.published&order=featured.desc,sort_order.asc,created_at.desc',
          { timeoutMs: 20000, signal: controller.signal, retries: 1 }
        ),
        fetchPublicRest(
          'app_versions?select=id,app_id,version,build_number,release_notes,download_url,file_size_bytes,min_android_version,is_latest,is_published,published_at&is_published=eq.true&order=is_latest.desc,published_at.desc,created_at.desc',
          { timeoutMs: 20000, signal: controller.signal, retries: 1 }
        )
      ]);

      if (appsResult.status !== 'fulfilled') throw primaryError;

      categoriesRes = categoriesResult.status === 'fulfilled' ? categoriesResult.value : [];
      const versions = versionsResult.status === 'fulfilled' && Array.isArray(versionsResult.value)
        ? versionsResult.value
        : [];
      appsRes = (Array.isArray(appsResult.value) ? appsResult.value : []).map((app) => ({
        ...app,
        app_versions: versions
          .filter((version) => String(version.app_id) === String(app.id))
          .slice(0, 1)
      }));

      console.warn('Storefront catalog used the separated-query fallback.', {
        primaryError: primaryError?.kind || primaryError?.status || 'unknown',
        categoriesAvailable: categoriesResult.status === 'fulfilled',
        versionsAvailable: versionsResult.status === 'fulfilled'
      });
    }

    if (seq !== loadSeq || controller.signal.aborted) return;

    // Render the catalog immediately, using cached secondary data while refreshes run.
    const initialPayload = {
      categories: Array.isArray(categoriesRes) ? categoriesRes : [],
      apps: Array.isArray(appsRes) ? appsRes : [],
      recentVersions: Array.isArray(cached?.recentVersions) ? cached.recentVersions : [],
      developerSettings: cached?.developerSettings || null,
      platformSettings: readCachedPlatformSettings() || null
    };
    writePublicCache(initialPayload);
    setCatalogNotice('', false);
    hydrateStoreState(initialPayload, { isCached: false });

    if (userInitiated) showToast(t('updatedText'), 'success');

    // Secondary content must never delay or block the first catalog render.
    const optionalTasks = await Promise.all([
      fetchPublicRest(
        'developer_settings?select=id,display_name,headline,bio,avatar_url,skills,email,phone,whatsapp,social_links,default_view_mode&limit=1',
        { timeoutMs: 7000, signal: controller.signal, retries: 0 }
      ).catch(() => null),
      fetchPublicRest(
        'app_versions?select=id,app_id,version,build_number,release_notes,download_url,file_size_bytes,min_android_version,is_latest,is_published,published_at,created_at&is_published=eq.true&order=published_at.desc.nullslast,created_at.desc&limit=12',
        { timeoutMs: 7000, signal: controller.signal, retries: 0 }
      ).catch(() => null),
      fetchPublicRest(
        'platform_settings?select=id,settings,updated_at&id=eq.1&limit=1',
        { timeoutMs: 7000, signal: controller.signal, retries: 0 }
      ).catch(() => null)
    ]);

    if (seq !== loadSeq || controller.signal.aborted) return;

    const [devRes, recentVersionsRes, platformRes] = optionalTasks;
    const nextDeveloperSettings = Array.isArray(devRes) && devRes[0]
      ? devRes[0]
      : initialPayload.developerSettings;
    const nextRecentVersions = Array.isArray(recentVersionsRes)
      ? recentVersionsRes
      : initialPayload.recentVersions;
    const rawDesign = Array.isArray(platformRes) && platformRes[0]?.settings
      ? platformRes[0].settings
      : null;
    const nextPlatformSettings = rawDesign
      ? normalizePlatformSettings(rawDesign)
      : initialPayload.platformSettings;

    if (rawDesign && nextPlatformSettings) {
      platformDesignSettings = nextPlatformSettings;
      writeCachedPlatformSettings(nextPlatformSettings);
      applyCurrentPlatformDesign({ respectVisitorPreference: true });
    }

    writePublicCache({
      ...initialPayload,
      recentVersions: nextRecentVersions,
      developerSettings: nextDeveloperSettings,
      platformSettings: nextPlatformSettings
    });
    allRecentVersions = nextRecentVersions;
    developerSettings = { ...DEFAULT_DEV_PROFILE, ...(nextDeveloperSettings || {}) };
    setPreferredViewMode(getPreferredViewMode(developerSettings.default_view_mode), false);
    renderWhatsNewTimeline();
    renderDeveloperProfile();
    if (userInitiated) {
      loadPopularAnalytics();
    }
  } catch (err) {
    if (seq !== loadSeq || (err && err.kind === 'abort')) return;

    if (cached || allApps.length) {
      setCatalogNotice(
        typeof navigator !== 'undefined' && navigator.onLine === false ? t('offlineNotice') : t('cachedFallbackNotice'),
        true
      );
      if (userInitiated) showToast(t('updateFailText'), 'warning');
      return;
    }

    if (el.resultCount) el.resultCount.textContent = '0';
    if (el.appGrid) {
      el.appGrid.innerHTML = `
        <div class="state-panel error-panel">
          <div class="state-icon">${lucideIcon('alert-circle', { size: 22 })}</div>
          <h3>${escapeHTML(t('networkErrorTitle'))}</h3>
          <p>${escapeHTML(err?.message || t('updateFailText'))}</p>
          <button type="button" class="btn btn-primary" data-retry="true">${escapeHTML(t('retryBtn'))}</button>
        </div>
      `;
    }
    if (userInitiated) showToast(err?.message || t('updateFailText'), 'error');
  } finally {
    if (seq === loadSeq) {
      isFetchingCatalog = false;
      if (el.refreshCatalogBtn) el.refreshCatalogBtn.disabled = false;
      if (el.refreshCatalogLabel) el.refreshCatalogLabel.textContent = t('refreshBtn');
    }
  }
}

/* ==========================================================================
   EVENT BINDINGS
   ========================================================================== */
function clearAllFilters() {
  currentCategory = 'all';
  currentPlatform = 'all';
  currentSort = 'featured';
  searchTerm = '';
  visibleLimit = PAGE_SIZE;
  syncSearchInputs('');
  if (el.sortSelect) el.sortSelect.value = 'featured';
  renderCategories();
  renderApps();
}

function bindEvents() {
  if (el.year) el.year.textContent = String(new Date().getFullYear());

  // Theme & Language toggles
  [el.themeToggleBtn, el.drawerThemeBtn, el.footerThemeBtn].forEach((btn) => {
    if (!btn) return;
    btn.addEventListener('click', () => {
      applyTheme(currentTheme === 'dark' ? 'light' : 'dark', true);
    });
  });

  [el.langToggleBtn, el.drawerLangBtn].forEach((btn) => {
    if (!btn) return;
    btn.addEventListener('click', () => {
      applyLanguage(currentLang === 'en' ? 'ar' : 'en', { persist: true, rerender: true });
    });
  });

  // Mobile drawer
  if (el.mobileMenuToggle) el.mobileMenuToggle.addEventListener('click', openMobileDrawer);
  if (el.mobileNavCloseBtn) el.mobileNavCloseBtn.addEventListener('click', closeMobileDrawer);
  if (el.mobileNavBackdrop) el.mobileNavBackdrop.addEventListener('click', closeMobileDrawer);
  if (el.mobileNavDrawer) {
    el.mobileNavDrawer.querySelectorAll('[data-drawer-link]').forEach((link) => {
      link.addEventListener('click', closeMobileDrawer);
    });
  }

  // Mobile bottom nav active tracking
  if (el.mobileBottomNav) {
    el.mobileBottomNav.addEventListener('click', (event) => {
      const btn = event.target.closest('.mobile-bottom-nav-item');
      if (!btn) return;
      el.mobileBottomNav.querySelectorAll('.mobile-bottom-nav-item').forEach((item) => {
        item.classList.toggle('active', item === btn);
      });
    });
  }

  if (el.bottomNavCategoriesBtn) {
    el.bottomNavCategoriesBtn.addEventListener('click', openCategoriesSheet);
  }
  if (el.categoriesSheetTrigger) {
    el.categoriesSheetTrigger.addEventListener('click', openCategoriesSheet);
  }
  if (el.categoriesSheetCloseBtn) {
    el.categoriesSheetCloseBtn.addEventListener('click', closeCategoriesSheet);
  }

  // Category & platform selection
  if (el.categories) {
    el.categories.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-cat]');
      if (!btn) return;
      currentCategory = btn.dataset.cat || 'all';
      visibleLimit = PAGE_SIZE;
      renderCategories();
      renderApps();
    });
  }

  if (el.categoriesSheetList) {
    el.categoriesSheetList.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-sheet-cat]');
      if (!btn) return;
      currentCategory = btn.dataset.sheetCat || 'all';
      visibleLimit = PAGE_SIZE;
      renderCategories();
      renderApps();
      closeCategoriesSheet();
    });
  }

  if (el.platformQuickBar) {
    el.platformQuickBar.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-quick-platform]');
      if (!btn) return;
      currentPlatform = btn.dataset.quickPlatform || 'all';
      visibleLimit = PAGE_SIZE;
      renderCategories();
      renderApps();
    });
  }

  if (el.platformFilterList) {
    el.platformFilterList.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-platform-filter]');
      if (!btn) return;
      currentPlatform = btn.dataset.platformFilter || 'all';
      visibleLimit = PAGE_SIZE;
      renderCategories();
      renderApps();
      closeCategoriesSheet();
    });
  }

  // Search forms & inputs
  [el.search, el.headerSearch, el.heroQuickSearchInput, el.quickDialogSearchInput].forEach((input) => {
    if (!input) return;
    input.addEventListener('input', (event) => {
      searchTerm = event.target.value || '';
      visibleLimit = PAGE_SIZE;
      syncSearchInputs(searchTerm, event.target);
      renderApps();
      if (el.quickSearchDialog?.open) {
        renderQuickSearchResults();
      }
    });
  });

  if (el.quickDialogClearBtn) {
    el.quickDialogClearBtn.addEventListener('click', () => {
      searchTerm = '';
      visibleLimit = PAGE_SIZE;
      syncSearchInputs('');
      renderApps();
      renderQuickSearchResults();
      el.quickDialogSearchInput?.focus({ preventScroll: true });
    });
  }

  if (el.headerSearchBtn) {
    el.headerSearchBtn.addEventListener('click', openQuickSearchDialog);
  }
  if (el.quickSearchCloseBtn) {
    el.quickSearchCloseBtn.addEventListener('click', () => closeQuickSearchDialog({ restoreFocus: true }));
  }
  if (el.quickSearchDialog) {
    el.quickSearchDialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeQuickSearchDialog({ restoreFocus: true });
    });
    el.quickSearchDialog.addEventListener('close', () => {
      unbindQuickSearchViewport();
    });
    el.quickSearchDialog.addEventListener('click', (event) => {
      if (event.target === el.quickSearchDialog) {
        closeQuickSearchDialog({ restoreFocus: true });
        return;
      }
      const appBtn = event.target.closest('[data-quick-app-id]');
      if (appBtn) {
        const appId = appBtn.dataset.quickAppId;
        closeQuickSearchDialog({ restoreFocus: false });
        if (appId) showDetails(appId);
        return;
      }
      const resetBtn = event.target.closest('[data-quick-reset]');
      if (resetBtn) {
        searchTerm = '';
        visibleLimit = PAGE_SIZE;
        syncSearchInputs('');
        renderApps();
        renderQuickSearchResults();
        el.quickDialogSearchInput?.focus({ preventScroll: true });
        return;
      }
      const jumpAppsBtn = event.target.closest('[data-quick-jump-apps]');
      if (jumpAppsBtn) {
        closeQuickSearchDialog({ restoreFocus: false });
        document.getElementById('apps')?.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      const catBtn = event.target.closest('[data-showcase-cat]');
      if (catBtn) {
        currentCategory = catBtn.dataset.showcaseCat || 'all';
        visibleLimit = PAGE_SIZE;
        renderCategories();
        renderApps();
        closeQuickSearchDialog({ restoreFocus: false });
        document.getElementById('apps')?.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      const jumpLink = event.target.closest('[data-quick-jump]');
      if (jumpLink) {
        closeQuickSearchDialog({ restoreFocus: false });
      }
    });
  }
  if (el.quickDialogSearchForm) {
    el.quickDialogSearchForm.addEventListener('submit', (event) => {
      event.preventDefault();
      renderQuickSearchResults();
      el.quickDialogSearchInput?.blur();
      if (!el.quickDialogSearchInput?.value?.trim()) {
        closeQuickSearchDialog();
        document.getElementById('apps')?.scrollIntoView({ behavior: 'smooth' });
      }
    });
  }
  if (el.categoryShowcaseGrid) {
    el.categoryShowcaseGrid.addEventListener('click', (event) => {
      const catBtn = event.target.closest('[data-showcase-cat]');
      if (!catBtn) return;
      currentCategory = catBtn.dataset.showcaseCat || 'all';
      visibleLimit = PAGE_SIZE;
      renderCategories();
      renderApps();
      document.getElementById('apps')?.scrollIntoView({ behavior: 'smooth' });
    });
  }

  if (el.heroCategoryFilters) {
    el.heroCategoryFilters.addEventListener('click', (event) => {
      const catBtn = event.target.closest('[data-hero-cat]');
      if (!catBtn) return;
      currentCategory = catBtn.dataset.heroCat || 'all';
      visibleLimit = PAGE_SIZE;
      renderCategories();
      renderApps();
      if (currentCategory !== 'all') {
        document.getElementById('apps')?.scrollIntoView({ behavior: 'smooth' });
      }
    });
  }

  if (el.heroQuickSearchForm) {
    el.heroQuickSearchForm.addEventListener('submit', (event) => {
      event.preventDefault();
      renderApps();
      document.getElementById('apps')?.scrollIntoView({ behavior: 'smooth' });
    });
  }

  if (el.heroSearchForm) {
    el.heroSearchForm.addEventListener('submit', (event) => {
      event.preventDefault();
      renderApps();
    });
  }

  // Sort & view mode
  if (el.sortSelect) {
    el.sortSelect.addEventListener('change', (event) => {
      currentSort = event.target.value || 'featured';
      visibleLimit = PAGE_SIZE;
      renderApps();
    });
  }

  if (el.viewModeToggle) {
    el.viewModeToggle.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-view-mode]');
      if (!btn) return;
      const nextMode = normalizeViewMode(btn.dataset.viewMode);
      if (nextMode === currentViewMode) return;
      setPreferredViewMode(nextMode, true);
      if (el.appGrid) {
        el.appGrid.classList.remove('is-switching');
      }
      renderApps();
      if (el.appGrid) {
        void el.appGrid.offsetWidth;
        el.appGrid.classList.add('is-switching');
        setTimeout(() => el.appGrid?.classList.remove('is-switching'), 260);
      }
    });
  }

  // Editorial shelf "See all" jumps
  document.querySelectorAll('[data-jump-sort]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sortVal = btn.dataset.jumpSort || 'featured';
      currentSort = sortVal;
      if (el.sortSelect) el.sortSelect.value = sortVal;
      renderApps();
      document.getElementById('apps')?.scrollIntoView({ behavior: 'smooth' });
    });
  });

  // Pagination & clear/refresh
  if (el.loadMoreAppsBtn) {
    el.loadMoreAppsBtn.addEventListener('click', () => {
      visibleLimit += PAGE_SIZE;
      renderApps();
    });
  }

  if (el.clearFiltersBtn) el.clearFiltersBtn.addEventListener('click', clearAllFilters);
  if (el.refreshCatalogBtn) {
    el.refreshCatalogBtn.addEventListener('click', () => {
      if (!isFetchingCatalog) loadStoreData({ userInitiated: true });
    });
  }

  // Modals & Share & Lightbox
  document.getElementById('playProtectAcceptBtn')?.addEventListener('click', continuePendingDownload);
  document.getElementById('playProtectCancelBtn')?.addEventListener('click', closeDownloadNotice);
  document.getElementById('playProtectCloseBtn')?.addEventListener('click', closeDownloadNotice);
  const playProtectDialog = document.getElementById('playProtectDialog');
  playProtectDialog?.addEventListener('click', (event) => { if (event.target === playProtectDialog) closeDownloadNotice(); });
  playProtectDialog?.addEventListener('cancel', () => { pendingDownloadUrl = ''; });

  if (el.modalCloseBtn) {
    el.modalCloseBtn.addEventListener('click', () => closeDetailsModal());
  }

  if (el.details) {
    el.details.addEventListener('click', (event) => {
      if (event.target === el.details) {
        closeDetailsModal();
        return;
      }
      const tabBtn = event.target.closest('[data-detail-tab]');
      if (tabBtn) {
        setActiveModalTab(tabBtn.dataset.detailTab);
        return;
      }
      const crumbHome = event.target.closest('[data-crumb-home]');
      if (crumbHome) {
        closeDetailsModal();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const crumbCat = event.target.closest('[data-crumb-cat]');
      if (crumbCat) {
        currentCategory = crumbCat.dataset.crumbCat || 'all';
        visibleLimit = PAGE_SIZE;
        renderCategories();
        renderApps();
        closeDetailsModal();
        document.getElementById('apps')?.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      const shotBtn = event.target.closest('[data-shot-index]');
      if (shotBtn) {
        openLightbox(Number(shotBtn.dataset.shotIndex) || 0);
        return;
      }
      const shareInlineBtn = event.target.closest('[data-share-app]');
      if (shareInlineBtn) {
        shareCurrentApp();
        return;
      }
      const openBtn = event.target.closest('[data-open-id]');
      if (openBtn && !event.target.closest('a[href]')) {
        showDetails(openBtn.dataset.openId);
      }
    });
    el.details.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeDetailsModal();
    });
  }

  if (el.modalShareBtn) {
    el.modalShareBtn.addEventListener('click', () => {
      shareCurrentApp();
    });
  }

  if (el.lightboxCloseBtn) el.lightboxCloseBtn.addEventListener('click', closeLightbox);
  if (el.lightboxPrevBtn) el.lightboxPrevBtn.addEventListener('click', () => openLightbox(lightboxIndex - 1));
  if (el.lightboxNextBtn) el.lightboxNextBtn.addEventListener('click', () => openLightbox(lightboxIndex + 1));
  if (el.lightboxDialog) {
    el.lightboxDialog.addEventListener('click', (event) => {
      if (event.target === el.lightboxDialog) closeLightbox();
    });
  }

  // Global delegation for opening apps, spotlight switching, retries, clearing filters
  document.addEventListener('click', (event) => {
    const prevSpot = event.target.closest('[data-spotlight-prev]');
    if (prevSpot) {
      event.stopPropagation();
      heroSpotlightIndex -= 1;
      renderHeroPanel();
      return;
    }
    const nextSpot = event.target.closest('[data-spotlight-next]');
    if (nextSpot) {
      event.stopPropagation();
      heroSpotlightIndex += 1;
      renderHeroPanel();
      return;
    }
    if (event.target.closest('[data-retry]')) {
      loadStoreData({ userInitiated: true });
      return;
    }
    if (event.target.closest('[data-clear-all]')) {
      clearAllFilters();
      return;
    }

    if (event.target.closest('dialog#details')) return;
    if (event.target.closest('a[href]')) return;

    const trigger = event.target.closest('[data-open-id]');
    if (trigger && trigger.dataset.openId) {
      showDetails(trigger.dataset.openId);
    }
  });

  if (el.devProfileCard) {
    const toggleDevCard = (forceState) => {
      const next = typeof forceState === 'boolean'
        ? forceState
        : !el.devProfileCard.classList.contains('is-expanded');
      el.devProfileCard.classList.toggle('is-expanded', next);
      el.devProfileCard.setAttribute('aria-expanded', next ? 'true' : 'false');
      if (!next && document.activeElement === el.devProfileCard) {
        el.devProfileCard.blur();
      }
    };

    el.devProfileCard.addEventListener('click', (event) => {
      const actionLink = event.target.closest('a, button');
      if (actionLink) {
        if (actionLink.dataset.noContact === '1') {
          event.preventDefault();
          document.getElementById('devContactArea')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          showToast(t('devContactEmpty'), 'info');
        }
        return;
      }
      toggleDevCard();
    });

    el.devProfileCard.addEventListener('keydown', (event) => {
      if (document.activeElement !== el.devProfileCard) return;
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        toggleDevCard();
      } else if (event.key === 'Escape') {
        toggleDevCard(false);
      }
    });

    document.addEventListener('click', (event) => {
      if (!el.devProfileCard.classList.contains('is-expanded')) return;
      if (!el.devProfileCard.contains(event.target)) {
        toggleDevCard(false);
      }
    });
  }

  // Keyboard accessibility for Cmd/Ctrl+K command palette, Escape close, card opens & lightbox navigation
  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && (event.key?.toLowerCase() === 'k' || event.code === 'KeyK')) {
      event.preventDefault();
      if (el.quickSearchDialog && el.quickSearchDialog.open) {
        closeQuickSearchDialog({ restoreFocus: true });
      } else {
        openQuickSearchDialog();
      }
      return;
    }

    if (el.quickSearchDialog && el.quickSearchDialog.open && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeQuickSearchDialog({ restoreFocus: true });
      return;
    }

    if (el.lightboxDialog && el.lightboxDialog.open) {
      if (event.key === 'ArrowLeft') openLightbox(lightboxIndex + (currentLang === 'ar' ? 1 : -1));
      if (event.key === 'ArrowRight') openLightbox(lightboxIndex + (currentLang === 'ar' ? -1 : 1));
      if (event.key === 'Escape') closeLightbox();
      return;
    }

    if (event.key === 'Escape' && el.mobileNavDrawer && el.mobileNavDrawer.classList.contains('is-open')) {
      closeMobileDrawer();
      return;
    }

    if ((event.key === 'Enter' || event.key === ' ') && document.activeElement?.dataset?.openId) {
      if (document.activeElement.tagName !== 'BUTTON' && document.activeElement.tagName !== 'A') {
        event.preventDefault();
        showDetails(document.activeElement.dataset.openId);
      }
    }
  });

  window.addEventListener('popstate', () => {
    const intent = getRouteIntentFromLocation();
    if (intent?.type === 'app') {
      const matched = getAppByKey(intent.key);
      if (matched) {
        showDetails(matched.id, { skipHistory: true, skipAnalytics: true });
        return;
      }
    }
    if (el.details && el.details.open) {
      closeDetailsModal({ skipHistory: true });
    }
  });

  window.addEventListener('online', () => {
    setCatalogNotice('', false);
    loadStoreData({ userInitiated: false });
  });

  window.addEventListener('offline', () => {
    setCatalogNotice(t('offlineNotice'), false);
  });
}

/* ==========================================================================
   BOOT SEQUENCE
   ========================================================================== */
function bootStore() {
  window.__nasserStoreBooted = true;
  window.renderApps = renderApps;
  window.showDetails = showDetails;
  window.loadStoreData = loadStoreData;
  window.createNetworkError = createNetworkError;

  hydrateLucideIcons(document);
  applyLanguage(getInitialLang(), { persist: false, rerender: false });
  applyCurrentPlatformDesign({ respectVisitorPreference: true });
  setPreferredViewMode(getPreferredViewMode('grid'), false);
  bindEvents();
  renderDeveloperProfile();
  renderHeroPanel();
  trackAnalyticsVisit('page_view');
  window.addEventListener('nasser:consent-updated', (event) => {
    if (event?.detail?.analytics === true) {
      trackAnalyticsVisit('page_view');
    }
  });

  loadStoreData({ userInitiated: false });
  loadPopularAnalytics();
}

bootStore();
