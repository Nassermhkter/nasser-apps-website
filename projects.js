import { fetchPublicRest } from './supabase-public.js?v=20261218-2';
import { hydrateLucideIcons, lucideIcon } from './icons.js?v=20261218-3';
import { applyPlatformDesignToElement, normalizePlatformSettings, readCachedPlatformSettings } from './platform-theme.js?v=20261218-5';

const $ = (id) => document.getElementById(id);
const cachedSettings = readCachedPlatformSettings();
const state = { projects: [], category: 'all', query: '', sort: 'featured', view: (localStorage.getItem('nasser_projects_view_v1') === 'list' ? 'list' : 'grid'), lang: localStorage.getItem('nasser_apps_lang_v1') || 'ar', allowThemeSwitch: cachedSettings?.theme?.allowPublicThemeSwitch !== false, platformSettings: cachedSettings, loading: false, lastSync: 0 };
const escapeHTML = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeHttp = (value) => { try { const u = new URL(String(value || '')); return ['http:','https:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } };
const imageMarkup = (url, alt, cls='') => { const src=safeHttp(url); return src ? `<img class="${cls}" src="${escapeHTML(src)}" alt="${escapeHTML(alt)}" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : `<span class="project-placeholder">${lucideIcon('code-xml',{size:26})}</span>`; };

function applyProjectBranding(settings){const branding=settings?.branding||{};const logo=safeHttp(branding.logoUrl||'');document.querySelectorAll('[data-platform-brand-mark]').forEach(node=>{if(!node.dataset.defaultBrandMarkup)node.dataset.defaultBrandMarkup=node.innerHTML;if(logo){let img=node.querySelector('img');if(!img){img=document.createElement('img');node.replaceChildren(img);}img.src=logo;img.alt=branding.logoAlt||'Nasser Apps';img.decoding='async';img.loading='eager';img.onerror=()=>{node.innerHTML=node.dataset.defaultBrandMarkup;};}else node.innerHTML=node.dataset.defaultBrandMarkup;});}
function updateProjectThemeControls(){const dark=document.documentElement.getAttribute('data-theme')==='dark';const icon=dark?'sun':'moon';const label=dark?'التبديل إلى الوضع النهاري':'التبديل إلى الوضع الليلي';for(const id of ['themeToggleIcon','drawerThemeIcon'])$(id)?.setAttribute('data-lucide-icon',icon);for(const id of ['themeToggleBtn','drawerThemeBtn']){const b=$(id);if(b){b.setAttribute('aria-label',label);b.title=label;}}for(const id of ['drawerThemeLabel']){const el=$(id);if(el)el.textContent=dark?'الوضع النهاري':'الوضع الليلي';}const meta=document.querySelector('meta[name="theme-color"]');if(meta){const palette=state.platformSettings?.theme?.[dark?'dark':'light'];meta.content=state.platformSettings?.theme?.customizeColors&&palette?.background?palette.background:(dark?'#07090D':'#F8F9FB');}for(const id of ['themeToggleIcon','drawerThemeIcon']){const node=$(id);if(node)hydrateLucideIcons(node);}}
function toggleProjectTheme(){if(!state.allowThemeSwitch)return;const next=document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark';document.documentElement.setAttribute('data-theme',next);localStorage.setItem('nasser_apps_theme_v1',next);if(state.platformSettings)applyPlatformDesignToElement(document.documentElement,state.platformSettings,next,{lang:state.lang,doc:document});updateProjectThemeControls();}

function projectCard(project, featured=false) {
  const title = state.lang === 'en' && project.name_en ? project.name_en : project.name;
  const desc = state.lang === 'en' && project.short_description_en ? project.short_description_en : project.short_description;
  const tech = Array.isArray(project.technologies) ? project.technologies.slice(0,4) : [];
  const website = safeHttp(project.website_url), github = safeHttp(project.github_url);
  return `<article class="project-card ${featured?'is-featured':''}">
    <div class="project-card-cover">${imageMarkup(project.cover_url || project.logo_url,title,'project-cover-img')}</div>
    <div class="project-card-body">
      <div class="project-card-heading"><span class="project-card-logo">${imageMarkup(project.logo_url,title)}</span><div class="project-card-title"><h3>${escapeHTML(title)}</h3><span>${escapeHTML(project.category || 'مشروع برمجي')}</span></div>${project.featured?'<span class="project-featured-tag">مميز</span>':''}</div>
      <p>${escapeHTML(desc || '')}</p>
      <div class="project-tech-list">${tech.map(t=>`<span>${escapeHTML(t)}</span>`).join('')}</div>
      <div class="project-license"><span>${lucideIcon('scale',{size:13})}</span>${escapeHTML(project.license || 'ترخيص غير محدد')}</div>
      <div class="project-card-actions">${website?`<a class="btn btn-primary btn-sm" href="${escapeHTML(website)}" target="_blank" rel="noopener noreferrer">${lucideIcon('external-link',{size:14})} معاينة المشروع</a>`:''}${github?`<a class="btn btn-secondary btn-sm" href="${escapeHTML(github)}" target="_blank" rel="noopener noreferrer">${lucideIcon('github',{size:14})} GitHub</a>`:''}</div>
      <button type="button" class="project-details-toggle" data-project-details="${escapeHTML(project.id)}">تفاصيل وشروط الاستخدام</button>
      <div class="project-details hidden" id="projectDetails-${escapeHTML(project.id)}"><p>${escapeHTML(project.description || '')}</p>${project.install_guide?`<h4>دليل التشغيل</h4><p>${escapeHTML(project.install_guide)}</p>`:''}${project.license_url?`<a href="${escapeHTML(safeHttp(project.license_url))}" target="_blank" rel="noopener noreferrer">نص الترخيص الكامل</a>`:''}</div>
    </div>
  </article>`;
}

function filteredProjects() {
  let rows=[...state.projects];
  if(state.category!=='all') rows=rows.filter(p=>String(p.category||'')===state.category);
  if(state.query){const q=state.query.toLowerCase();rows=rows.filter(p=>[p.name,p.name_en,p.short_description,p.description,p.category,...(p.technologies||[])].join(' ').toLowerCase().includes(q));}
  if(state.sort==='newest') rows.sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
  else if(state.sort==='name') rows.sort((a,b)=>String(a.name).localeCompare(String(b.name)));
  else rows.sort((a,b)=>Number(b.featured)-Number(a.featured)||(a.sort_order||0)-(b.sort_order||0));
  return rows;
}

function render() {
  const featured=state.projects.filter(p=>p.featured).sort((a,b)=>(a.sort_order||0)-(b.sort_order||0));
  $('featuredProjectsGrid').innerHTML=featured.length?featured.map(p=>projectCard(p,true)).join(''):'<div class="project-empty-inline">ستظهر هنا المشاريع التي يحددها الأدمن كمميزة.</div>';
  const categories=[...new Set(state.projects.map(p=>String(p.category||'').trim()).filter(Boolean))].sort();
  const categoryButtons=[{name:'الكل',value:'all'},...categories.map(c=>({name:c,value:c}))].map(c=>`<button class="project-category-chip ${state.category===c.value?'active':''}" type="button" data-project-category="${escapeHTML(c.value)}">${lucideIcon('layers',{size:14})}<span>${escapeHTML(c.name)}</span></button>`).join('');
  $('projectCategoryList').innerHTML=categoryButtons;
  $('heroCategoryFilters').innerHTML=categoryButtons;
  const rows=filteredProjects();
  const libraryGrid=$('projectLibraryGrid');
  libraryGrid.classList.toggle('is-list-view',state.view==='list');
  libraryGrid.dataset.view=state.view;
  $('projectViewGridBtn')?.classList.toggle('active',state.view==='grid');
  $('projectViewListBtn')?.classList.toggle('active',state.view==='list');
  $('projectViewGridBtn')?.setAttribute('aria-pressed',String(state.view==='grid'));
  $('projectViewListBtn')?.setAttribute('aria-pressed',String(state.view==='list'));
  $('projectLibraryGrid').innerHTML=rows.map(p=>projectCard(p)).join('');
  $('projectResultCount').textContent=`${rows.length} مشروع`;
  $('projectEmptyState').classList.toggle('hidden',rows.length>0);
  $('heroFloatingApps').innerHTML=state.projects.slice(0,6).map((p,i)=>`<div class="hero-float-slot is-slot-${i}"><a class="hero-float-app" href="#projectLibrary" data-project-float="${escapeHTML(p.id)}" title="${escapeHTML(p.name)}" aria-label="${escapeHTML(p.name)}"><span class="hero-float-app-icon">${imageMarkup(p.logo_url,p.name)}</span><span class="hero-float-tooltip">${escapeHTML(p.name)}</span></a></div>`).join('');
  const first=featured[0]||state.projects[0];
  const phone=$('heroPhoneScreenViewport');
  if(phone){phone.innerHTML=first?`<div class="hero-phone-default-ui"><div class="hero-phone-default-emblem">${imageMarkup(first.logo_url,first.name)}</div><div class="hero-phone-default-title">${escapeHTML(first.name)}</div><div class="hero-phone-default-sub">مشاريع برمجية مفتوحة</div><div class="hero-phone-default-pill">${lucideIcon('code-xml',{size:13})}<span>استكشف وطور</span></div></div>`:`<div class="hero-phone-default-ui"><div class="hero-phone-default-emblem">${lucideIcon('code-xml',{size:28})}</div><div class="hero-phone-default-title">Open Projects</div><div class="hero-phone-default-sub">مشاريع مفتوحة للجميع</div><div class="hero-phone-default-pill">${lucideIcon('shield-check',{size:13})}<span>تراخيص واضحة</span></div></div>`;}
  $('appCount').textContent=String(state.projects.length);
  $('categoryCount').textContent=String(categories.length);
  $('featuredCount').textContent=String(featured.length);
  hydrateLucideIcons(document);
}

async function loadProjects({quiet=false}={}){
  if(state.loading)return; state.loading=true;
  if(!quiet&&!state.projects.length){$('projectResultCount').textContent='جاري تحميل المشاريع...';$('projectLibraryGrid').innerHTML='<div class="project-empty-inline">جارٍ الاتصال بمكتبة المشاريع…</div>';}
  try {
    const [projects,settings]=await Promise.all([
      fetchPublicRest('web_projects?select=id,name,name_en,slug,short_description,short_description_en,description,category,logo_url,cover_url,website_url,github_url,technologies,license,license_url,install_guide,featured,sort_order,created_at&status=eq.published&order=featured.desc,sort_order.asc,created_at.desc',{timeoutMs:18000,retries:1}),
      fetchPublicRest('platform_settings?select=id,settings,updated_at&id=eq.1&limit=1',{timeoutMs:12000,retries:0}).catch(()=>[])
    ]);
    state.projects=Array.isArray(projects)?projects:[];
    const raw=Array.isArray(settings)&&settings[0]?.settings;
    if(raw){const normalized=normalizePlatformSettings(raw);state.platformSettings=normalized;state.allowThemeSwitch=normalized.theme?.allowPublicThemeSwitch!==false;applyPlatformDesignToElement(document.documentElement,normalized,document.documentElement.getAttribute('data-theme')||'dark',{lang:state.lang,doc:document});applyProjectBranding(normalized);}
    render();state.lastSync=Date.now();
  } catch(err) {
    if(state.projects.length){$('projectResultCount').textContent='تعذر تحديث البيانات — نعرض آخر نسخة محمّلة';}else{$('projectResultCount').textContent='تعذر تحميل المشاريع';$('projectLibraryGrid').innerHTML=`<div class="state-panel"><h3>تعذر تحميل مكتبة المشاريع</h3><p>${escapeHTML(err?.message || 'تحقق من الاتصال بالخادم.')}</p><button class="btn btn-secondary" id="retryProjects">إعادة المحاولة</button></div>`;$('retryProjects')?.addEventListener('click',()=>loadProjects());}
  } finally { state.loading=false; }
}

$('projectSearch').addEventListener('input',e=>{state.query=e.target.value.trim();render();});
$('projectSort').addEventListener('change',e=>{state.sort=e.target.value;render();});
document.querySelectorAll('[data-project-view]').forEach(btn=>btn.addEventListener('click',()=>{const next=btn.dataset.projectView;if(!['grid','list'].includes(next)||next===state.view)return;state.view=next;localStorage.setItem('nasser_projects_view_v1',next);render();}));
document.addEventListener('click',e=>{
  const cat=e.target.closest('[data-project-category]');if(cat){state.category=cat.dataset.projectCategory;render();return;}
  const detail=e.target.closest('[data-project-details]');if(detail){const panel=$('projectDetails-'+detail.dataset.projectDetails);panel?.classList.toggle('hidden');return;}
  const floating=e.target.closest('[data-project-float]');if(floating){const panel=$('projectDetails-'+floating.dataset.projectFloat);if(panel)panel.classList.remove('hidden');}
});
document.querySelectorAll('#themeToggleBtn,#drawerThemeBtn').forEach(btn=>btn?.addEventListener('click',toggleProjectTheme));
document.querySelectorAll('#langToggleBtn,#drawerLangBtn').forEach(btn=>btn?.addEventListener('click',()=>{state.lang=state.lang==='ar'?'en':'ar';localStorage.setItem('nasser_apps_lang_v1',state.lang);document.documentElement.lang=state.lang;document.documentElement.dir=state.lang==='ar'?'rtl':'ltr';render();}));
const menu=$('mobileMenuToggle'),drawer=$('mobileNavDrawer'),backdrop=$('mobileNavBackdrop');
menu?.addEventListener('click',()=>{drawer?.classList.add('is-open');backdrop?.classList.remove('hidden');menu.setAttribute('aria-expanded','true');});
const closeDrawer=()=>{drawer?.classList.remove('is-open');backdrop?.classList.add('hidden');menu?.setAttribute('aria-expanded','false');};
$('mobileNavCloseBtn')?.addEventListener('click',closeDrawer);backdrop?.addEventListener('click',closeDrawer);
drawer?.querySelectorAll('[data-drawer-link]').forEach(a=>a.addEventListener('click',closeDrawer));
document.getElementById('heroQuickSearchForm')?.addEventListener('submit',event=>{event.preventDefault();const q=document.getElementById('heroQuickSearchInput')?.value||'';state.query=q;document.getElementById('projectSearch').value=q;render();document.getElementById('projectLibrary').scrollIntoView({behavior:'smooth'});});
document.documentElement.lang=state.lang;document.documentElement.dir=state.lang==='ar'?'rtl':'ltr';
if(state.platformSettings){applyPlatformDesignToElement(document.documentElement,state.platformSettings,document.documentElement.getAttribute('data-theme')||'dark',{lang:state.lang,doc:document});applyProjectBranding(state.platformSettings);}
updateProjectThemeControls();
loadProjects();
window.setInterval(()=>{if(document.visibilityState==='visible')loadProjects({quiet:true});},15000);
window.addEventListener('focus',()=>loadProjects({quiet:true}));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')loadProjects({quiet:true});});
