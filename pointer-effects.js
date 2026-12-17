/* Desktop-only app-title preview that follows the mouse pointer. */
(() => {
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 769px)');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!canHover.matches) return;

  const style = document.createElement('style');
  style.textContent = `
    .app-hover-preview {
      position: fixed;
      z-index: 9999;
      top: 0;
      left: 0;
      width: 184px;
      height: 132px;
      overflow: hidden;
      border: 1px solid rgba(255,255,255,.22);
      border-radius: 14px;
      background: linear-gradient(135deg, #153d32, #ee6a30);
      box-shadow: 0 18px 44px rgba(9, 24, 20, .28);
      opacity: 0;
      pointer-events: none;
      transform: translate3d(-999px,-999px,0) scale(.82) rotate(-3deg);
      transform-origin: top left;
      transition: opacity .2s ease, transform .22s cubic-bezier(.2,.75,.25,1);
      will-change: transform, opacity;
    }
    .app-hover-preview.is-visible { opacity: 1; }
    .app-hover-preview img[hidden] { display: none; }
    .app-hover-preview img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .app-hover-preview .app-hover-preview-label {
      position: absolute;
      inset-inline: 0;
      bottom: 0;
      padding: 22px 10px 9px;
      color: #fff;
      font: 700 12px/1.35 system-ui, sans-serif;
      text-align: start;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      background: linear-gradient(transparent, rgba(0,0,0,.72));
    }
    @media (prefers-reduced-motion: reduce) {
      .app-hover-preview { transition: opacity .12s linear; }
    }
  `;
  document.head.appendChild(style);

  const preview = document.createElement('div');
  preview.className = 'app-hover-preview';
  preview.setAttribute('aria-hidden', 'true');
  preview.innerHTML = '<img alt=""><span class="app-hover-preview-label"></span>';
  document.body.appendChild(preview);

  const image = preview.querySelector('img');
  const label = preview.querySelector('.app-hover-preview-label');
  let activeTitle = null;
  let targetX = -999, targetY = -999;
  let currentX = targetX, currentY = targetY;
  let frame = 0;

  function findPreviewImage(title) {
    const card = title.closest('.app-card');
    if (!card) return '';
    const candidate = card.querySelector(
      '.app-card-showcase-media img, .flagship-preview img, .app-icon-box img'
    );
    return candidate && candidate.currentSrc ? candidate.currentSrc : (candidate?.src || '');
  }

  function positionPreview(clientX, clientY) {
    const gap = 22;
    const width = preview.offsetWidth || 184;
    const height = preview.offsetHeight || 132;
    targetX = clientX + gap;
    targetY = clientY + gap;
    if (targetX + width > window.innerWidth - 10) targetX = clientX - width - gap;
    if (targetY + height > window.innerHeight - 10) targetY = clientY - height - gap;
    targetX = Math.max(10, Math.min(targetX, window.innerWidth - width - 10));
    targetY = Math.max(10, Math.min(targetY, window.innerHeight - height - 10));
    if (!frame) frame = requestAnimationFrame(animate);
  }

  function animate() {
    const ease = reduceMotion.matches ? 1 : .22;
    currentX += (targetX - currentX) * ease;
    currentY += (targetY - currentY) * ease;
    preview.style.transform = `translate3d(${currentX.toFixed(1)}px,${currentY.toFixed(1)}px,0) scale(1) rotate(0deg)`;
    if (Math.abs(targetX - currentX) + Math.abs(targetY - currentY) > .35) {
      frame = requestAnimationFrame(animate);
    } else {
      currentX = targetX;
      currentY = targetY;
      frame = 0;
    }
  }

  function hidePreview() {
    activeTitle = null;
    preview.classList.remove('is-visible');
    targetX = -999;
    targetY = -999;
  }

  document.addEventListener('pointerover', (event) => {
    if (!canHover.matches || event.pointerType !== 'mouse') return;
    const title = event.target.closest('.app-title');
    if (!title || title === activeTitle) return;
    activeTitle = title;
    const card = title.closest('.app-card');
    const appName = title.textContent.trim();
    const src = findPreviewImage(title);
    image.hidden = !src;
    image.src = src || '';
    label.textContent = appName;
    preview.classList.add('is-visible');
  });

  document.addEventListener('pointermove', (event) => {
    if (!activeTitle || event.pointerType !== 'mouse') return;
    positionPreview(event.clientX, event.clientY);
  }, { passive: true });

  document.addEventListener('pointerout', (event) => {
    if (!activeTitle || event.pointerType !== 'mouse') return;
    const leavingTitle = event.target.closest('.app-title');
    const enteringTitle = event.relatedTarget?.closest?.('.app-title');
    if (leavingTitle === activeTitle && enteringTitle !== activeTitle) hidePreview();
  });

  window.addEventListener('blur', hidePreview);
  canHover.addEventListener?.('change', (event) => { if (!event.matches) hidePreview(); });
})();
