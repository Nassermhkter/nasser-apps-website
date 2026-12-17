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


  // Character-level magnetic interaction. Grapheme spans remain inline so Arabic shaping stays connected.
  const headline = hero.querySelector('.hero-copy h1');
  if (headline) {
    const desktopWords = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 980px)');
    if (desktopWords.matches && !reducedMotion.matches && typeof Intl.Segmenter === 'function') {
      let glyphs = [];
      let pointerX = -10000, pointerY = -10000;
      let wordRunning = false;
      let sourceText = '';

      const segmenter = new Intl.Segmenter('ar', { granularity: 'grapheme' });
      const GLYPH_RADIUS = 72, GLYPH_FORCE = 10, GLYPH_SPRING = 0.19, GLYPH_FRICTION = 0.68;

      function prepareGlyphs() {
        const nextText = headline.textContent || '';
        if (!nextText.trim() || nextText === sourceText) return;
        sourceText = nextText;
        headline.setAttribute('aria-label', sourceText);
        headline.replaceChildren();
        glyphs = [];

        for (const part of segmenter.segment(sourceText)) {
          const character = part.segment;
          if (/^\\s+$/u.test(character)) {
            headline.appendChild(document.createTextNode(character));
            continue;
          }
          const span = document.createElement('span');
          span.className = 'hero-magnetic-glyph';
          span.setAttribute('aria-hidden', 'true');
          span.textContent = character;
          headline.appendChild(span);
          glyphs.push({ el: span, x: 0, y: 0, vx: 0, vy: 0 });
        }
      }

      function animateGlyphs() {
        let moving = false;
        const bounds = headline.getBoundingClientRect();
        for (const glyph of glyphs) {
          const rect = glyph.el.getBoundingClientRect();
          const cx = rect.left + rect.width / 2 - bounds.left;
          const cy = rect.top + rect.height / 2 - bounds.top;
          const dx = cx - pointerX, dy = cy - pointerY;
          const distance = Math.hypot(dx, dy);
          let targetX = 0, targetY = 0;
          if (distance < GLYPH_RADIUS && distance > 0) {
            const strength = Math.pow(1 - distance / GLYPH_RADIUS, 1.45) * GLYPH_FORCE;
            targetX = (dx / distance) * strength;
            targetY = (dy / distance) * strength;
          }
          glyph.vx = (glyph.vx + (targetX - glyph.x) * GLYPH_SPRING) * GLYPH_FRICTION;
          glyph.vy = (glyph.vy + (targetY - glyph.y) * GLYPH_SPRING) * GLYPH_FRICTION;
          glyph.x += glyph.vx;
          glyph.y += glyph.vy;
          glyph.el.style.left = glyph.x.toFixed(2) + 'px';
          glyph.el.style.top = glyph.y.toFixed(2) + 'px';
          if (Math.abs(glyph.vx) + Math.abs(glyph.vy) > 0.025 ||
              Math.abs(glyph.x - targetX) + Math.abs(glyph.y - targetY) > 0.08) moving = true;
        }
        if (moving || pointerX > -9999) {
          requestAnimationFrame(animateGlyphs);
        } else {
          wordRunning = false;
        }
      }

      function kickGlyphs() {
        if (!wordRunning) {
          wordRunning = true;
          requestAnimationFrame(animateGlyphs);
        }
      }

      prepareGlyphs();
      headline.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'mouse') return;
        const rect = headline.getBoundingClientRect();
        pointerX = event.clientX - rect.left;
        pointerY = event.clientY - rect.top;
        kickGlyphs();
      }, { passive: true });
      headline.addEventListener('pointerleave', () => {
        pointerX = -10000;
        pointerY = -10000;
        kickGlyphs();
      });

      const textObserver = new MutationObserver(() => {
        const currentText = headline.textContent || '';
        if (currentText !== sourceText) {
          prepareGlyphs();
          pointerX = -10000;
          pointerY = -10000;
        }
      });
      textObserver.observe(headline, { childList: true, characterData: true, subtree: true });
    }
  }


  // Subtle 3D tilt for the hero showcase card and search bar.
  const tiltTargets = hero.querySelectorAll('.hero-panel, .hero-search-form');
  if (!reducedMotion.matches && window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 980px)').matches) {
    tiltTargets.forEach((target) => {
      target.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'mouse') return;
        const rect = target.getBoundingClientRect();
        const nx = (event.clientX - rect.left) / rect.width - 0.5;
        const ny = (event.clientY - rect.top) / rect.height - 0.5;
        const maxTilt = target.classList.contains('hero-panel') ? 3.2 : 2.1;
        const rotateY = nx * maxTilt * 2;
        const rotateX = -ny * maxTilt * 2;
        target.style.setProperty('--hero-tilt-x', rotateX.toFixed(2) + 'deg');
        target.style.setProperty('--hero-tilt-y', rotateY.toFixed(2) + 'deg');
        target.classList.add('hero-tilt-active');
      }, { passive: true });

      target.addEventListener('pointerleave', () => {
        target.classList.remove('hero-tilt-active');
        target.style.setProperty('--hero-tilt-x', '0deg');
        target.style.setProperty('--hero-tilt-y', '0deg');
      });
    });
  }

  const observer = new ResizeObserver(build);
  observer.observe(hero);
  build();
})();