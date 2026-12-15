/* ==========================================================================
   NASSER APPS — SOCIAL PLATFORMS REGISTRY, NORMALIZATION & BRAND SVG ICONS
   Self-contained crisp inline SVG icons for all 15 supported social platforms
   with full backward-compatibility for legacy flat social_links JSONB objects.
   ========================================================================== */

export const SOCIAL_PLATFORMS = Object.freeze([
  {
    key: 'github',
    labelAr: 'GitHub',
    labelEn: 'GitHub',
    placeholder: 'https://github.com/username',
    brandColor: '#F0F6FC'
  },
  {
    key: 'linkedin',
    labelAr: 'LinkedIn',
    labelEn: 'LinkedIn',
    placeholder: 'https://linkedin.com/in/username',
    brandColor: '#0A66C2'
  },
  {
    key: 'x',
    labelAr: 'X (Twitter)',
    labelEn: 'X (Twitter)',
    placeholder: 'https://x.com/username',
    brandColor: '#E7E9EA'
  },
  {
    key: 'telegram',
    labelAr: 'Telegram',
    labelEn: 'Telegram',
    placeholder: 'https://t.me/username',
    brandColor: '#26A5E4'
  },
  {
    key: 'whatsapp',
    labelAr: 'WhatsApp',
    labelEn: 'WhatsApp',
    placeholder: '+967779217474 أو https://wa.me/967779217474',
    brandColor: '#25D366'
  },
  {
    key: 'instagram',
    labelAr: 'Instagram',
    labelEn: 'Instagram',
    placeholder: 'https://instagram.com/username',
    brandColor: '#E4405F'
  },
  {
    key: 'facebook',
    labelAr: 'Facebook',
    labelEn: 'Facebook',
    placeholder: 'https://facebook.com/username',
    brandColor: '#1877F2'
  },
  {
    key: 'youtube',
    labelAr: 'YouTube',
    labelEn: 'YouTube',
    placeholder: 'https://youtube.com/@channel',
    brandColor: '#FF0000'
  },
  {
    key: 'discord',
    labelAr: 'Discord',
    labelEn: 'Discord',
    placeholder: 'https://discord.gg/invite',
    brandColor: '#5865F2'
  },
  {
    key: 'tiktok',
    labelAr: 'TikTok',
    labelEn: 'TikTok',
    placeholder: 'https://tiktok.com/@username',
    brandColor: '#EE1D52'
  },
  {
    key: 'snapchat',
    labelAr: 'Snapchat',
    labelEn: 'Snapchat',
    placeholder: 'https://snapchat.com/add/username',
    brandColor: '#FFFC00'
  },
  {
    key: 'threads',
    labelAr: 'Threads',
    labelEn: 'Threads',
    placeholder: 'https://threads.net/@username',
    brandColor: '#F3F4F6'
  },
  {
    key: 'website',
    labelAr: 'الموقع الشخصي',
    labelEn: 'Website',
    placeholder: 'https://example.com',
    brandColor: '#14B8A6'
  },
  {
    key: 'email',
    labelAr: 'البريد الإلكتروني',
    labelEn: 'Email',
    placeholder: 'name@example.com',
    brandColor: '#38BDF8'
  },
  {
    key: 'other',
    labelAr: 'رابط مخصص',
    labelEn: 'Custom Link',
    placeholder: 'https://example.com',
    brandColor: '#94A3B8'
  }
]);

const PLATFORM_MAP = new Map(SOCIAL_PLATFORMS.map((p) => [p.key, p]));

