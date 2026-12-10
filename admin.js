import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY } from './supabase-client.js';

const MAX_APK_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB (Supabase standard plan/object limit)
const ALLOWED_PLATFORMS = ['android', 'web', 'ios', 'windows', 'other'];
const PLATFORM_LABELS = {
  android: 'Android',
  web: 'Web',
  ios: 'iOS',
  windows: 'Windows',
  other: 'أخرى'
};

let authCheckSeq = 0;
let dataLoadSeq = 0;
let isForcingSignOut = false;

const state = {
  session: null,
  profile: null,
  categories: [],
  apps: [],
  versions: [],
  activeTab: 'apps',
  selectedVersionAppId: '',
  confirmResolver: null,
  isUploading: false
};

const els = {
  authGate: document.getElementById('authGate'),
  accessDeniedView: document.getElementById('accessDeniedView'),
  adminShell: document.getElementById('adminShell'),
  adminBadge: document.getElementById('adminBadge'),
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

  statTotalApps: document.getElementById('statTotalApps'),
  statPublishedApps: document.getElementById('statPublishedApps'),
  statDraftArchivedApps: document.getElementById('statDraftArchivedApps'),
  statCategories: document.getElementById('statCategories'),
  statPublishedVersions: document.getElementById('statPublishedVersions'),
  statDraftVersions: document.getElementById('statDraftVersions'),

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
  appShortDesc: document.getElementById('appShortDesc'),
  appDesc: document.getElementById('appDesc'),
  appScreenshots: document.getElementById('appScreenshots'),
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

  versionForm: document.getElementById('versionForm'),
  versionEditId: document.getElementById('versionEditId'),
  versionFormTitle: document.getElementById('versionFormTitle'),
  verCancelEditBtn: document.getElementById('verCancelEditBtn'),
  verAppId: document.getElementById('verAppId'),
  verNumber: document.getElementById('verNumber'),
  verBuildNumber: document.getElementById('verBuildNumber'),
  verMinAndroid: document.getElementById('verMinAndroid'),
  verFileSize: document.getElementById('verFileSize'),
  verDownloadUrl: document.getElementById('verDownloadUrl'),
  verReleaseNotes: document.getElementById('verReleaseNotes'),
  verSaveBtn: document.getElementById('verSaveBtn'),
  versionAppSelect: document.getElementById('versionAppSelect'),
  versionsListContainer: document.getElementById('versionsListContainer'),
  versionsCountBadge: document.getElementById('versionsCountBadge'),

  apkFileInput: document.getElementById('apkFileInput'),
  apkUploadBtn: document.getElementById('apkUploadBtn'),
  apkFileInfo: document.getElementById('apkFileInfo'),
  apkProgressWrap: document.getElementById('apkProgressWrap'),
  apkProgressBar: document.getElementById('apkProgressBar'),
  apkProgressText: document.getElementById('apkProgressText'),
  apkUploadStatus: document.getElementById('apkUploadStatus'),

  confirmDialog: document.getElementById('confirmDialog'),
  confirmTitle: document.getElementById('confirmTitle'),
  confirmMessage: document.getElementById('confirmMessage'),
  confirmOkBtn: document.getElementById('confirmOkBtn'),
  confirmCancelBtn: document.getElementById('confirmCancelBtn')
};

document.getElementById('year').textContent = new Date().getFullYear();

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

function showAlert(el, message, type = 'info') {
  if (!message) {
    el.className = 'alert hidden';
    el.textContent = '';
    return;
  }
  el.className = `alert alert-${type}`;
  el.textContent = message;
}

