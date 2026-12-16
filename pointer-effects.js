(() => {
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!finePointer || reducedMotion) return;

  // A soft cursor follower inspired by the Lumora reference.
  const follower = document.createElement('div');
  follower.className = 'cursor-follower';
  follower.setAttribute('aria-hidden', 'true');
  follower.innerHTML = '<span class="cursor-follower__ring"></span><span class="cursor-follower__dot"></span>';
  document.body.appendChild(follower);
  let cursorX = window.innerWidth / 2;
  let cursorY = window.innerHeight / 2;
  let followerX = cursorX;
  let followerY = cursorY;
  let cursorVisible = false;
  let cursorFrame = 0;

  const animateFollower = () => {
    followerX += (cursorX - followerX) * 0.16;
    followerY += (cursorY - followerY) * 0.16;
    follower.style.transform = 'translate3d(' + followerX + 'px,' + followerY + 'px,0) translate(-50%,-50%)';
    if (Math.abs(cursorX - followerX) + Math.abs(cursorY - followerY) > 0.15 || cursorVisible) {
      cursorFrame = requestAnimationFrame(animateFollower);
    } else {
      cursorFrame = 0;
    }
  };

  document.addEventListener('pointermove', event => {
    cursorX = event.clientX;
    cursorY = event.clientY;
    cursorVisible = true;
    follower.classList.add('is-visible');
    if (!cursorFrame) cursorFrame = requestAnimationFrame(animateFollower);
    const target = event.target instanceof Element ? event.target.closest('a, button, [role="button"], input, select, textarea') : null;
    follower.classList.toggle('is-interactive', Boolean(target));
  }, { passive: true });

  document.addEventListener('pointerleave', () => {
    cursorVisible = false;
    follower.classList.remove('is-visible', 'is-interactive');
  }, { passive: true });

  document.addEventListener('pointerenter', () => {
    cursorVisible = true;
    follower.classList.add('is-visible');
    if (!cursorFrame) cursorFrame = requestAnimationFrame(animateFollower);
  }, { passive: true });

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