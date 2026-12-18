/* Nasser Apps — interactive desktop hero particle field, kinetic letter hover,
   3D phone & orbital ring sway, header transparency state & offscreen pause.
   Desktop pointer interaction only; mobile and reduced-motion stay lightweight. */
(() => {
  // Lightweight transparent-header scroll state
  const siteHeader = document.querySelector('.site-header');
  if (siteHeader) {
    const syncHeaderScroll = () => {
      siteHeader.classList.toggle('is-scrolled', window.scrollY > 48);
    };
    window.addEventListener('scroll', syncHeaderScroll, { passive: true });
    syncHeaderScroll();
  }

  const hero = document.querySelector('.hero');
  if (!hero) return;

  const desktopPointer = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 980px)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let heroInView = true;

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

  // Dynamic per-letter kinetic separation on hover (preserves connected Arabic at rest)
  const heroHeadline = hero.querySelector('.hero-copy h1');
  const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
  // Arabic letters that do NOT connect to the following letter (right-joining only)
  const ARABIC_RIGHT_JOIN_ONLY = new Set(['ا', 'أ', 'إ', 'آ', 'ٱ', 'د', 'ذ', 'ر', 'ز', 'و', 'ؤ', 'ة', 'ى', 'ء']);
  const ARABIC_NON_JOIN_RE = /[\u0621\u064B-\u065F\u0670\u06D6-\u06ED]/;

  function splitGraphemes(text) {
    if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
      const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
      return Array.from(seg.segment(text), (s) => s.segment);
    }
    return Array.from(text);
  }

  function isDualJoiningArabic(ch) {
    const base = ch.replace(/[\u064B-\u065F\u0670]/g, '');
    if (!base) return false;
    if (!ARABIC_CHAR_RE.test(base)) return false;
    if (ARABIC_NON_JOIN_RE.test(base)) return false;
    return !ARABIC_RIGHT_JOIN_ONLY.has(base);
  }

  function buildKineticHeadline() {
    if (!heroHeadline || !desktopPointer.matches || reducedMotion.matches) return;

    // Tear down any previous kinetic wrappers cleanly first
    heroHeadline.querySelectorAll('.hero-kinetic-word').forEach((w) => {
      w.replaceWith(document.createTextNode(w.dataset.rawText || w.textContent || ''));
    });
    heroHeadline.normalize();

    const walker = document.createTreeWalker(heroHeadline, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
      if (walker.currentNode.nodeValue && walker.currentNode.nodeValue.trim()) {
        nodes.push(walker.currentNode);
      }
    }

    const words = [];
    nodes.forEach((node) => {
      const fragment = document.createDocumentFragment();
      node.nodeValue.split(/(\s+)/u).forEach((part) => {
        if (!part) return;
        if (/^\s+$/u.test(part)) {
          fragment.appendChild(document.createTextNode(part));
        } else {
          const wordSpan = document.createElement('span');
          wordSpan.className = 'hero-kinetic-word';
          wordSpan.dataset.rawText = part;
          wordSpan.dataset.isArabic = ARABIC_CHAR_RE.test(part) ? '1' : '0';
          wordSpan.textContent = part;
          fragment.appendChild(wordSpan);
          words.push(wordSpan);
        }
      });
      node.parentNode.replaceChild(fragment, node);
    });

    return words;
  }

  function explodeWordIntoLetters(wordEl) {
    if (wordEl.dataset.split === '1') return;
    const raw = wordEl.dataset.rawText || wordEl.textContent || '';
    const isArabic = wordEl.dataset.isArabic === '1';
    const chars = splitGraphemes(raw);
    if (chars.length <= 1) return;

    const frag = document.createDocumentFragment();
    chars.forEach((ch, idx) => {
      const span = document.createElement('span');
      span.className = 'hero-kinetic-glyph';
      if (isArabic) {
        const prev = idx > 0 ? chars[idx - 1] : '';
        const next = idx < chars.length - 1 ? chars[idx + 1] : '';
        const joinBefore = prev && isDualJoiningArabic(prev) && ARABIC_CHAR_RE.test(ch.replace(/[\u064B-\u065F\u0670]/g, ''));
        const joinAfter = next && isDualJoiningArabic(ch) && ARABIC_CHAR_RE.test(next.replace(/[\u064B-\u065F\u0670]/g, ''));
        span.textContent = `${joinBefore ? '\u200D' : ''}${ch}${joinAfter ? '\u200D' : ''}`;
      } else {
        span.textContent = ch;
      }
      frag.appendChild(span);
    });

    wordEl.textContent = '';
    wordEl.appendChild(frag);
    wordEl.dataset.split = '1';
    wordEl.classList.add('is-separated');
  }

  function collapseWord(wordEl) {
    if (wordEl.dataset.split !== '1') return;
    wordEl.textContent = wordEl.dataset.rawText || '';
    wordEl.dataset.split = '0';
    wordEl.classList.remove('is-separated');
    wordEl.style.transform = '';
  }

  let kineticWords = [];
  if (heroHeadline && desktopPointer.matches && !reducedMotion.matches) {
    kineticWords = buildKineticHeadline() || [];

    window.addEventListener('nasser:hero-copy-updated', () => {
      kineticWords = buildKineticHeadline() || [];
    });

    const GLYPH_RADIUS = 135;
    const WORD_ACTIVATE_RADIUS = 165;

    const updateKineticHeadline = (clientX, clientY) => {
      const headlineRect = heroHeadline.getBoundingClientRect();
      const pad = WORD_ACTIVATE_RADIUS;
      const nearHeadline =
        clientX >= headlineRect.left - pad &&
        clientX <= headlineRect.right + pad &&
        clientY >= headlineRect.top - pad &&
        clientY <= headlineRect.bottom + pad;

      if (!nearHeadline) {
        kineticWords.forEach((w) => {
          collapseWord(w);
          w.style.transform = '';
        });
        return;
      }

      kineticWords.forEach((word) => {
        const wRect = word.getBoundingClientRect();
        const wCx = wRect.left + wRect.width / 2;
        const wCy = wRect.top + wRect.height / 2;
        const wDist = Math.hypot(wCx - clientX, wCy - clientY);

        if (wDist < WORD_ACTIVATE_RADIUS) {
          explodeWordIntoLetters(word);
          const glyphs = word.querySelectorAll('.hero-kinetic-glyph');
          if (glyphs.length) {
            glyphs.forEach((glyph, idx) => {
              const gRect = glyph.getBoundingClientRect();
              const dx = gRect.left + gRect.width / 2 - clientX;
              const dy = gRect.top + gRect.height / 2 - clientY;
              const dist = Math.hypot(dx, dy);
              if (dist < GLYPH_RADIUS && dist > 0.01) {
                const power = Math.pow(1 - dist / GLYPH_RADIUS, 1.35);
                const push = power * 18;
                const tx = (dx / dist) * push;
                const ty = (dy / dist) * push - power * 5;
                const rot = ((idx % 2 === 0 ? 1 : -1) * power * 14) + (dx / dist) * power * 8;
                const scale = 1 + power * 0.14;
                glyph.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
                glyph.classList.add('is-active');
              } else {
                glyph.style.transform = 'translate3d(0, 0, 0) rotate(0deg) scale(1)';
                glyph.classList.remove('is-active');
              }
            });
          } else {
            const power = 1 - wDist / WORD_ACTIVATE_RADIUS;
            word.style.transform = `translate3d(${((wCx - clientX) / Math.max(wDist, 1) * power * 10).toFixed(2)}px, ${((wCy - clientY) / Math.max(wDist, 1) * power * 8).toFixed(2)}px, 0)`;
          }
        } else {
          collapseWord(word);
        }
      });
    };

    const resetKineticHeadline = () => {
      kineticWords.forEach((word) => {
        collapseWord(word);
        word.style.transform = '';
      });
    };

    hero.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse' || !heroInView) return;
      updateKineticHeadline(event.clientX, event.clientY);
    }, { passive: true });

    hero.addEventListener('pointerleave', resetKineticHeadline);
  }

  // Dynamic 3D sway for the hero smartphone AND the background circle/rings following the mouse
  const phoneStage = hero.querySelector('.hero-phone-stage');
  const phoneTilt = document.getElementById('heroPhoneTilt');
  const waveRings = hero.querySelector('.hero-wave-rings');
  const ambientGlow = hero.querySelector('.hero-ambient-glow');
  const floatingLayer = document.getElementById('heroFloatingApps');
  const searchForm = hero.querySelector('.hero-search-form');

  if (desktopPointer.matches && !reducedMotion.matches) {
    if (phoneStage && phoneTilt) {
      let targetRx = 0, targetRy = 0, targetPx = 0, targetPy = 0;
      let targetRingX = 0, targetRingY = 0, targetRingRx = 0, targetRingRy = 0;
      let curRx = 0, curRy = 0, curPx = 0, curPy = 0;
      let curRingX = 0, curRingY = 0, curRingRx = 0, curRingRy = 0;
      let swayRaf = 0;

      const stepSway = () => {
        const ease = 0.14;
        curRx += (targetRx - curRx) * ease;
        curRy += (targetRy - curRy) * ease;
        curPx += (targetPx - curPx) * ease;
        curPy += (targetPy - curPy) * ease;
        curRingX += (targetRingX - curRingX) * ease;
        curRingY += (targetRingY - curRingY) * ease;
        curRingRx += (targetRingRx - curRingRx) * ease;
        curRingRy += (targetRingRy - curRingRy) * ease;

        phoneTilt.style.setProperty('--hero-tilt-x', `${curRx.toFixed(2)}deg`);
        phoneTilt.style.setProperty('--hero-tilt-y', `${curRy.toFixed(2)}deg`);
        phoneTilt.style.setProperty('--hero-shift-x', `${curPx.toFixed(2)}px`);
        phoneTilt.style.setProperty('--hero-shift-y', `${curPy.toFixed(2)}px`);

        if (waveRings) {
          waveRings.style.setProperty('--ring-shift-x', `${curRingX.toFixed(2)}px`);
          waveRings.style.setProperty('--ring-shift-y', `${curRingY.toFixed(2)}px`);
          waveRings.style.setProperty('--ring-tilt-x', `${curRingRx.toFixed(2)}deg`);
          waveRings.style.setProperty('--ring-tilt-y', `${curRingRy.toFixed(2)}deg`);
        }

        if (ambientGlow) {
          ambientGlow.style.setProperty('--glow-shift-x', `${(curRingX * 1.35).toFixed(2)}px`);
          ambientGlow.style.setProperty('--glow-shift-y', `${(curRingY * 1.35).toFixed(2)}px`);
        }

        if (floatingLayer) {
          floatingLayer.style.transform = `translate3d(${(-curPx * 0.95).toFixed(2)}px, ${(-curPy * 0.85).toFixed(2)}px, 0)`;
        }

        const delta =
          Math.abs(targetRx - curRx) +
          Math.abs(targetRy - curRy) +
          Math.abs(targetPx - curPx) +
          Math.abs(targetPy - curPy) +
          Math.abs(targetRingX - curRingX) +
          Math.abs(targetRingY - curRingY);

        if (delta > 0.02 && heroInView) {
          swayRaf = requestAnimationFrame(stepSway);
        } else {
          swayRaf = 0;
        }
      };

      const kickSway = () => {
        if (!swayRaf && heroInView) {
          swayRaf = requestAnimationFrame(stepSway);
        }
      };

      const handleHeroPointer = (event) => {
        if (event.pointerType !== 'mouse' || !heroInView) return;
        const stageRect = phoneStage.getBoundingClientRect();
        const overStage =
          event.clientX >= stageRect.left - 36 &&
          event.clientX <= stageRect.right + 36 &&
          event.clientY >= stageRect.top - 36 &&
          event.clientY <= stageRect.bottom + 36;

        if (overStage && stageRect.width && stageRect.height) {
          const sx = Math.max(-0.6, Math.min(0.6, (event.clientX - stageRect.left) / stageRect.width - 0.5));
          const sy = Math.max(-0.6, Math.min(0.6, (event.clientY - stageRect.top) / stageRect.height - 0.5));
          targetRy = sx * 30;
          targetRx = -sy * 26;
          targetPx = sx * 22;
          targetPy = sy * 18;
          targetRingX = sx * 30;
          targetRingY = sy * 24;
          targetRingRx = -sy * 18;
          targetRingRy = sx * 20;
          phoneStage.classList.add('is-pointer-active');
        } else {
          const rect = hero.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const nx = Math.max(-0.5, Math.min(0.5, (event.clientX - rect.left) / rect.width - 0.5));
          const ny = Math.max(-0.5, Math.min(0.5, (event.clientY - rect.top) / rect.height - 0.5));
          targetRy = nx * 13;
          targetRx = -ny * 10;
          targetPx = nx * 10;
          targetPy = ny * 8;
          targetRingX = nx * 16;
          targetRingY = ny * 13;
          targetRingRx = -ny * 8;
          targetRingRy = nx * 10;
          phoneStage.classList.remove('is-pointer-active');
        }
        kickSway();
      };

      hero.addEventListener('pointermove', handleHeroPointer, { passive: true });
      hero.addEventListener('pointerleave', () => {
        targetRx = 0;
        targetRy = 0;
        targetPx = 0;
        targetPy = 0;
        targetRingX = 0;
        targetRingY = 0;
        targetRingRx = 0;
        targetRingRy = 0;
        phoneStage.classList.remove('is-pointer-active');
        kickSway();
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

  // Interactive ambient dot grid on desktop canvas — wider cursor halo & clearer dots
  if (!desktopPointer.matches || reducedMotion.matches) return;
  const canvas = hero.querySelector('.ml-pf-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  const GAP = 24;
  const RADIUS = 158;
  const FORCE = 3.65;
  const SPRING = 0.095;
  const FRICTION = 0.85;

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
      const disp = Math.hypot(dot.x - dot.homeX, dot.y - dot.homeY);
      const travel = Math.min(disp / 11, 1);
      const distToMouse = mouseX > -9999 ? Math.hypot(dot.x - mouseX, dot.y - mouseY) : 9999;
      const prox = distToMouse < RADIUS ? 1 - distToMouse / RADIUS : 0;
      const intensity = Math.max(travel, prox * 0.92);

      if (intensity > 0.14) {
        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.22 + intensity * 0.66;
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, 1.35 + intensity * 1.55, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = muted;
        ctx.globalAlpha = 0.18 + intensity * 0.28;
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, 1.15 + intensity * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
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