function showGlobalAlert(message, type = 'info') {
  showAlert(els.globalAlert, message, type);
  if (message) {
    els.globalAlert.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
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

function clearAdminState() {
  state.profile = null;
  state.categories = [];
  state.apps = [];
  state.versions = [];
  state.selectedVersionAppId = '';
  els.appsListContainer.innerHTML = '';
  els.categoriesListContainer.innerHTML = '';
  els.versionsListContainer.innerHTML = '';
  showGlobalAlert('');
}

function showView(viewName) {
  els.authGate.classList.toggle('hidden', viewName !== 'auth');
  els.accessDeniedView.classList.toggle('hidden', viewName !== 'denied');
  els.adminShell.classList.toggle('hidden', viewName !== 'admin');

  const showAdminHeaderControls = viewName === 'admin';
  els.adminBadge.classList.toggle('hidden', !showAdminHeaderControls);
  els.signOutBtn.classList.toggle('hidden', !showAdminHeaderControls);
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

  // Discard stale verification result if a newer auth event occurred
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
  els.adminBadge.textContent = profile.display_name || session.user.email || 'مدير النظام';
  showView('admin');
  await loadAllAdminData(currentAuthSeq);
}

async function loadAllAdminData(expectedAuthSeq = authCheckSeq) {
  const currentDataSeq = ++dataLoadSeq;

  try {
    const [catRes, appRes, verRes] = await Promise.all([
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
        .order('created_at', { ascending: false })
    ]);

    // Ignore stale responses if auth state or a newer load superseded this request
    if (expectedAuthSeq !== authCheckSeq || currentDataSeq !== dataLoadSeq) {
      return;
    }
    if (!state.session || !state.profile || state.profile.role !== 'admin') {
      return;
    }

    if (catRes.error) throw catRes.error;
    if (appRes.error) throw appRes.error;
    if (verRes.error) throw verRes.error;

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
  } catch (err) {
    if (expectedAuthSeq !== authCheckSeq || currentDataSeq !== dataLoadSeq) {
      return;
    }
    console.error('Admin data load failed:', err);
    showGlobalAlert(`تعذر تحميل بيانات الإدارة: ${err.message || 'خطأ غير معروف'}`, 'error');
  }
}

function renderAll() {
  renderStats();
  renderCategorySelects();
  renderCategoriesList();
  renderAppsList();
  renderVersionAppSelects();
  renderVersionsList();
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

  els.appsCountBadge.textContent = String(filtered.length);

  if (!filtered.length) {
    els.appsListContainer.innerHTML = '<div class="empty-box">لا توجد تطبيقات مطابقة.</div>';
    return;
  }

  const statusLabels = {
    published: { text: 'منشور', cls: 'badge-published' },
    draft: { text: 'مسودة', cls: 'badge-draft' },
    archived: { text: 'مؤرشف', cls: 'badge-archived' }
  };

  els.appsListContainer.innerHTML = filtered
    .map((a) => {
      const cat = catMap.get(String(a.category_id));
      const st = statusLabels[a.status] || { text: a.status, cls: '' };
      const iconHref = safeURL(a.icon_url);
      const appVersionsCount = state.versions.filter((v) => String(v.app_id) === String(a.id)).length;
      const latestVer = state.versions.find(
        (v) => String(v.app_id) === String(a.id) && v.is_published === true && v.is_latest === true
      );

      return `
        <article class="item-row">
          <div class="item-main">
            <div class="item-icon">
              ${
                iconHref
                  ? `<img src="${escapeHTML(iconHref)}" alt="${escapeHTML(a.name)}">`
                  : escapeHTML((cat && cat.icon) || '📱')
              }
            </div>
            <div>
              <div class="item-title">${escapeHTML(a.name)} ${a.featured ? '⭐' : ''}</div>
              <div class="item-sub">${escapeHTML([a.name_en, a.slug, cat ? cat.name : ''].filter(Boolean).join(' · '))}</div>
              <div class="item-meta">
                <span class="badge ${st.cls}">${escapeHTML(st.text)}</span>
                <span class="badge">${escapeHTML(PLATFORM_LABELS[String(a.platform || '').toLowerCase()] || a.platform || 'Android')}</span>
                <span class="badge">الترتيب: ${escapeHTML(a.sort_order ?? 0)}</span>
                <span class="badge">الإصدارات: ${appVersionsCount}</span>
                ${latestVer ? `<span class="badge badge-latest">الأحدث: ${escapeHTML(latestVer.version)}</span>` : ''}
              </div>
            </div>
          </div>
          <div class="item-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-app-edit="${escapeHTML(a.id)}">تعديل</button>
            <button type="button" class="btn btn-secondary btn-sm" data-app-versions="${escapeHTML(a.id)}">الإصدارات</button>
            ${
              a.status !== 'published'
                ? `<button type="button" class="btn btn-success btn-sm" data-app-status="published" data-app-id="${escapeHTML(a.id)}">نشر</button>`
                : `<button type="button" class="btn btn-secondary btn-sm" data-app-status="archived" data-app-id="${escapeHTML(a.id)}">أرشفة</button>`
            }
            <button type="button" class="btn btn-danger btn-sm" data-app-delete="${escapeHTML(a.id)}">حذف</button>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderCategoriesList() {
  els.categoriesCountBadge.textContent = String(state.categories.length);

  if (!state.categories.length) {
    els.categoriesListContainer.innerHTML = '<div class="empty-box">لا توجد تصنيفات مضافة بعد.</div>';
    return;
  }

  els.categoriesListContainer.innerHTML = state.categories
    .map((c) => {
      const linkedApps = state.apps.filter((a) => String(a.category_id) === String(c.id)).length;
      return `
        <article class="item-row">
          <div class="item-main">
            <div class="item-icon">${escapeHTML(c.icon || '📁')}</div>
            <div>
              <div class="item-title">${escapeHTML(c.name)}</div>
              <div class="item-sub">${escapeHTML([c.name_en, c.slug].filter(Boolean).join(' · '))}</div>
              ${c.description ? `<div class="item-sub" style="margin-top:4px">${escapeHTML(c.description)}</div>` : ''}
              <div class="item-meta">
                <span class="badge">الترتيب: ${escapeHTML(c.sort_order ?? 0)}</span>
                <span class="badge">التطبيقات المرتبطة: ${linkedApps}</span>
              </div>
            </div>
          </div>
          <div class="item-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-cat-move="-1" data-cat-id="${escapeHTML(c.id)}" title="تقديم">↑</button>
            <button type="button" class="btn btn-secondary btn-sm" data-cat-move="1" data-cat-id="${escapeHTML(c.id)}" title="تأخير">↓</button>
            <button type="button" class="btn btn-secondary btn-sm" data-cat-edit="${escapeHTML(c.id)}">تعديل</button>
            <button type="button" class="btn btn-danger btn-sm" data-cat-delete="${escapeHTML(c.id)}">حذف</button>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderVersionAppSelects() {
  if (!state.apps.length) {
    els.verAppId.innerHTML = '<option value="">لا توجد تطبيقات</option>';
    els.versionAppSelect.innerHTML = '<option value="">لا توجد تطبيقات</option>';
    return;
  }

  const optionsHtml = state.apps
    .map((a) => `<option value="${escapeHTML(a.id)}">${escapeHTML(a.name)} (${escapeHTML(a.slug)})</option>`)
    .join('');

  els.verAppId.innerHTML = optionsHtml;
  els.versionAppSelect.innerHTML = optionsHtml;

  if (state.selectedVersionAppId && state.apps.some((a) => String(a.id) === String(state.selectedVersionAppId))) {
    els.versionAppSelect.value = state.selectedVersionAppId;
    if (!els.versionEditId.value) {
      els.verAppId.value = state.selectedVersionAppId;
    }
  }
}

function renderVersionsList() {
  const appId = els.versionAppSelect.value || state.selectedVersionAppId;
  const filtered = state.versions.filter((v) => String(v.app_id) === String(appId));

  els.versionsCountBadge.textContent = String(filtered.length);

  if (!appId || !state.apps.length) {
    els.versionsListContainer.innerHTML = '<div class="empty-box">أضف تطبيقاً أولاً لإدارة إصداراته.</div>';
    return;
  }

  if (!filtered.length) {
    els.versionsListContainer.innerHTML = '<div class="empty-box">لا توجد إصدارات مسجلة لهذا التطبيق.</div>';
    return;
  }

  els.versionsListContainer.innerHTML = filtered
    .map((v) => {
      const dlHref = safeURL(v.download_url);
      return `
        <article class="item-row">
          <div class="item-main">
            <div class="item-icon">📦</div>
            <div>
              <div class="item-title">الإصدار ${escapeHTML(v.version)}</div>
              <div class="item-sub">${escapeHTML(v.release_notes || 'بدون ملاحظات إصدار')}</div>
              <div class="item-meta">
                <span class="badge ${v.is_published ? 'badge-published' : 'badge-draft'}">
                  ${v.is_published ? 'منشور' : 'مسودة'}
                </span>
                ${v.is_latest ? '<span class="badge badge-latest">الأحدث (is_latest)</span>' : ''}
                ${v.build_number ? `<span class="badge">Build: ${escapeHTML(v.build_number)}</span>` : ''}
                ${v.min_android_version ? `<span class="badge">Android: ${escapeHTML(v.min_android_version)}</span>` : ''}
                <span class="badge">الحجم: ${escapeHTML(formatFileSize(v.file_size_bytes))}</span>
              </div>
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
  if (state.selectedVersionAppId) {
    els.verAppId.value = state.selectedVersionAppId;
  }
  els.apkProgressWrap.classList.add('hidden');
  els.apkProgressBar.style.width = '0%';
  els.apkProgressText.textContent = '0%';
  showAlert(els.apkUploadStatus, '');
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

// Tabs switching
document.querySelector('.tabs').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-tab]');
  if (!btn) return;
  const tab = btn.getAttribute('data-tab');
  state.activeTab = tab;
  document.querySelectorAll('.tab-btn').forEach((b) => {
    b.classList.toggle('active', b.getAttribute('data-tab') === tab);
  });
  document.querySelectorAll('.tab-panel').forEach((p) => {
    p.classList.toggle('hidden', p.id !== `tab-${tab}`);
  });
});

// Login / Logout
els.loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  showAlert(els.loginMessage, '');
  els.loginSubmitBtn.disabled = true;
  els.loginSubmitBtn.textContent = 'جاري التحقق...';

  try {
    const { error } = await supabase.auth.signInWithPassword({
      email: els.loginEmail.value.trim(),
      password: els.loginPassword.value
    });

    if (error) {
      throw error;
    }
    // Session verification and dashboard boot are handled once via onAuthStateChange('SIGNED_IN')
  } catch (err) {
    showAlert(els.loginMessage, `فشل تسجيل الدخول: ${err.message || 'تحقق من البيانات'}`, 'error');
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

// Auto-slug helpers
els.appNameEn.addEventListener('input', () => {
  if (!els.appEditId.value && !els.appSlug.dataset.manual) {
    els.appSlug.value = slugify(els.appNameEn.value);
  }
});
els.appSlug.addEventListener('input', () => {
  els.appSlug.dataset.manual = els.appSlug.value.trim() ? '1' : '';
});

els.catNameEn.addEventListener('input', () => {
  if (!els.categoryEditId.value && !els.catSlug.dataset.manual) {
    els.catSlug.value = slugify(els.catNameEn.value);
  }
});
els.catSlug.addEventListener('input', () => {
  els.catSlug.dataset.manual = els.catSlug.value.trim() ? '1' : '';
});

// App Form Submit
els.appForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!state.categories.length) {
    showGlobalAlert('يرجى إضافة تصنيف واحد على الأقل قبل إضافة تطبيق.', 'warning');
    return;
  }

  els.appSaveBtn.disabled = true;
  try {
    const iconUrl = els.appIconUrl.value.trim();
    if (iconUrl && !safeURL(iconUrl)) {
      throw new Error('رابط الأيقونة يجب أن يبدأ بـ https:// أو http://');
    }

    const screenshots = parseScreenshotsInput(els.appScreenshots.value);
    const slugValue = slugify(els.appSlug.value);
    if (!slugValue) {
      throw new Error('المعرف اللطيف (Slug) غير صالح. استخدم حروفاً إنجليزية وأرقاماً وشرطات فقط.');
    }

    const platformValue = String(els.appPlatform.value || '').trim().toLowerCase();
    if (!ALLOWED_PLATFORMS.includes(platformValue)) {
      throw new Error('قيمة المنصة غير صالحة.');
    }

    const payload = {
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

    const editId = els.appEditId.value;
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

// Apps List Actions
els.appsListContainer.addEventListener('click', async (e) => {
  const editBtn = e.target.closest('[data-app-edit]');
  if (editBtn) {
    const id = editBtn.getAttribute('data-app-edit');
    const app = state.apps.find((a) => String(a.id) === String(id));
    if (!app) return;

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
    els.appScreenshots.value = Array.isArray(app.screenshots) ? app.screenshots.join('\n') : (app.screenshots || '');
    els.appFeatured.checked = Boolean(app.featured);
    els.appFormTitle.textContent = `تعديل: ${app.name}`;
    els.appSaveBtn.textContent = 'تحديث التطبيق';
    els.appCancelEditBtn.classList.remove('hidden');
    els.appForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return;
  }

  const versionsBtn = e.target.closest('[data-app-versions]');
  if (versionsBtn) {
    const id = versionsBtn.getAttribute('data-app-versions');
    state.selectedVersionAppId = String(id);
    els.versionAppSelect.value = String(id);
    els.verAppId.value = String(id);
    renderVersionsList();
    document.querySelector('[data-tab="versions"]').click();
    return;
  }

  const statusBtn = e.target.closest('[data-app-status]');
  if (statusBtn) {
    const id = statusBtn.getAttribute('data-app-id');
    const nextStatus = statusBtn.getAttribute('data-app-status');
    const app = state.apps.find((a) => String(a.id) === String(id));
    if (!app) return;

    const actionWord = nextStatus === 'published' ? 'نشر' : 'أرشفة';
    const confirmed = await confirmAction(
      `${actionWord} التطبيق`,
      `هل تريد ${actionWord} تطبيق "${app.name}"؟`,
      actionWord
    );
    if (!confirmed) return;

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
    }
    return;
  }

  const deleteBtn = e.target.closest('[data-app-delete]');
  if (deleteBtn) {
    const id = deleteBtn.getAttribute('data-app-delete');
    const app = state.apps.find((a) => String(a.id) === String(id));
    if (!app) return;

    const linkedVersions = state.versions.filter((v) => String(v.app_id) === String(id)).length;
    const extraNote = linkedVersions > 0
      ? ` تنبيه: يوجد ${linkedVersions} إصدار مرتبط بهذا التطبيق (قد يمنع قيد قاعدة البيانات الحذف قبل حذف الإصدارات، ولن يتم حذف ملفات APK من Storage تلقائياً).`
      : ' لن يتم حذف أي ملفات APK من Storage تلقائياً.';

    const confirmed = await confirmAction(
      'تأكيد حذف التطبيق',
      `هل أنت متأكد من حذف تطبيق "${app.name}"؟${extraNote}`,
      'حذف نهائي',
      true
    );
    if (!confirmed) return;

    try {
      const { error } = await supabase.from('apps').delete().eq('id', id);
      if (error) throw error;
      if (els.appEditId.value === String(id)) resetAppForm();
      showGlobalAlert(`تم حذف تطبيق "${app.name}".`, 'success');
      await loadAllAdminData();
    } catch (err) {
      showGlobalAlert(`تعذر حذف التطبيق: ${err.message}`, 'error');
    }
  }
});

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
    els.catIcon.value = cat.icon || '';
    els.catSortOrder.value = String(cat.sort_order ?? 0);
    els.catDesc.value = cat.description || '';
    els.categoryFormTitle.textContent = `تعديل: ${cat.name}`;
    els.catSaveBtn.textContent = 'تحديث التصنيف';
    els.catCancelEditBtn.classList.remove('hidden');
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

    try {
      const { error } = await supabase.from('categories').delete().eq('id', id);
      if (error) throw error;
      if (els.categoryEditId.value === String(id)) resetCategoryForm();
      showGlobalAlert(`تم حذف التصنيف "${cat.name}".`, 'success');
      await loadAllAdminData();
    } catch (err) {
      showGlobalAlert(`تعذر حذف التصنيف: ${err.message}`, 'error');
    }
  }
});

// Version App Selector
els.versionAppSelect.addEventListener('change', () => {
  state.selectedVersionAppId = els.versionAppSelect.value;
  if (!els.versionEditId.value) {
    els.verAppId.value = state.selectedVersionAppId;
  }
  renderVersionsList();
});

// APK File Selection & Upload to Bucket `apks`
els.apkFileInput.addEventListener('change', () => {
  showAlert(els.apkUploadStatus, '');
  const file = els.apkFileInput.files && els.apkFileInput.files[0];
  if (!file) {
    els.apkFileInfo.textContent = 'الحد الأقصى للرفع حالياً: 50 MB (ملفات .apk فقط — تنبيه: فحص الامتداد يتحقق من اسم الملف فقط ولا يضمن سلامة محتواه).';
    return;
  }

  if (!file.name.toLowerCase().endsWith('.apk')) {
    showAlert(els.apkUploadStatus, 'يرجى اختيار ملف بصيغة .apk فقط.', 'error');
    els.apkFileInput.value = '';
    return;
  }

  if (file.size > MAX_APK_SIZE_BYTES) {
    showAlert(
      els.apkUploadStatus,
      `حجم الملف (${formatFileSize(file.size)}) يتجاوز الحد الأقصى المسموح به حالياً (${formatFileSize(MAX_APK_SIZE_BYTES)}). يرجى تقليص حجم الملف أو ترقية حد التخزين.`,
      'error'
    );
    els.apkFileInput.value = '';
    return;
  }

  els.apkFileInfo.textContent = `الملف المختار: ${file.name} (${formatFileSize(file.size)})`;
  els.verFileSize.value = String(file.size);
});

function uploadApkWithProgress(objectPath, file, accessToken) {
  return new Promise((resolve, reject) => {
    const encodedPath = objectPath
      .split('/')
      .map((part) => encodeURIComponent(part))
      .join('/');

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${SUPABASE_URL}/storage/v1/object/apks/${encodedPath}`, true);
    xhr.setRequestHeader('apikey', SUPABASE_ANON_KEY);
    xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.setRequestHeader('Content-Type', 'application/vnd.android.package-archive');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
        els.apkProgressBar.style.width = `${pct}%`;
        els.apkProgressText.textContent = `جاري الرفع: ${pct}% (${formatFileSize(event.loaded)} / ${formatFileSize(event.total)})`;
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
        return;
      }
      let msg = `فشل الرفع (HTTP ${xhr.status})`;
      try {
        const parsed = JSON.parse(xhr.responseText);
        if (parsed && (parsed.message || parsed.error)) {
          msg = parsed.message || parsed.error;
        }
      } catch {
        // ignore JSON parse error
      }
      if (xhr.status === 413) {
        msg = 'حجم الملف يتجاوز حد التخزين المسموح به في الخادم (413 Payload Too Large).';
      }
      reject(new Error(msg));
    };

    xhr.onerror = () => reject(new Error('انقطع الاتصال بالشبكة أثناء رفع ملف APK.'));
    xhr.onabort = () => reject(new Error('تم إلغاء عملية الرفع.'));
    xhr.send(file);
  });
}

els.apkUploadBtn.addEventListener('click', async () => {
  if (state.isUploading) return;
  showAlert(els.apkUploadStatus, '');

  const file = els.apkFileInput.files && els.apkFileInput.files[0];
  if (!file) {
    showAlert(els.apkUploadStatus, 'اختر ملف APK أولاً قبل بدء الرفع.', 'warning');
    return;
  }
  if (!file.name.toLowerCase().endsWith('.apk')) {
    showAlert(els.apkUploadStatus, 'الملف المختار يجب أن يكون بصيغة .apk.', 'error');
    return;
  }
  if (file.size > MAX_APK_SIZE_BYTES) {
    showAlert(
      els.apkUploadStatus,
      `حجم الملف (${formatFileSize(file.size)}) يتجاوز الحد الأقصى الحالي (${formatFileSize(MAX_APK_SIZE_BYTES)}).`,
      'error'
    );
    return;
  }

  const app = state.apps.find((a) => String(a.id) === String(els.verAppId.value));
  if (!app) {
    showAlert(els.apkUploadStatus, 'اختر التطبيق المرتبط بهذا الإصدار أولاً.', 'warning');
    return;
  }

  const versionStr = slugify(els.verNumber.value) || 'release';
  const appSlug = slugify(app.slug) || String(app.id);
  const safeName = sanitizeFileName(file.name);
  const objectPath = `${appSlug}/${versionStr}/${Date.now()}_${safeName}`;

  state.isUploading = true;
  els.apkUploadBtn.disabled = true;
  els.verSaveBtn.disabled = true;
  els.apkProgressWrap.classList.remove('hidden');
  els.apkProgressBar.style.width = '0%';
  els.apkProgressText.textContent = 'جاري تهيئة الرفع...';

  try {
    const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
    if (sessionErr || !sessionData || !sessionData.session) {
      throw new Error('انتهت جلسة المدير. يرجى تسجيل الدخول مجدداً.');
    }

    await uploadApkWithProgress(objectPath, file, sessionData.session.access_token);

    const { data: pubData } = supabase.storage.from('apks').getPublicUrl(objectPath);
    if (!pubData || !pubData.publicUrl) {
      throw new Error('تم الرفع لكن تعذر إنشاء الرابط العام للملف.');
    }

    els.verDownloadUrl.value = pubData.publicUrl;
    els.verFileSize.value = String(file.size);
    els.apkProgressBar.style.width = '100%';
    els.apkProgressText.textContent = 'اكتمل الرفع بنسبة 100%';
    showAlert(els.apkUploadStatus, 'تم رفع ملف APK بنجاح وتعبئة رابط التنزيل العام.', 'success');
  } catch (err) {
    showAlert(els.apkUploadStatus, `خطأ أثناء الرفع: ${err.message}`, 'error');
  } finally {
    state.isUploading = false;
    els.apkUploadBtn.disabled = false;
    els.verSaveBtn.disabled = false;
  }
});

// Version Form Submit (Always saves new versions as unpublished draft)
els.versionForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!els.verAppId.value) {
    showGlobalAlert('اختر التطبيق أولاً.', 'warning');
    return;
  }

  els.verSaveBtn.disabled = true;
  try {
    const downloadUrl = safeURL(els.verDownloadUrl.value);
    if (!downloadUrl) {
      throw new Error('رابط التنزيل غير صالح. ارفع ملف APK أو أدخل رابط https:// صحيح.');
    }

    const buildNumRaw = els.verBuildNumber.value.trim();
    const fileSizeRaw = els.verFileSize.value.trim();
    const editId = els.versionEditId.value;

    const payload = {
      app_id: els.verAppId.value,
      version: els.verNumber.value.trim(),
      build_number: buildNumRaw ? Number(buildNumRaw) : null,
      min_android_version: els.verMinAndroid.value.trim() || null,
      file_size_bytes: fileSizeRaw ? Number(fileSizeRaw) : null,
      download_url: downloadUrl,
      release_notes: els.verReleaseNotes.value.trim() || null
    };

    if (editId) {
      const { error } = await supabase.from('app_versions').update(payload).eq('id', editId);
      if (error) throw error;
      showGlobalAlert('تم تحديث بيانات الإصدار بنجاح.', 'success');
    } else {
      // Never auto-publish on creation; admin must explicitly confirm publishing via RPC.
      const insertPayload = {
        ...payload,
        is_published: false,
        is_latest: false
      };
      const { error } = await supabase.from('app_versions').insert(insertPayload);
      if (error) throw error;
      showGlobalAlert('تم حفظ الإصدار الجديد كمسودة. يمكنك نشره وتعيينه كأحدث إصدار بعد المراجعة.', 'success');
    }

    state.selectedVersionAppId = String(els.verAppId.value);
    resetVersionForm();
    await loadAllAdminData();
  } catch (err) {
    showGlobalAlert(`تعذر حفظ الإصدار: ${err.message}`, 'error');
  } finally {
    els.verSaveBtn.disabled = false;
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

    try {
      const { error } = await supabase.from('app_versions').delete().eq('id', id);
      if (error) throw error;
      if (els.versionEditId.value === String(id)) resetVersionForm();
      showGlobalAlert(`تم حذف سجل الإصدار "${ver.version}".`, 'success');
      await loadAllAdminData();
    } catch (err) {
      showGlobalAlert(`تعذر حذف الإصدار: ${err.message}`, 'error');
    }
  }
});

// Initialize Auth State cleanly without duplicate boot calls or stale race conditions
const { data: initialAuth } = await supabase.auth.getSession();
await verifyAdminAndBoot(initialAuth ? initialAuth.session : null);

supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'INITIAL_SESSION') {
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

  verifyAdminAndBoot(session);
});