const BRAND_SVG_BODIES = {
  github: {
    viewBox: '0 0 24 24',
    body: '<path d="M12 .5a12 12 0 0 0-3.79 23.39c.6.11.82-.26.82-.58v-2.04c-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.09-.75.08-.73.08-.73 1.21.08 1.85 1.24 1.85 1.24 1.07 1.84 2.81 1.31 3.5 1 .11-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.13-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.28-1.55 3.29-1.23 3.29-1.23.66 1.66.25 2.88.12 3.18.77.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.62-5.48 5.92.43.37.81 1.1.81 2.22v3.29c0 .32.22.7.83.58A12 12 0 0 0 12 .5Z"/>'
  },
  linkedin: {
    viewBox: '0 0 24 24',
    body: '<path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/>'
  },
  x: {
    viewBox: '0 0 24 24',
    body: '<path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>'
  },
  telegram: {
    viewBox: '0 0 24 24',
    body: '<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 0 0-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z"/>'
  },
  whatsapp: {
    viewBox: '0 0 24 24',
    body: '<path d="M12.04 2a9.92 9.92 0 0 0-8.46 15.1L2 22l5.04-1.54A9.93 9.93 0 1 0 12.04 2Zm5.8 14.08c-.24.69-1.42 1.32-1.97 1.4-.5.08-1.15.11-1.85-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.3-5.06-4.5-.14-.2-1.2-1.6-1.2-3.05 0-1.46.76-2.17 1.03-2.46.27-.3.59-.37.78-.37h.56c.18 0 .42-.07.66.5.24.6.83 2.06.9 2.21.08.15.13.33.03.52-.1.2-.15.33-.3.5-.14.17-.31.38-.44.51-.15.15-.3.31-.13.61.18.3.78 1.29 1.68 2.09 1.15 1.03 2.13 1.35 2.43 1.5.3.15.48.13.66-.07.17-.2.75-.88.95-1.18.2-.3.4-.25.67-.15.27.1 1.73.82 2.02.97.3.15.5.22.57.34.07.12.07.7-.17 1.4Z"/>'
  },
  instagram: {
    viewBox: '0 0 24 24',
    body: '<path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2Zm-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6Zm9.65 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"/>'
  },
  facebook: {
    viewBox: '0 0 24 24',
    body: '<path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.9h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.1 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.44 2.91h-2.34V22c4.78-.76 8.43-4.92 8.43-9.94Z"/>'
  },
  youtube: {
    viewBox: '0 0 24 24',
    body: '<path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.54 12 3.54 12 3.54s-7.5 0-9.38.51A3.02 3.02 0 0 0 .5 6.19C0 8.08 0 12 0 12s0 3.92.5 5.81a3.02 3.02 0 0 0 2.12 2.14c1.88.51 9.38.51 9.38.51s7.5 0 9.38-.51a3.02 3.02 0 0 0 2.12-2.14C24 15.92 24 12 24 12s0-3.92-.5-5.81ZM9.55 15.57V8.43L15.82 12l-6.27 3.57Z"/>'
  },
  discord: {
    viewBox: '0 0 24 24',
    body: '<path d="M20.32 4.37a19.8 19.8 0 0 0-4.92-1.52.07.07 0 0 0-.08.04c-.21.38-.45.87-.62 1.26a18.27 18.27 0 0 0-5.4 0 12.64 12.64 0 0 0-.62-1.26.08.08 0 0 0-.08-.04A19.74 19.74 0 0 0 3.68 4.37a.07.07 0 0 0-.03.03C.53 9.05-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 5.99 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.22-2a.08.08 0 0 0-.04-.1 13.1 13.1 0 0 1-1.87-.9.08.08 0 0 1-.01-.12c.13-.09.25-.19.37-.29a.08.08 0 0 1 .08-.01c3.93 1.8 8.18 1.8 12.06 0a.08.08 0 0 1 .08.01c.12.1.24.2.37.29a.08.08 0 0 1-.01.13c-.6.35-1.22.65-1.87.9a.08.08 0 0 0-.04.1c.36.7.77 1.37 1.22 2a.08.08 0 0 0 .08.03 19.83 19.83 0 0 0 6-3.03.08.08 0 0 0 .03-.05c.5-5.18-.84-9.68-3.55-13.66a.06.06 0 0 0-.03-.03ZM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.96 2.42-2.16 2.42Zm7.97 0c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Z"/>'
  },
  tiktok: {
    viewBox: '0 0 24 24',
    body: '<path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.29 0 .58.04.86.12V9.4a6.33 6.33 0 0 0-.86-.06 6.34 6.34 0 1 0 6.34 6.34V8.81a8.2 8.2 0 0 0 4.78 1.53V6.89c-.34 0-.68-.07-1.01-.2Z"/>'
  },
  snapchat: {
    viewBox: '0 0 24 24',
    body: '<path d="M12 2.5c-3.15 0-5.4 2.17-5.4 5.38 0 .56.07 1.37.13 2.02-.34.18-.74.16-1.1.04-.35-.11-.74.08-.84.42-.11.34.09.7.43.82.77.26 1.28.72 1.36 1.2-.22 1.3-1.45 2.48-2.74 3.04-.47.2-.73.68-.56 1.15.16.46.63.73 1.16.76.81.04 1.33.3 1.6.74.34.57.93 1.07 1.85.94.75-.11 1.46.06 2.05.48.62.45 1.32.72 2.1.72s1.48-.27 2.1-.72c.59-.42 1.3-.59 2.05-.48.92.13 1.51-.37 1.85-.94.27-.44.79-.7 1.6-.74.53-.03 1-.3 1.16-.76.17-.47-.09-.95-.56-1.15-1.29-.56-2.52-1.74-2.74-3.04.08-.48.59-.94 1.36-1.2.34-.12.54-.48.43-.82-.1-.34-.49-.53-.84-.42-.36.12-.76.14-1.1-.04.06-.65.13-1.46.13-2.02C17.4 4.67 15.15 2.5 12 2.5Z"/>'
  },
  threads: {
    viewBox: '0 0 24 24',
    body: '<path d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.563c-1.108-4.017-3.904-6.067-8.308-6.098-2.927.02-5.157.954-6.631 2.779-1.367 1.693-2.075 4.113-2.103 7.192.028 3.077.736 5.496 2.103 7.19 1.474 1.823 3.704 2.757 6.63 2.778 2.387-.017 4.294-.615 5.667-1.778 1.468-1.242 2.195-2.976 2.16-5.152-.019-1.186-.328-2.165-.92-2.912a4.68 4.68 0 0 0-2.013-1.454c-.242 1.676-.812 2.987-1.703 3.903-1.015 1.044-2.37 1.576-4.03 1.584h-.024c-1.307-.007-2.416-.387-3.208-1.1-.84-.756-1.272-1.805-1.284-3.116-.024-2.46 1.86-4.242 4.596-4.353.854-.035 1.69.03 2.495.188a3.22 3.22 0 0 0-.476-1.56c-.456-.728-1.17-1.123-2.126-1.176l-.206-.006c-.896 0-1.692.345-2.192.948l-1.593-1.26c.862-1.09 2.248-1.737 3.785-1.737l.317.01c1.663.09 2.973.84 3.788 2.168.587.957.908 2.155.958 3.553.79.342 1.468.802 2.026 1.379 1.001 1.034 1.547 2.405 1.622 4.078.08 2.76-.88 5.016-2.852 6.705-1.787 1.53-4.185 2.31-7.129 2.33ZM11.77 15.65c1.132-.005 1.972-.34 2.5-1 .486-.606.798-1.49.931-2.641a6.44 6.44 0 0 0-2.125-.314c-.11 0-.22.002-.331.007-1.552.063-2.608.938-2.596 2.15.011 1.156.716 1.791 1.621 1.798Z"/>'
  },
  website: {
    viewBox: '0 0 24 24',
    body: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm6.93 6h-2.95a15.65 15.65 0 0 0-1.38-3.56A8.03 8.03 0 0 1 18.93 8ZM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96ZM4.26 14C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2s.06 1.34.14 2H4.26Zm.81 2h2.95c.32 1.25.78 2.45 1.38 3.56A8.03 8.03 0 0 1 5.07 16Zm2.95-8H5.07a8.03 8.03 0 0 1 4.33-3.56C8.8 5.55 8.34 6.75 8.02 8ZM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96ZM14.34 14H9.66c-.09-.66-.16-1.32-.16-2s.07-1.35.16-2h4.68c.09.65.16 1.32.16 2s-.07 1.34-.16 2Zm.26 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95a8.03 8.03 0 0 1-4.33 3.56ZM16.36 14c.08-.66.14-1.32.14-2s-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2h-3.38Z"/>'
  },
  email: {
    viewBox: '0 0 24 24',
    body: '<path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm0 2v.51l8 5.33 8-5.33V6H4Zm0 2.91V18h16V8.91l-7.45 4.97a1 1 0 0 1-1.1 0L4 8.91Z"/>'
  },
  other: {
    viewBox: '0 0 24 24',
    body: '<path d="M10.59 13.41a1.996 1.996 0 0 0 2.82 0l4.95-4.95a2 2 0 0 0-2.83-2.83l-1.41 1.41-1.42-1.41 1.41-1.42a4 4 0 0 1 5.66 5.66l-4.95 4.95a4 4 0 0 1-5.66 0l-.35-.35 1.41-1.42.37.36Zm2.82-2.82a1.996 1.996 0 0 0-2.82 0l-4.95 4.95a2 2 0 1 0 2.83 2.83l1.41-1.41 1.42 1.41-1.41 1.42a4 4 0 0 1-5.66-5.66l4.95-4.95a4 4 0 0 1 5.66 0l.35.35-1.41 1.42-.37-.36Z"/>'
  }
};

