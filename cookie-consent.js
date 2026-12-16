(function () {
  const KEY = 'nasser_apps_consent_v1';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
  const current = read();
  window.NasserConsent = {
    allowsAnalytics: () => read()?.analytics === true,
    get: read
  };
  function render() {
    if (document.getElementById('nasserCookieConsent')) return;
    const panel = document.createElement('section');
    panel.id = 'nasserCookieConsent';
    panel.className = 'cookie-consent';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'consentTitle');
    panel.setAttribute('aria-live', 'polite');
    panel.hidden = Boolean(read());
    panel.innerHTML = `
      <h2 id="consentTitle">نحترم خصوصيتك</h2>
      <p>نستخدم التخزين الضروري لتشغيل المنصة، ويمكنك اختيار السماح بملفات/تقنيات التحليل الاختيارية لقياس الزيارات وتحسين التجربة. لن يتم تفعيل التحليلات الاختيارية دون موافقتك. يمكنك تغيير اختيارك لاحقاً.</p>
      <p><a href="/privacy-policy.html">سياسة الخصوصية</a> · <a href="/terms.html">شروط الاستخدام</a></p>
      <div class="cookie-consent-actions">
        <button type="button" data-consent="reject">رفض الاختيارية</button>
        <button type="button" data-consent="settings">إعدادات الخصوصية</button>
        <button type="button" class="consent-accept" data-consent="accept">موافقة على الكل</button>
      </div>`;
    document.body.appendChild(panel);
    panel.addEventListener('click', (event) => {
      const action = event.target.closest('[data-consent]')?.dataset.consent;
      if (!action) return;
      if (action === 'settings') {
        const allow = window.confirm('هل تسمح باستخدام التحليلات الاختيارية لقياس الزيارات وتحسين المنصة؟ اختر موافق للسماح أو إلغاء للرفض.');
        save(allow);
      } else save(action === 'accept');
    });
    if (!read()) panel.hidden = false;
  }
  function save(analytics) {
    const value = { essential: true, analytics: Boolean(analytics), updatedAt: new Date().toISOString(), version: 1 };
    try { localStorage.setItem(KEY, JSON.stringify(value)); } catch {}
    const panel = document.getElementById('nasserCookieConsent');
    if (panel) panel.hidden = true;
    window.NasserConsent = { allowsAnalytics: () => value.analytics, get: () => value };
    window.dispatchEvent(new CustomEvent('nasser:consent-updated', { detail: value }));
  }
  window.NasserConsent.open = () => { const panel=document.getElementById('nasserCookieConsent'); if(panel) panel.hidden=false; };
  document.addEventListener('click', (event) => { if (event.target.closest('[data-open-consent]')) window.NasserConsent.open(); });
  window.NasserConsent.rejectOptional = () => save(false);
  window.NasserConsent.acceptAll = () => save(true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render, { once:true }); else render();
})();