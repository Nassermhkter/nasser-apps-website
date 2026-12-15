import { fetchPublicRest, createNetworkError } from './supabase-public.js';
import { lucideIcon, hydrateLucideIcons } from './icons.js';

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
    heroHeadline: 'اكتشف تطبيقك القادم.',
    heroDesc: 'منصة Nasser Apps الرسمية لتصفح وتنزيل تطبيقات ومشاريع ناصر الرقمية بإصدارات موثقة، تجربة سريعة، وسجل كامل لكل تحديث.',
    heroSearchPlaceholder: 'ابحث عن تطبيق، تصنيف، أو منصة...',
    searchPlaceholder: 'ابحث باسم التطبيق، التصنيف، أو المنصة...',
    searchBtn: 'بحث',
    heroPanelTitle: 'المتجر الرسمي للمطور',
    heroPanelTag: 'حزم رسمية مباشرة',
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
    quickSearchMatchCount: 'نتائج مطابقة'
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
    heroHeadline: 'Discover Your Next Favorite App.',
    heroDesc: 'The official Nasser Apps marketplace to discover, inspect, and download software crafted by Nasser Mokhter with verified builds and transparent release history.',
    heroSearchPlaceholder: 'Search apps, categories, or platforms...',
    searchPlaceholder: 'Search by app name, category, or platform...',
    searchBtn: 'Search',
    heroPanelTitle: 'Official Developer Hub',
    heroPanelTag: 'Direct Official Builds',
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
    quickSearchMatchCount: 'matching apps'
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
  drawerThemeBtn: document.getElementById('drawerThemeBtn'),
  drawerThemeIcon: document.getElementById('drawerThemeIcon'),
  drawerThemeLabel: document.getElementById('drawerThemeLabel'),
  footerThemeBtn: document.getElementById('footerThemeBtn'),
  footerThemeIcon: document.getElementById('footerThemeIcon'),
  footerThemeLabel: document.getElementById('footerThemeLabel'),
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
  devProfileAvatar: document.getElementById('devProfileAvatar'),
  devProfileName: document.getElementById('devProfileName'),
  devProfileHeadline: document.getElementById('devProfileHeadline'),
  devProfileBio: document.getElementById('devProfileBio'),
  devProfileSkills: document.getElementById('devProfileSkills'),
  devProfileProjects: document.getElementById('devProfileProjects'),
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
    return new Intl.DateTimeFormat(currentLang === 'en' ? 'en-US' : 'ar-EG', {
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
function getInitialTheme() {
  const attr = document.documentElement.getAttribute('data-theme');
  if (attr === 'dark' || attr === 'light') return attr;
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
  } catch {
    // ignore
  }
  return 'dark';
}

function applyTheme(theme, persist = true) {
  const next = theme === 'dark' ? 'dark' : 'light';
  currentTheme = next;
  document.documentElement.setAttribute('data-theme', next);
  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', next === 'dark' ? '#080F1E' : '#0D1729');
  }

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
    el.footerThemeIcon.innerHTML = lucideIcon(iconName, { size: 15 });
  }
  if (el.footerThemeLabel) {
    el.footerThemeLabel.textContent = next === 'dark' ? t('themeLight') : t('themeDark');
  }
}

function getInitialLang() {
  return 'ar';
}

function applyLanguage(_lang = 'ar', { persist = false, rerender = true } = {}) {
  currentLang = 'ar';
  document.documentElement.lang = 'ar';
  document.documentElement.dir = 'rtl';
  if (persist) {
    try {
      localStorage.removeItem(LANG_STORAGE_KEY);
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

  document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
    const key = node.getAttribute('data-i18n-placeholder');
    if (key) node.setAttribute('placeholder', t(key));
  });

  if (el.drawerThemeLabel) {
    el.drawerThemeLabel.textContent = currentTheme === 'dark' ? t('themeLight') : t('themeDark');
  }
  if (el.footerThemeLabel) {
    el.footerThemeLabel.textContent = currentTheme === 'dark' ? t('themeLight') : t('themeDark');
  }

  if (el.modalCloseBtn) {
    el.modalCloseBtn.innerHTML = `${lucideIcon('arrow-right', { size: 16 })}<span>${escapeHTML(t('backBtn'))}</span>`;
  }

  updateStoreJsonLd();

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
    }
  } catch {
    // Popular shelf remains safely hidden when analytics unavailable
  }
}