export function normalizePlatformKey(raw) {
  const clean = String(raw || '').trim().toLowerCase();
  if (clean === 'twitter') return 'x';
  if (clean === 'mail') return 'email';
  return PLATFORM_MAP.has(clean) ? clean : 'other';
}

export function getSocialPlatformMeta(platform) {
  return PLATFORM_MAP.get(normalizePlatformKey(platform)) || PLATFORM_MAP.get('other');
}

export function getSocialDisplayLabel(entry, lang = 'ar') {
  const meta = getSocialPlatformMeta(entry?.platform);
  const customLabel = String(entry?.label || '').trim();
  if (customLabel) return customLabel;
  return lang === 'en' ? meta.labelEn : meta.labelAr;
}

function escapeAttr(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[c]);
}

export function renderSocialBrandIcon(platform, { size = 16, className = '' } = {}) {
  const key = normalizePlatformKey(platform);
  const svgDef = BRAND_SVG_BODIES[key] || BRAND_SVG_BODIES.other;
  const cls = className ? `social-brand-svg ${className}` : 'social-brand-svg';
  const px = Number(size) || 16;
  return `<svg class="${escapeAttr(cls)}" width="${px}" height="${px}" viewBox="${svgDef.viewBox}" fill="currentColor" aria-hidden="true">${svgDef.body}</svg>`;
}

