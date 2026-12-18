/* Nasser Apps — interactive desktop hero particle field, pointer parallax & offscreen pause.
   Desktop pointer interaction only; mobile and reduced-motion stay lightweight. */
(() => {
  const hero = document.querySelector('.hero');
  if (!hero) return;

  const desktopPointer = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 980px)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let heroInView = true;

  // Magnetic headline glyphs: gently separate nearby characters around the desktop pointer.
  // Inline spans preserve the existing text flow and keep the effect disabled on touch/reduced-motion.
  const heroHeadline = hero.querySelector('.hero-copy h1');
  if (heroHeadline && desktopPointer.matches && !reducedMotion.matches) {
    const walker = document.createTreeWalker(heroHeadline, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    while (walker.nextNode()) {
      if (walker.currentNode.nodeValue && walker.currentNode.nodeValue.trim()) textNodes.push(walker.currentNode);
    }
    const segmenter = typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter(document.documentElement.lang || 'ar', { granularity: 'grapheme' })
      : null;
    for (const textNode of textNodes) {
      const value = textNode.nodeValue;
      const parts = segmenter
        ? Array.from(segmenter.segment(value), part => part.segment)
        : Array.from(value);
      const fragment = document.createDocumentFragment();
      for (const part of parts) {
        const glyph = document.createElement('span');
        glyph.className = 'hero-magnetic-glyph';
        glyph.textContent = part;
        fragment.appendChild(glyph);
      }
      textNode.parentNode.replaceChild(fragment, textNode);
    }

    const resetHeadline = () => {
      heroHeadline.querySelectorAll('.hero-magnetic-glyph').forEach((glyph) => {
        glyph.style.left = '0px';
        glyph.style.top = '0px';
      });
    };

    hero.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse' || !heroInView) return;
      const glyphs = heroHeadline.querySelectorAll('.hero-magnetic-glyph');
      for (const glyph of glyphs) {
        const rect = glyph.getBoundingClientRect();
        const dx = rect.left + rect.width / 2 - event.clientX;
        const dy = rect.top + rect.height / 2 - event.clientY;
        const distance = Math.hypot(dx, dy);
        const radius = 82;
        if (distance < radius && distance > 0) {
          const force = (1 - distance / radius) * 5;
          glyph.style.left = (dx / distance * force).toFixed(2) + 'px';
          glyph.style.top = (dy / distance * force).toFixed(2) + 'px';
        } else {
          glyph.style.left = '0px';
          glyph.style.top = '0px';
        }
      }
    }, { passive: true });

    hero.addEventListener('pointerleave', resetHeadline);
  }

  // Pause CSS animations & canvas loop when hero is scrolled out of view
  if (typeof IntersectionObserver === 'function') {
    const viewObserver = new IntersectionObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      heroInView = entry.isIntersecting;
      hero.classList.toggle('is-offscreen', !heroInView);
    }, { threshold: 0.05 });
    viewObserver.observe(hero);
  }

  // Subtle 3D tilt for the hero smartphone showcase and search bar (desktop fine-pointer only)
  const phoneTilt = document.getElementById('heroPhoneTilt');
  const floatingLayer = document.getElementById('heroFloatingApps');
  const searchForm = hero.querySelector('.hero-search-form');

  if (desktopPointer.matches && !reducedMotion.matches) {
    if (phoneTilt) {
      hero.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'mouse' || !heroInView) return;
        const rect = hero.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const nx = Math.max(-0.5, Math.min(0.5, (event.clientX - rect.left) / rect.width - 0.5));
        const ny = Math.max(-0.5, Math.min(0.5, (event.clientY - rect.top) / rect.height - 0.5));
        const tiltY = nx * 7.5;
        const tiltX = -ny * 5.5;
        phoneTilt.style.setProperty('--hero-tilt-x', tiltX.toFixed(2) + 'deg');
        phoneTilt.style.setProperty('--hero-tilt-y', tiltY.toFixed(2) + 'deg');
        if (floatingLayer) {
          floatingLayer.style.transform = `translate3d(${(nx * -8).toFixed(1)}px, ${(ny * -6).toFixed(1)}px, 0)`;
        }
      }, { passive: true });

      hero.addEventListener('pointerleave', () => {
        phoneTilt.style.setProperty('--hero-tilt-x', '0deg');
        phoneTilt.style.setProperty('--hero-tilt-y', '0deg');
        if (floatingLayer) {
          floatingLayer.style.transform = 'translate3d(0, 0, 0)';
        }
      });
    }

    if (searchForm) {
      searchForm.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'mouse') return;
        const rect = searchForm.getBoundingClientRect();
        const nx = (event.clientX - rect.left) / rect.width - 0.5;
        const ny = (event.clientY - rect.top) / rect.height - 0.5;
        searchForm.style.setProperty('--hero-tilt-x', (-ny * 2.2).toFixed(2) + 'deg');
        searchForm.style.setProperty('--hero-tilt-y', (nx * 2.2).toFixed(2) + 'deg');
        searchForm.classList.add('hero-tilt-active');
      }, { passive: true });

      searchForm.addEventListener('pointerleave', () => {
        searchForm.classList.remove('hero-tilt-active');
        searchForm.style.setProperty('--hero-tilt-x', '0deg');
        searchForm.style.setProperty('--hero-tilt-y', '0deg');
      });
    }
  }

  // Interactive ambient dot grid on desktop canvas
  if (!desktopPointer.matches || reducedMotion.matches) return;
  const canvas = hero.querySelector('.ml-pf-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  const GAP = 22;
  const RADIUS = 128;
  const FORCE = 5.4;
  const SPRING = 0.08;
  const FRICTION = 0.84;

  let dots = [];
  let width = 0;
  let height = 0;
  let mouseX = -9999;
  let mouseY = -9999;
  let running = false;
  let frame = 0;
  let dpr = 1;

  function readAccentColors() {
    const styles = getComputedStyle(document.documentElement);
    const accent = styles.getPropertyValue('--accent').trim() || '#2DD4BF';
    const muted = styles.getPropertyValue('--muted').trim() || '#7B889D';
    return { accent, muted };
  }

  function draw() {
    const { accent, muted } = readAccentColors();
    ctx.clearRect(0, 0, width, height);
    for (const dot of dots) {
      const travel = Math.min(Math.hypot(dot.x - dot.homeX, dot.y - dot.homeY) / 16, 1);
      ctx.fillStyle = travel > 0.2 ? accent : muted;
      ctx.globalAlpha = 0.16 + travel * 0.56;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, 1.2 + travel * 1.6, 0, Math.PI * 2);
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
    if (!heroInView) {
      running = false;
      frame = 0;
      return;
    }
    let moving = false;
    for (const dot of dots) {
      const dx = dot.x - mouseX;
      const dy = dot.y - mouseY;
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
          Math.abs(dot.x - dot.homeX) + Math.abs(dot.y - dot.homeY) > 0.1) {
        moving = true;
      }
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
    if (!running && heroInView) {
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

  if (typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(build);
    observer.observe(hero);
  }
  build();
})();