function buildTrackedDownloadUrl(appId, versionId, source = 'direct') {
  if (!appId || !versionId) return '';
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

document.addEventListener('click', (event) => {
  const link = event.target?.closest?.('a[data-tracked-download="1"]');
  if (!link) return;
  try {
    const appId = link.dataset.appId;
    const verId = link.dataset.versionId;
    const source = link.dataset.downloadSource || 'direct';
    if (appId && verId) {
      link.setAttribute('href', buildTrackedDownloadUrl(appId, verId, source));
      showToast(t('downloadPreparingToast'), 'info');
    }
  } catch {
    // preserve existing href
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

function getIconMarkup(app, fallbackEmoji = '📱') {
  const safeIcon = sanitizeImageURL(app?.icon_url);
  if (safeIcon) {
    const alt = escapeHTML(localizedName(app));
    return `<img src="${escapeHTML(safeIcon)}" alt="${alt}" loading="lazy" referrerpolicy="no-referrer" onerror="this.hidden=true;this.nextElementSibling.hidden=false;"><span class="app-icon-fallback" hidden>${escapeHTML(fallbackEmoji)}</span>`;
  }
  if (fallbackEmoji && fallbackEmoji !== '📱') {
    return `<span class="app-icon-fallback">${escapeHTML(fallbackEmoji)}</span>`;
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
      developerSettings: data.developerSettings || null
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
          <div style="display:flex;align-items:center;gap:12px">
            <div class="skel" style="width:58px;height:58px;border-radius:14px;flex-shrink:0"></div>
            <div style="flex:1;min-width:0">
              <div class="skel" style="height:16px;width:45%;margin-bottom:8px"></div>
              <div class="skel" style="height:12px;width:30%"></div>
            </div>
          </div>
          <div class="skel" style="height:14px;width:85%"></div>
          <div class="skeleton-list-actions">
            <div class="skel" style="height:40px;flex:1;border-radius:10px"></div>
            <div class="skel" style="height:40px;flex:1;border-radius:10px"></div>
          </div>
        </div>
      `;
    }
    return `
      <div class="skeleton-card">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">
          <div class="skel" style="width:52px;height:52px;border-radius:13px;flex-shrink:0"></div>
          <div style="flex:1;min-width:0">
            <div class="skel" style="height:14px;width:72%;margin-bottom:6px"></div>
            <div class="skel" style="height:11px;width:52%"></div>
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

function renderHeroPanel() {
  if (!el.heroSpotlightMount) return;
  const spotlightApp =
    allApps.find((a) => a.featured) ||
    allApps[0] ||
    null;

  if (!spotlightApp) {
    el.heroSpotlightMount.innerHTML = `
      <div class="hero-spotlight-card" role="presentation">
        <div class="hero-spotlight-icon">${lucideIcon('package', { size: 24 })}</div>
        <div class="hero-spotlight-info">
          <div class="hero-spotlight-name">${escapeHTML(t('spotlightDefaultTitle'))}</div>
          <div class="hero-spotlight-meta">${escapeHTML(t('spotlightDefaultSub'))}</div>
        </div>
      </div>
    `;
    return;
  }

  const cat = getCategoryById(spotlightApp.category_id);
  const catLabel = cat ? localizedName(cat) : t('generalCategory');
  const latest = getLatestVersion(spotlightApp);
  const versionText = latest ? `v${latest.version}` : platformLabel(spotlightApp.platform);

  el.heroSpotlightMount.innerHTML = `
    <div class="hero-spotlight-card" data-open-id="${escapeHTML(spotlightApp.id)}" tabindex="0" role="button" aria-label="${escapeHTML(localizedName(spotlightApp))}">
      <div class="hero-spotlight-icon">${getIconMarkup(spotlightApp, (cat && cat.icon) || '📱')}</div>
      <div class="hero-spotlight-info">
        <div class="hero-spotlight-name">${escapeHTML(localizedName(spotlightApp))}</div>
        <div class="hero-spotlight-meta">${escapeHTML(catLabel)} · ${escapeHTML(platformLabel(spotlightApp.platform))} · <span class="tabular">${escapeHTML(versionText)}</span></div>
      </div>
      <span class="btn btn-gold btn-sm">${escapeHTML(t('spotlightOpen'))}</span>
    </div>
  `;
}

function createCardHtml(app, isFeaturedSection = false) {
  const cat = getCategoryById(app.category_id);
  const latest = getLatestVersion(app);
  const categoryName = cat ? localizedName(cat) : t('generalCategory');
  const appTitle = localizedName(app);
  const screenshots = getValidScreenshots(app.screenshots);
  const hasDownload = Boolean(latest && safeURL(latest.download_url));
  const downloadHref = hasDownload ? buildTrackedDownloadUrl(app.id, latest.id, 'card') : '';
  const sizeText = latest ? formatFileSize(latest.file_size_bytes) : '—';
  const versionText = latest ? `v${latest.version}` : t('noPublishYet');
  const desc = app.short_description || app.description || t('noDescFallback');

  const showcaseMarkup = !isFeaturedSection ? `
    <div class="app-card-showcase">
      ${screenshots.length
        ? `<img src="${escapeHTML(screenshots[0])}" alt="${escapeHTML(appTitle)}" loading="lazy" referrerpolicy="no-referrer">`
        : `<div class="app-card-showcase-pattern">
             <div>
               <div class="app-card-showcase-sub">${escapeHTML(categoryName)} · ${escapeHTML(platformLabel(app.platform))}</div>
               <div class="app-card-showcase-title">${escapeHTML(appTitle)}</div>
             </div>
             <span class="tabular" style="font-size:12px;color:var(--accent);font-weight:700">${escapeHTML(versionText)}</span>
           </div>`
      }
    </div>
  ` : '';

  const downloadBtnHtml = hasDownload
    ? `<a class="btn btn-primary btn-sm card-download-btn" data-tracked-download="1" data-app-id="${escapeHTML(app.id)}" data-version-id="${escapeHTML(latest.id)}" data-download-source="card" href="${escapeHTML(downloadHref)}" target="_blank" rel="noopener noreferrer">${lucideIcon('download', { size: 15 })}<span>${escapeHTML(t('downloadBtn'))}</span></a>`
    : `<button type="button" class="btn btn-disabled btn-sm card-download-btn" disabled>${escapeHTML(t('noReleaseYet'))}</button>`;

  return `
    <article class="app-card ${app.featured ? 'featured-card' : ''}" data-open-id="${escapeHTML(app.id)}" tabindex="0">
      ${showcaseMarkup}
      <div class="app-card-main">
        <div class="app-card-head">
          <div class="app-icon-box">${getIconMarkup(app, (cat && cat.icon) || '📱')}</div>
          <div class="app-title-wrap">
            <div class="app-title-row">
              <h3 class="app-title">${escapeHTML(appTitle)}</h3>
              ${app.featured ? `<span class="featured-marker">${lucideIcon('star', { size: 13, fill: 'currentColor' })}<span>${escapeHTML(t('featuredBadge'))}</span></span>` : ''}
            </div>
            <div class="app-sub">${escapeHTML(categoryName)} · ${escapeHTML(platformLabel(app.platform))}</div>
          </div>
        </div>
        <p class="app-summary">${escapeHTML(desc)}</p>
      </div>

      <div class="app-card-side">
        <div class="app-meta-line">
          <span class="meta-strong tabular">${escapeHTML(versionText)}</span>
          <span class="meta-sep">·</span>
          <span class="tabular">${escapeHTML(sizeText)}</span>
          ${latest?.published_at ? `<span class="meta-sep">·</span><span>${escapeHTML(formatDate(latest.published_at))}</span>` : ''}
        </div>
        <div class="card-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-open-id="${escapeHTML(app.id)}">${escapeHTML(t('detailsBtn'))}</button>
          ${downloadBtnHtml}
        </div>
      </div>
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
  el.featuredGrid.innerHTML = featuredApps.map((app) => createCardHtml(app, true)).join('');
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
        <div class="shelf-row-icon">${getIconMarkup(app, (cat && cat.icon) || '📱')}</div>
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
    const iconHtml = cat.icon
      ? `<span>${escapeHTML(cat.icon)}</span>`
      : lucideIcon('layers', { size: 20 });

    return `
      <button type="button" class="category-showcase-card ${isActive ? 'active' : ''}" data-showcase-cat="${escapeHTML(cat.id)}" data-tone="${tone}">
        <span class="category-showcase-icon">${iconHtml}</span>
        <span class="category-showcase-title">${escapeHTML(localizedName(cat))}</span>
        <span class="category-showcase-count tabular">${count} ${escapeHTML(t('appsUnit'))}</span>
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
      <span class="cat-icon">❖</span>
      <span>${escapeHTML(t('allLabel'))}</span>
      <span class="cat-count tabular">(${allApps.length})</span>
    </button>
  `;

  const catTabsHtml = allCategories.map((cat) => {
    const count = countByCat.get(String(cat.id)) || 0;
    const isActive = String(currentCategory) === String(cat.id);
    return `
      <button type="button" class="category-btn ${isActive ? 'active' : ''}" data-cat="${escapeHTML(cat.id)}" role="tab" aria-selected="${isActive}">
        ${cat.icon ? `<span class="cat-icon">${escapeHTML(cat.icon)}</span>` : ''}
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
          <span>${cat.icon ? `${escapeHTML(cat.icon)} ` : ''}${escapeHTML(localizedName(cat))}</span>
          <span class="tabular">${count}</span>
        </button>
      `;
    }).join('');
    el.categoriesSheetList.innerHTML = sheetAll + sheetCats;
  }

  updatePlatformControlsUI();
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
    el.resultCount.textContent = currentLang === 'en' ? '0 apps' : '0 تطبيق';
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
  el.resultCount.textContent = `${t('showingPrefix')} ${shown.length} ${t('ofWord')} ${list.length} ${t('appsUnit')}`;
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
            <div class="timeline-icon">${getIconMarkup(app, (cat && cat.icon) || '📱')}</div>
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

  if (el.devProfileAvatar) {
    const safeAvatar = sanitizeImageURL(profile.avatar_url);
    const initials = getInitials(displayName);
    if (safeAvatar) {
      el.devProfileAvatar.innerHTML = `<img src="${escapeHTML(safeAvatar)}" alt="${escapeHTML(displayName)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.hidden=true;this.nextElementSibling.hidden=false;"><span hidden>${escapeHTML(initials)}</span>`;
    } else {
      el.devProfileAvatar.textContent = initials;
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
              <span class="dev-project-icon">${getIconMarkup(app, (cat && cat.icon) || '📱')}</span>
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

  const linksObj = profile.social_links && typeof profile.social_links === 'object' ? profile.social_links : {};
  const socialDefs = [
    { key: 'github', label: 'GitHub' },
    { key: 'linkedin', label: 'LinkedIn' },
    { key: 'x', label: 'X' },
    { key: 'telegram', label: 'Telegram' },
    { key: 'website', label: currentLang === 'en' ? 'Website' : 'الموقع الشخصي' }
  ];

  const socialButtons = socialDefs
    .map((item) => {
      const href = safeURL(linksObj[item.key]);
      if (!href) return '';
      return `<a class="social-link-btn" href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer"><span>${escapeHTML(item.label)}</span>${lucideIcon('arrow-up-right', { size: 14 })}</a>`;
    })
    .filter(Boolean);

  if (el.devSocialLinks) el.devSocialLinks.innerHTML = socialButtons.join('');
  if (el.devContactEmptyNote) {
    el.devContactEmptyNote.classList.toggle('hidden', contactBtns.length > 0 || socialButtons.length > 0);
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

  const appObj = getAppByKey(appId);
  const appName = appObj ? localizedName(appObj) : '';

  container.innerHTML = versions.map((v) => {
    const validDownload = safeURL(v.download_url);
    const trackedHref = validDownload ? buildTrackedDownloadUrl(appId, v.id, 'version_history') : '';
    const dateLabel = formatDate(v.published_at || v.created_at) || '—';
    const metaStr = `${dateLabel} · ${formatFileSize(v.file_size_bytes)}${v.min_android_version ? ` · ${v.min_android_version}` : ''}`;

    if (trackedHref) {
      return `
        <a class="version-download-card" data-tracked-download="1" data-app-id="${escapeHTML(appId)}" data-version-id="${escapeHTML(v.id)}" data-download-source="version_history" href="${escapeHTML(trackedHref)}" target="_blank" rel="noopener noreferrer">
          <div class="version-download-main">
            <span class="version-download-icon">${lucideIcon('download', { size: 18 })}</span>
            <div style="min-width:0">
              <div class="version-download-title">
                ${appName ? `${escapeHTML(appName)} · ` : ''}<span class="tabular">v${escapeHTML(v.version)}</span>
                ${v.is_latest ? `<span style="color:var(--blue);font-size:11.5px;font-weight:700;margin-inline-start:6px">${escapeHTML(t('latestTag'))}</span>` : ''}
              </div>
              <div class="version-history-meta tabular">${escapeHTML(metaStr)}</div>
            </div>
          </div>
          <span class="btn btn-primary btn-sm">${escapeHTML(t('downloadBtn'))}</span>
        </a>
      `;
    }

    return `
      <div class="version-history-row">
        <div>
          <strong class="tabular">v${escapeHTML(v.version)}</strong>
          <div class="version-history-meta tabular">${escapeHTML(metaStr)}</div>
        </div>
        <span class="version-history-meta">${escapeHTML(t('noReleaseYet'))}</span>
      </div>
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
      `app_versions?select=id,version,build_number,release_notes,download_url,file_size_bytes,min_android_version,is_latest,is_published,published_at,created_at&app_id=eq.${encodeURIComponent(app.id)}&is_published=eq.true&order=is_latest.desc,build_number.desc,published_at.desc`,
      { timeoutMs: 12000, retries: 1 }
    );
    const list = Array.isArray(rows) ? rows : [];
    versionsCache.set(String(app.id), list);
    if (String(currentModalAppId) === String(app.id)) {
      renderVersionHistoryRows(app.id, list);
      const latest = list[0];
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
  const verText = latest ? `الإصدار v${latest.version}` : '';
  const sizeText = latest?.file_size_bytes ? formatFileSize(latest.file_size_bytes) : '';
  const metaLine = [catLabel, platLabel, verText, sizeText].filter(Boolean).join(' · ');
  return {
    title: `${appTitle} | نظرة عامة وتنزيل — Nasser Apps`,
    shareTitle: `${appTitle} — Nasser Apps`,
    metaLine,
    description: excerpt
      ? `نظرة عامة عن ${appTitle}: ${excerpt}${metaLine ? ` (${metaLine})` : ''}`
      : `نظرة عامة عن ${appTitle} (${metaLine}) — تنزيل مباشر عبر متجر Nasser Apps.`,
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
      showToast('تم نسخ رابط التطبيق مع نظرة عامة مختصرة إلى الحافظة.', 'success');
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
  currentDetailTab = 'overview';
  if (!skipAnalytics) {
    trackAnalyticsVisit('app_details_view', app);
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
        <div class="app-icon-box modal-icon">${getIconMarkup(app, (cat && cat.icon) || '📱')}</div>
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

    <div class="modal-tabs" role="tablist">
      <button type="button" class="modal-tab-btn active" data-detail-tab="overview" role="tab" aria-selected="true">${escapeHTML(t('tabOverview'))}</button>
      <button type="button" class="modal-tab-btn" data-detail-tab="specs" role="tab" aria-selected="false">${escapeHTML(t('tabSpecs'))}</button>
      <button type="button" class="modal-tab-btn" data-detail-tab="versions" role="tab" aria-selected="false">${escapeHTML(t('tabVersions'))}</button>
    </div>

    <div class="modal-tab-panel" data-tab-panel="overview">
      ${screenshots.length ? `
        <section class="modal-section">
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

      <section class="modal-section">
        <h3 class="modal-section-title">${lucideIcon('sparkles', { size: 16 })}<span>نظرة عامة عن التطبيق</span></h3>
        <div class="modal-overview-card">
          <div class="modal-overview-facts">
            <div class="modal-overview-fact"><span>التصنيف</span><strong>${escapeHTML(catLabel)}</strong></div>
            <div class="modal-overview-fact"><span>المنصة</span><strong>${escapeHTML(platLabel)}</strong></div>
            <div class="modal-overview-fact"><span>الإصدار الحالي</span><strong class="tabular">${latest ? `v${escapeHTML(latest.version)}` : escapeHTML(t('noPublishYet'))}</strong></div>
            <div class="modal-overview-fact"><span>الحجم</span><strong class="tabular">${latest ? escapeHTML(formatFileSize(latest.file_size_bytes)) : '—'}</strong></div>
          </div>
          <p class="modal-description">${escapeHTML(app.description || app.short_description || t('noDescFallback'))}</p>
          <div class="modal-overview-actions">
            <span style="font-size:12px;color:var(--muted)">رابط مشاركة مباشر يعرض نظرة عامة تلقائياً عند الإرسال.</span>
            <button type="button" class="btn btn-secondary btn-sm" data-share-app="1">
              ${lucideIcon('share-2', { size: 15 })}
              <span>مشاركة نظرة عامة عن التطبيق</span>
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
                  <span class="related-app-icon">${getIconMarkup(rel, (relCat && relCat.icon) || '📱')}</span>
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

    <div class="modal-tab-panel hidden" data-tab-panel="versions">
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
let lastQuickSearchTrigger = null;

function isRestorableQuickSearchTrigger(element) {
  return (
    element instanceof HTMLElement &&
    element.isConnected &&
    !element.hasAttribute('disabled') &&
    !element.hidden &&
    element.getAttribute('aria-hidden') !== 'true' &&
    element.getClientRects().length > 0
  );
}

function restoreQuickSearchFocus() {
  const preferred = lastQuickSearchTrigger;
  lastQuickSearchTrigger = null;

  const target = isRestorableQuickSearchTrigger(preferred)
    ? preferred
    : el.headerSearchBtn;

  if (isRestorableQuickSearchTrigger(target)) {
    target.focus({ preventScroll: true });
  }
}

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
  const rowsHtml = shown.map((app) => {
    const cat = getCategoryById(app.category_id);
    const catLabel = cat ? localizedName(cat) : t('generalCategory');
    const latest = getLatestVersion(app);
    const verText = latest ? `v${latest.version}` : platformLabel(app.platform);
    return `
      <button type="button" class="quick-result-row" data-quick-app-id="${escapeHTML(app.id)}">
        <span class="quick-result-icon">${getIconMarkup(app, (cat && cat.icon) || '📱')}</span>
        <span class="quick-result-copy">
          <span class="quick-result-title">${escapeHTML(localizedName(app))}</span>
          <span class="quick-result-meta">${escapeHTML(catLabel)} · ${escapeHTML(platformLabel(app.platform))} · <span class="tabular">${escapeHTML(verText)}</span></span>
        </span>
        <span class="quick-result-arrow">${lucideIcon('chevron-left', { size: 17 })}</span>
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

function openQuickSearchDialog(trigger = document.activeElement) {
  if (!el.quickSearchDialog) return;

  const triggerElement =
    trigger instanceof HTMLElement && trigger !== document.body
      ? trigger
      : el.headerSearchBtn;
  lastQuickSearchTrigger = triggerElement || null;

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
    if (!el.quickSearchDialog?.open) return;
    syncQuickSearchViewport();
    el.quickDialogSearchInput?.focus({ preventScroll: true });
  }, 60);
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
    const restore = () => restoreQuickSearchFocus();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(restore);
    } else {
      setTimeout(restore, 0);
    }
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

  setPreferredViewMode(getPreferredViewMode(developerSettings.default_view_mode), false);
  updateStats();
  updateStoreJsonLd();
  renderHeroPanel();
  renderCategories();
  renderApps();
  renderWhatsNewTimeline();
  renderDeveloperProfile();

  if (isCached && payload.savedAt) {
    setCacheStatusNote(`${currentLang === 'en' ? 'Updated' : 'آخر تحديث'} ${formatDate(new Date(payload.savedAt).toISOString())}`);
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
    hydrateStoreState(cached, { isCached: true });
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
    const [categoriesRes, appsRes, devRes, recentVersionsRes] = await Promise.all([
      fetchPublicRest(
        'categories?select=id,name,name_en,slug,icon,sort_order&order=sort_order.asc,name.asc',
        { timeoutMs: 14000, signal: controller.signal, retries: 1 }
      ),
      fetchPublicRest(
        'apps?select=id,category_id,name,name_en,slug,short_description,description,icon_url,screenshots,platform,status,featured,sort_order,created_at,updated_at,app_versions(id,version,build_number,release_notes,download_url,file_size_bytes,min_android_version,is_latest,is_published,published_at)&status=eq.published&app_versions.is_published=eq.true&app_versions.order=is_latest.desc,published_at.desc&app_versions.limit=1&order=featured.desc,sort_order.asc,created_at.desc',
        { timeoutMs: 16000, signal: controller.signal, retries: 1 }
      ),
      fetchPublicRest(
        'developer_settings?select=id,display_name,headline,bio,avatar_url,skills,email,phone,whatsapp,social_links,default_view_mode&limit=1',
        { timeoutMs: 12000, signal: controller.signal, retries: 1 }
      ).catch(() => []),
      fetchPublicRest(
        'app_versions?select=id,app_id,version,build_number,release_notes,download_url,file_size_bytes,min_android_version,is_latest,is_published,published_at,created_at&is_published=eq.true&order=published_at.desc.nullslast,created_at.desc&limit=12',
        { timeoutMs: 12000, signal: controller.signal, retries: 0 }
      ).catch(() => [])
    ]);

    if (seq !== loadSeq) return;

    const freshPayload = {
      categories: Array.isArray(categoriesRes) ? categoriesRes : [],
      apps: Array.isArray(appsRes) ? appsRes : [],
      recentVersions: Array.isArray(recentVersionsRes) ? recentVersionsRes : [],
      developerSettings: Array.isArray(devRes) && devRes[0] ? devRes[0] : null
    };

    writePublicCache(freshPayload);
    setCatalogNotice('', false);
    hydrateStoreState(freshPayload, { isCached: false });

    if (userInitiated) {
      showToast(t('updatedText'), 'success');
    }
  } catch (err) {
    if (seq !== loadSeq || (err && err.kind === 'abort')) return;

    if (cached || allApps.length) {
      setCatalogNotice(
        typeof navigator !== 'undefined' && navigator.onLine === false ? t('offlineNotice') : t('cachedFallbackNotice'),
        true
      );
      if (userInitiated) {
        showToast(t('updateFailText'), 'warning');
      }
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
    if (userInitiated) {
      showToast(err?.message || t('updateFailText'), 'error');
    }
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

  // Theme toggles
  [el.themeToggleBtn, el.drawerThemeBtn, el.footerThemeBtn].forEach((btn) => {
    if (!btn) return;
    btn.addEventListener('click', () => {
      applyTheme(currentTheme === 'dark' ? 'light' : 'dark', true);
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
    el.headerSearchBtn.addEventListener('click', () => {
      openQuickSearchDialog(el.headerSearchBtn);
    });
  }
  if (el.quickSearchCloseBtn) {
    el.quickSearchCloseBtn.addEventListener('click', () => {
      closeQuickSearchDialog({ restoreFocus: true });
    });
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
        closeQuickSearchDialog();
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
        closeQuickSearchDialog({ restoreFocus: false });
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

  if (el.heroQuickSearchForm) {
    el.heroQuickSearchForm.addEventListener('submit', (event) => {
      event.preventDefault();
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
      if (el.appGrid) el.appGrid.classList.add('is-switching');
      setPreferredViewMode(btn.dataset.viewMode, true);
      renderApps();
      requestAnimationFrame(() => {
        setTimeout(() => el.appGrid?.classList.remove('is-switching'), 120);
      });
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

  // Global delegation for opening apps, retries, clearing filters
  document.addEventListener('click', (event) => {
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

  // Keyboard accessibility for card opens & lightbox navigation
  document.addEventListener('keydown', (event) => {
    if (el.lightboxDialog && el.lightboxDialog.open) {
      if (event.key === 'ArrowLeft') openLightbox(lightboxIndex + (currentLang === 'ar' ? 1 : -1));
      if (event.key === 'ArrowRight') openLightbox(lightboxIndex + (currentLang === 'ar' ? -1 : 1));
      if (event.key === 'Escape') closeLightbox();
      return;
    }

    if (el.quickSearchDialog?.open && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeQuickSearchDialog({ restoreFocus: true });
      return;
    }

    const isQuickSearchShortcut =
      (event.ctrlKey || event.metaKey) &&
      !event.altKey &&
      (event.key.toLowerCase() === 'k' || event.code === 'KeyK');

    if (isQuickSearchShortcut) {
      event.preventDefault();
      event.stopPropagation();
      if (el.quickSearchDialog?.open) {
        closeQuickSearchDialog({ restoreFocus: true });
      } else {
        openQuickSearchDialog(document.activeElement);
      }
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
  applyTheme(getInitialTheme(), false);
  applyLanguage(getInitialLang(), { persist: false, rerender: false });
  bindEvents();
  renderDeveloperProfile();
  renderHeroPanel();
  trackAnalyticsVisit('page_view');
  loadStoreData({ userInitiated: false }).then(() => {
    loadPopularAnalytics();
  });
}

bootStore();