export function validateAndFormatSocialValue(platform, rawValue) {
  const key = normalizePlatformKey(platform);
  const val = String(rawValue || '').trim();
  if (!val) {
    return { valid: false, value: '', href: '', isExternal: false, error: 'الرابط أو وسيلة التواصل مطلوبة.' };
  }
  if (/^(javascript|data|vbscript):/i.test(val)) {
    return { valid: false, value: '', href: '', isExternal: false, error: 'نوع الرابط غير مسموح به أمنياً.' };
  }

  if (key === 'email' || (key === 'other' && /^mailto:/i.test(val))) {
    const cleanEmail = val.replace(/^mailto:/i, '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { valid: false, value: '', href: '', isExternal: false, error: 'صيغة البريد الإلكتروني غير صالحة.' };
    }
    return { valid: true, value: cleanEmail, href: `mailto:${cleanEmail}`, isExternal: false, error: '' };
  }

  if (key === 'whatsapp') {
    if (/^https?:\/\//i.test(val)) {
      try {
        const parsed = new URL(val);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          return { valid: true, value: parsed.href, href: parsed.href, isExternal: true, error: '' };
        }
      } catch {
        // fallback to digits
      }
    }
    const digits = val.replace(/[^\d]/g, '');
    if (digits.length < 7 || digits.length > 16) {
      return { valid: false, value: '', href: '', isExternal: false, error: 'رقم WhatsApp أو رابطه غير صالح.' };
    }
    return { valid: true, value: val, href: `https://wa.me/${digits}`, isExternal: true, error: '' };
  }

  const candidate = /^https?:\/\//i.test(val) ? val : (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(val) ? `https://${val}` : val);
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, value: '', href: '', isExternal: false, error: 'يجب أن يبدأ الرابط بـ https:// أو http://' };
    }
    return { valid: true, value: parsed.href, href: parsed.href, isExternal: true, error: '' };
  } catch {
    return { valid: false, value: '', href: '', isExternal: false, error: 'الرابط المدخل غير صالح. تأكد من كتابته مثل https://...' };
  }
}

export function normalizeSocialLinksData(raw) {
  if (!raw || typeof raw !== 'object') return [];

  let items = [];
  if (Array.isArray(raw)) {
    items = raw;
  } else if (Array.isArray(raw.links)) {
    items = raw.links;
  } else {
    // Legacy flat map e.g. { telegram: "https://t.me/x5tai", github: "..." }
    let idx = 1;
    for (const [k, v] of Object.entries(raw)) {
      if (k === 'links' || typeof v !== 'string' || !v.trim()) continue;
      items.push({
        id: `legacy-${k}-${idx}`,
        platform: normalizePlatformKey(k),
        url: v.trim(),
        label: '',
        enabled: true,
        order: idx
      });
      idx += 1;
    }
  }

  const normalized = [];
  items.forEach((item, index) => {
    if (!item || typeof item !== 'object') return;
    const platform = normalizePlatformKey(item.platform);
    const rawUrl = String(item.url || '').trim();
    if (!rawUrl) return;
    const formatted = validateAndFormatSocialValue(platform, rawUrl);
    if (!formatted.valid) return;
    const orderNum = Number.isFinite(Number(item.order)) ? Number(item.order) : index + 1;
    normalized.push({
      id: String(item.id || `${platform}-${index + 1}`),
      platform,
      url: formatted.value,
      href: formatted.href,
      isExternal: formatted.isExternal,
      label: String(item.label || '').trim(),
      enabled: item.enabled !== false,
      order: orderNum
    });
  });

  normalized.sort((a, b) => a.order - b.order);
  return normalized.map((item, idx) => ({ ...item, order: idx + 1 }));
}

export function serializeSocialLinksData(links) {
  const list = Array.isArray(links) ? links : [];
  const clean = [];
  list.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const platform = normalizePlatformKey(item.platform);
    const formatted = validateAndFormatSocialValue(platform, item.url);
    if (!formatted.valid) return;
    clean.push({
      id: String(item.id || `${platform}-${idx + 1}`),
      platform,
      url: formatted.value,
      label: String(item.label || '').trim(),
      enabled: item.enabled !== false,
      order: clean.length + 1
    });
  });
  return { links: clean };
}
