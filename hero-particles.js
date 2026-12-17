/* Nasser Apps — interactive hero particle field.
   Desktop pointer interaction only; the hero content remains fully interactive. */
(() => {
  const hero = document.querySelector('.hero');
  if (!hero) return;
  const desktopPointer = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 980px)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!desktopPointer.matches || reducedMotion.matches) return;

  const canvas = hero.querySelector('.ml-pf-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  const GAP = 19, RADIUS = 126, FORCE = 6.5, SPRING = 0.075, FRICTION = 0.84;
  const DOT = '#82918D', HOT = '#EE6A30';
  let dots = [], width = 0, height = 0, mouseX = -9999, mouseY = -9999;
  let running = false, frame = 0, dpr = 1;

  function draw() {
    ctx.clearRect(0, 0, width, height);
    for (const dot of dots) {
      const travel = Math.min(Math.hypot(dot.x - dot.homeX, dot.y - dot.homeY) / 16, 1);
      ctx.fillStyle = travel > 0.2 ? HOT : DOT;
      ctx.globalAlpha = 0.34 + travel * 0.66;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, 1.35 + travel * 1.85, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function build() {
    const rect = hero.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dots = [];
    const startX = (width % GAP) / 2 + GAP / 2;
    const startY = (height % GAP) / 2 + GAP / 2;
    for (let y = startY; y < height; y += GAP) {
      for (let x = startX; x < width; x += GAP) {
        dots.push({ homeX: x, homeY: y, x, y, vx: 0, vy: 0 });
      }
    }
    draw();
  }

  function animate() {
    let moving = false;
    for (const dot of dots) {
      const dx = dot.x - mouseX, dy = dot.y - mouseY;
      const distance = Math.hypot(dx, dy);
      if (distance < RADIUS && distance > 0) {
        const force = (1 - distance / RADIUS) * FORCE;
        dot.vx += (dx / distance) * force;
        dot.vy += (dy / distance) * force;
      }
      dot.vx = (dot.vx + (dot.homeX - dot.x) * SPRING) * FRICTION;
      dot.vy = (dot.vy + (dot.homeY - dot.y) * SPRING) * FRICTION;
      dot.x += dot.vx;
      dot.y += dot.vy;
      if (Math.abs(dot.vx) + Math.abs(dot.vy) > 0.02 ||
          Math.abs(dot.x - dot.homeX) + Math.abs(dot.y - dot.homeY) > 0.1) moving = true;
    }
    draw();
    if (moving || mouseX > -9999) {
      frame = requestAnimationFrame(animate);
    } else {
      running = false;
      frame = 0;
    }
  }

  function kick() {
    if (!running) {
      running = true;
      frame = requestAnimationFrame(animate);
    }
  }

  hero.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    kick();
  }, { passive: true });

  hero.addEventListener('pointerleave', () => {
    mouseX = -9999;
    mouseY = -9999;
    kick();
  });

  const observer = new ResizeObserver(build);
  observer.observe(hero);
  build();
})();