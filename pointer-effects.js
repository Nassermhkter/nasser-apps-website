/* Nasser Apps — restrained pointer-reactive hero device and floating glyphs.
   Desktop only; touch users get a static, accessible composition. */
(() => {
  const stage = document.querySelector('[data-hero-device-stage]');
  if (!stage) return;
  const finePointer = matchMedia('(hover:hover) and (pointer:fine)');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!finePointer.matches || reduceMotion.matches) return;
  const phone = stage.querySelector('[data-hero-device]');
  const icons = [...stage.querySelectorAll('[data-float-depth]')];
  let frame = 0, x = 0, y = 0, active = false;
  const paint = () => {
    frame = 0;
    if (!active) return;
    if (phone) phone.style.transform = `rotate(-10deg) rotateY(${-8 + x * 7}deg) rotateX(${-y * 5}deg) translate3d(${x * 5}px,${y * 5}px,0)`;
    icons.forEach((icon) => {
      const depth = Number(icon.dataset.floatDepth) || 1;
      const base = icon.dataset.baseTransform || getComputedStyle(icon).transform;
      icon.style.transform = `translate3d(${x * depth * 13}px,${y * depth * 13}px,0) ${icon.dataset.rotate || ''}`;
    });
  };
  const onMove = (event) => {
    const rect = stage.getBoundingClientRect();
    x = Math.max(-1, Math.min(1, (event.clientX - rect.left) / rect.width * 2 - 1));
    y = Math.max(-1, Math.min(1, (event.clientY - rect.top) / rect.height * 2 - 1));
    active = true;
    if (!frame) frame = requestAnimationFrame(paint);
  };
  const onLeave = () => {
    active = false; x = 0; y = 0;
    if (phone) phone.style.transform = '';
    icons.forEach((icon) => icon.style.transform = '');
  };
  stage.addEventListener('pointermove', onMove, {passive:true});
  stage.addEventListener('pointerleave', onLeave, {passive:true});
})();
