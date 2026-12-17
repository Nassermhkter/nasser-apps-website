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


  // Magnetic headline: move whole Arabic words so connected letter shaping stays intact.
  const headline = hero.querySelector('.hero-copy h1');
  if (headline) {
    const desktopWords = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 980px)');
    if (desktopWords.matches && !reducedMotion.matches) {
      let words = [];
      let pointerX = -10000, pointerY = -10000;
      let wordFrame = 0, wordRunning = false, rebuilding = false;
      const WORD_RADIUS = 155, WORD_FORCE = 17, WORD_SPRING = 0.16, WORD_FRICTION = 0.72;

      function prepareHeadline() {
        const original = headline.textContent || '';
        if (!original.trim()) return;
        rebuilding = true;
        headline.setAttribute('aria-label', original);
        const parts = original.match(/\\s+|[^\\s]+/gu) || [];
        headline.replaceChildren();
        words = [];
        for (const part of parts) {
          if (/^\\s+$/u.test(part)) {
            headline.appendChild(document.createTextNode(part));
          } else {
            const span = document.createElement('span');
            span.className = 'hero-magnetic-word';
            span.setAttribute('aria-hidden', 'true');
            span.textContent = part;
            headline.appendChild(span);
            words.push({ el: span, x: 0, y: 0, vx: 0, vy: 0 });
          }
        }
        rebuilding = false;
      }

      function animateWords() {
        let moving = false;
        const bounds = headline.getBoundingClientRect();
        for (const word of words) {
          const rect = word.el.getBoundingClientRect();
          const cx = rect.left + rect.width / 2 - bounds.left;
          const cy = rect.top + rect.height / 2 - bounds.top;
          const dx = cx - pointerX, dy = cy - pointerY;
          const distance = Math.hypot(dx, dy);
          let targetX = 0, targetY = 0;
          if (distance < WORD_RADIUS && distance > 0) {
            const strength = Math.pow(1 - distance / WORD_RADIUS, 1.35) * WORD_FORCE;
            targetX = (dx / distance) * strength;
            targetY = (dy / distance) * strength;
          }
          word.vx = (word.vx + (targetX - word.x) * WORD_SPRING) * WORD_FRICTION;
          word.vy = (word.vy + (targetY - word.y) * WORD_SPRING) * WORD_FRICTION;
          word.x += word.vx;
          word.y += word.vy;
          word.el.style.transform = `translate3d(${word.x.toFixed(2)}px, ${word.y.toFixed(2)}px, 0)`;
          if (Math.abs(word.vx) + Math.abs(word.vy) > 0.025 ||
              Math.abs(word.x - targetX) + Math.abs(word.y - targetY) > 0.08) moving = true;
        }
        if (moving || pointerX > -9999) {
          wordFrame = requestAnimationFrame(animateWords);
        } else {
          wordRunning = false;
          wordFrame = 0;
        }
      }

      function kickWords() {
        if (!wordRunning) {
          wordRunning = true;
          wordFrame = requestAnimationFrame(animateWords);
        }
      }

      prepareHeadline();
      headline.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'mouse') return;
        const rect = headline.getBoundingClientRect();
        pointerX = event.clientX - rect.left;
        pointerY = event.clientY - rect.top;
        kickWords();
      }, { passive: true });
      headline.addEventListener('pointerleave', () => {
        pointerX = -10000;
        pointerY = -10000;
        kickWords();
      });
      const textObserver = new MutationObserver(() => {
        if (rebuilding) return;
        prepareHeadline();
      });
      textObserver.observe(headline, { childList: true, characterData: true, subtree: true });
    }
  }

  const observer = new ResizeObserver(build);
  observer.observe(hero);
  build();
})();