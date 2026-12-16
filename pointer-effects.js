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

  // Multi-layer organic spotlight with independent trailing motion.
  const spotlight = document.createElement('div');
  spotlight.className = 'cursor-spotlight';
  spotlight.setAttribute('aria-hidden', 'true');
  spotlight.innerHTML = '<span class="cursor-spotlight__blob cursor-spotlight__blob--amber"></span><span class="cursor-spotlight__blob cursor-spotlight__blob--coral"></span><span class="cursor-spotlight__blob cursor-spotlight__blob--champagne"></span>';
  document.body.appendChild(spotlight);

  const blobs = Array.from(spotlight.querySelectorAll('.cursor-spotlight__blob'));
  let targetX = window.innerWidth / 2;
  let targetY = window.innerHeight / 2;
  let x1 = targetX, y1 = targetY;
  let x2 = targetX, y2 = targetY;
  let x3 = targetX, y3 = targetY;
  let frame = 0;
  let active = false;
  let velocityX = 0;
  let velocityY = 0;
  let previousX = targetX;
  let previousY = targetY;

  const animate = () => {
    const dx = targetX - x1;
    const dy = targetY - y1;
    x1 += dx * 0.105;
    y1 += dy * 0.105;
    x2 += (targetX - x2) * 0.058;
    y2 += (targetY - y2) * 0.058;
    x3 += (targetX - x3) * 0.035;
    y3 += (targetY - y3) * 0.035;

    const vx = targetX - previousX;
    const vy = targetY - previousY;
    velocityX += (vx - velocityX) * 0.12;
    velocityY += (vy - velocityY) * 0.12;
    previousX += (targetX - previousX) * 0.22;
    previousY += (targetY - previousY) * 0.22;

    const speed = Math.min(1, Math.hypot(velocityX, velocityY) / 38);
    const angle = Math.atan2(velocityY, velocityX) * 180 / Math.PI;
    spotlight.style.transform = 'translate3d(' + x1.toFixed(1) + 'px,' + y1.toFixed(1) + 'px,0) translate(-50%,-50%)';
    spotlight.style.setProperty('--flow-angle', angle.toFixed(1) + 'deg');
    spotlight.style.setProperty('--flow-speed', speed.toFixed(3));
    spotlight.style.setProperty('--layer-two-x', ((x2 - x1) * .22).toFixed(1) + 'px');
    spotlight.style.setProperty('--layer-two-y', ((y2 - y1) * .22).toFixed(1) + 'px');
    spotlight.style.setProperty('--layer-three-x', ((x3 - x1) * .30).toFixed(1) + 'px');
    spotlight.style.setProperty('--layer-three-y', ((y3 - y1) * .30).toFixed(1) + 'px');

    const stillMoving = Math.abs(dx) + Math.abs(dy) + Math.abs(targetX - x2) + Math.abs(targetY - y2) + Math.abs(targetX - x3) + Math.abs(targetY - y3);
    if (stillMoving > .45 && active) {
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
