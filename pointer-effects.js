(() => {
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!finePointer || reducedMotion) return;

  const hero = document.querySelector('.hero');
  const panel = document.querySelector('.hero-panel');
  const spotlight = document.querySelector('.hero-spotlight-card');
  if (!hero) return;

  let frame = 0;
  let latest = null;

  const reset = () => {
    hero.style.setProperty('--pointer-x', '50%');
    hero.style.setProperty('--pointer-y', '45%');
    if (panel) {
      panel.style.setProperty('--panel-rotate-x', '0deg');
      panel.style.setProperty('--panel-rotate-y', '0deg');
      panel.style.setProperty('--panel-shift-x', '0px');
      panel.style.setProperty('--panel-shift-y', '0px');
    }
    if (spotlight) {
      spotlight.style.setProperty('--spot-shift-x', '0px');
      spotlight.style.setProperty('--spot-shift-y', '0px');
    }
  };

  const paint = () => {
    frame = 0;
    if (!latest) return;
    const { clientX, clientY } = latest;
    const rect = hero.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    hero.style.setProperty('--pointer-x', (x * 100).toFixed(2) + '%');
    hero.style.setProperty('--pointer-y', (y * 100).toFixed(2) + '%');

    if (panel) {
      const box = panel.getBoundingClientRect();
      const px = Math.max(-1, Math.min(1, ((clientX - box.left) / box.width - .5) * 2));
      const py = Math.max(-1, Math.min(1, ((clientY - box.top) / box.height - .5) * 2));
      const inside = clientX >= box.left && clientX <= box.right && clientY >= box.top && clientY <= box.bottom;
      panel.style.setProperty('--panel-rotate-x', (inside ? -py * 2.8 : 0).toFixed(2) + 'deg');
      panel.style.setProperty('--panel-rotate-y', (inside ? px * 3.2 : 0).toFixed(2) + 'deg');
      panel.style.setProperty('--panel-shift-x', (inside ? px * 2 : 0).toFixed(1) + 'px');
      panel.style.setProperty('--panel-shift-y', (inside ? py * 2 : 0).toFixed(1) + 'px');
    }

    if (spotlight) {
      const box = spotlight.getBoundingClientRect();
      const sx = Math.max(-1, Math.min(1, ((clientX - box.left) / box.width - .5) * 2));
      const sy = Math.max(-1, Math.min(1, ((clientY - box.top) / box.height - .5) * 2));
      const inside = clientX >= box.left && clientX <= box.right && clientY >= box.top && clientY <= box.bottom;
      spotlight.style.setProperty('--spot-shift-x', (inside ? sx * 2.5 : 0).toFixed(1) + 'px');
      spotlight.style.setProperty('--spot-shift-y', (inside ? sy * 2.5 : 0).toFixed(1) + 'px');
    }
  };

  hero.addEventListener('pointermove', event => {
    latest = event;
    if (!frame) frame = requestAnimationFrame(paint);
  }, { passive: true });

  hero.addEventListener('pointerleave', () => {
    latest = null;
    reset();
  }, { passive: true });

  window.addEventListener('blur', reset);
})();

(() => {
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!finePointer || reducedMotion) return;

  // Layered organic glow inspired by Lumora's warm, cursor-reactive light.
  const spotlight = document.createElement('div');
  spotlight.className = 'cursor-spotlight';
  spotlight.setAttribute('aria-hidden', 'true');
  spotlight.innerHTML = '<span class="cursor-spotlight__warm"></span><span class="cursor-spotlight__soft"></span>';
  document.body.appendChild(spotlight);

  let targetX = window.innerWidth / 2;
  let targetY = window.innerHeight / 2;
  let currentX = targetX;
  let currentY = targetY;
  let lastX = targetX;
  let lastY = targetY;
  let frame = 0;
  let active = false;

  const animate = () => {
    const dx = targetX - currentX;
    const dy = targetY - currentY;
    currentX += dx * 0.075;
    currentY += dy * 0.075;
    const angle = Math.max(-12, Math.min(12, (targetX - lastX) * 0.12));
    lastX += (targetX - lastX) * 0.18;
    lastY += (targetY - lastY) * 0.18;
    spotlight.style.transform = 'translate3d(' + currentX + 'px,' + currentY + 'px,0) translate(-50%,-50%) rotate(' + angle.toFixed(2) + 'deg)';
    if (Math.abs(dx) + Math.abs(dy) > 0.35 && active) {
      frame = requestAnimationFrame(animate);
    } else {
      frame = 0;
    }
  };

  document.addEventListener('pointermove', event => {
    targetX = event.clientX;
    targetY = event.clientY;
    active = true;
    spotlight.classList.add('is-active');
    if (!frame) frame = requestAnimationFrame(animate);
  }, { passive: true });

  document.documentElement.addEventListener('mouseleave', () => {
    active = false;
    spotlight.classList.remove('is-active');
  }, { passive: true });

  document.documentElement.addEventListener('mouseenter', () => {
    active = true;
    spotlight.classList.add('is-active');
    if (!frame) frame = requestAnimationFrame(animate);
  }, { passive: true });

  window.addEventListener('blur', () => {
    active = false;
    spotlight.classList.remove('is-active');
  });
})();
