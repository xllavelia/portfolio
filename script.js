/* ═══════════════════════════════════════════════════════
   XAVERO — motion & interaction
   Vanilla JS. No dependencies. Petals included.
   ═══════════════════════════════════════════════════════ */
(() => {
  'use strict';

  const $  = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;

  /* ───────── preloader ───────── */
  const preloader = $('#preloader');
  const loadCount = $('#loadCount');
  const loadBar = $('#loadBar');
  const body = document.body;

  let progress = 0;
  let loaded = false;
  let done = false;

  const setProgress = (v) => {
    progress = clamp(v, 0, 100);
    if (loadCount) loadCount.textContent = String(Math.round(progress)).padStart(2, '0');
    if (loadBar) loadBar.style.width = progress + '%';
  };

  const finishLoading = () => {
    if (done) return;
    done = true;
    setProgress(100);
    setTimeout(() => {
      preloader?.classList.add('is-done');
      body.classList.remove('is-loading');
      body.classList.add('is-ready');
      setTimeout(() => preloader?.remove(), 1500);
    }, 280);
  };

  window.addEventListener('load', () => { loaded = true; });
  if (document.readyState === 'complete') loaded = true;

  const preStart = performance.now();
  const tickLoad = (now) => {
    const elapsed = now - preStart;
    const cap = loaded ? 100 : 88;
    const target = Math.min(cap, (elapsed / 1700) * 100);
    setProgress(lerp(progress, target, 0.12));
    if (progress > 99.2 && loaded) { setProgress(100); finishLoading(); return; }
    if (elapsed > 2600) { setProgress(100); finishLoading(); return; }
    requestAnimationFrame(tickLoad);
  };
  requestAnimationFrame(tickLoad);
  setProgress(6);

  /* ───────── nav + menu ───────── */
  const nav = $('#nav');
  const menu = $('#menuOverlay');
  const menuBtn = $('#menuBtn');
  const menuLabel = $('.menu-btn__label');
  let menuOpen = false;

  const setMenu = (open) => {
    if (!menu || !menuBtn) return;
    menuOpen = open;
    menu.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-hidden', String(!open));
    body.classList.toggle('menu-open', open);
    body.style.overflow = open ? 'hidden' : '';
    if (menuLabel) menuLabel.textContent = open ? 'Close' : 'Menu';
  };

  menuBtn?.addEventListener('click', () => setMenu(!menuOpen));
  $$('.menu__links a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  $$('.menu__small').forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen) setMenu(false); });

  /* ───────── local clock ───────── */
  const pad2 = n => String(n).padStart(2, '0');
  const clocks = [$('#localClock'), $('#menuClock')].filter(Boolean);
  const updateClock = () => {
    const d = new Date();
    const t = `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
    if ($('#localClock')) $('#localClock').textContent = `LOCAL ${t}`;
    if ($('#menuClock')) $('#menuClock').textContent = t;
  };
  updateClock();
  setInterval(updateClock, 1000);

  /* ───────── scroll progress / nav state ───────── */
  const scrollBar = $('#scrollBar');
  const onScroll = () => {
    const sc = window.scrollY || document.documentElement.scrollTop;
    const h = document.documentElement.scrollHeight - window.innerHeight;
    if (scrollBar) scrollBar.style.width = (h > 0 ? clamp((sc / h) * 100, 0, 100) : 0) + '%';
    nav?.classList.toggle('is-scrolled', sc > 40);
    updateParallax();
  };
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ───────── active section ───────── */
  const navLinks = $$('[data-nav]');
  const sections = $$('main section[id]');
  const setActive = (id) => {
    navLinks.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === '#' + id));
  };
  if ('IntersectionObserver' in window) {
    const secObs = new IntersectionObserver((entries) => {
      entries.forEach(en => { if (en.isIntersecting) setActive(en.target.id); });
    }, { rootMargin: '-42% 0px -48% 0px', threshold: 0 });
    sections.forEach(s => secObs.observe(s));
  }

  /* ───────── reveals ───────── */
  const revealEls = $$('[data-reveal], .section__title, [data-hero-word]');
  if ('IntersectionObserver' in window && !reduced) {
    const revObs = new IntersectionObserver((entries) => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          en.target.classList.add('is-in');
          if (en.target.matches('.about__stats')) animateStats(en.target);
          revObs.unobserve(en.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach(el => revObs.observe(el));
    // stats counter needs its own mark
    const statsEl = $('.about__stats');
    if (statsEl) {
      statsEl.addEventListener('transitionend', () => {}, { once: true });
      const so = new IntersectionObserver((entries) => {
        entries.forEach(en => { if (en.isIntersecting) { animateStats(en.target); so.unobserve(en.target); } });
      }, { threshold: 0.4 });
      so.observe(statsEl);
    }
  } else {
    revealEls.forEach(el => el.classList.add('is-in'));
  }

  function animateStats(root) {
    $$('.stat__num[data-count]', root).forEach((el, i) => {
      if (el.dataset.done) return;
      el.dataset.done = '1';
      const target = parseInt(el.dataset.count, 10);
      const dur = 1300;
      const pad = target < 10;
      const start = performance.now();
      const step = (now) => {
        const p = clamp((now - start) / dur, 0, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        const val = Math.round(target * eased);
        el.textContent = pad ? String(val).padStart(2, '0') : String(val);
        if (p < 1) requestAnimationFrame(step);
      };
      setTimeout(() => requestAnimationFrame(step), i * 130);
    });
  }

  /* ───────── parallax ───────── */
  const parallaxEls = $$('[data-parallax]');
  const mouseEls = $$('[data-mouse]');
  let mouseX = 0, mouseY = 0;
  let curMouseX = 0, curMouseY = 0;

  function updateParallax() {
    if (reduced) return;
    parallaxEls.forEach(el => {
      const img = el.tagName === 'IMG' ? el : el.querySelector('img');
      if (!img) return;
      const speed = parseFloat(el.dataset.parallax || '0');
      const rect = el.getBoundingClientRect();
      const center = rect.top + rect.height / 2 - window.innerHeight / 2;
      const y = -center * speed;
      img.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
    });
  }

  window.addEventListener('pointermove', (e) => {
    if (!finePointer || reduced) return;
    mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
    mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  function mouseLoop() {
    if (reduced) return;
    curMouseX = lerp(curMouseX, mouseX, 0.045);
    curMouseY = lerp(curMouseY, mouseY, 0.045);
    mouseEls.forEach(el => {
      const img = el.tagName === 'IMG' ? el : el.querySelector('img');
      if (!img) return;
      const amt = parseFloat(el.dataset.mouse || '0');
      const tx = curMouseX * amt;
      const ty = curMouseY * amt * 0.6;
      const base = img.style.transform.replace(/translate3d\([^)]*\)/, '').trim();
      img.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) ${base}`;
    });
    requestAnimationFrame(mouseLoop);
  }
  requestAnimationFrame(mouseLoop);

  /* ───────── magnetic buttons ───────── */
  if (finePointer && !reduced) {
    $$('.magnetic').forEach(el => {
      el.style.transition = 'translate .5s cubic-bezier(.16,1,.3,1), border-color .4s, background .4s, color .4s, box-shadow .4s';
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) / (r.width / 2);
        const y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
        el.style.translate = `${(x * 7).toFixed(1)}px ${(y * 6).toFixed(1)}px`;
      });
      el.addEventListener('pointerleave', () => { el.style.translate = '0px 0px'; });
    });
  }

  /* ───────── spotlight cards ───────── */
  $$('[data-spot]').forEach(card => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--mx', '50%');
      card.style.setProperty('--my', '50%');
    });
  });

  /* ───────── subtle tilt ───────── */
  if (finePointer && !reduced) {
    $$('[data-tilt]').forEach(card => {
      const strength = card.classList.contains('core-card') ? 2.2 : 3.2;
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        const lift = card.classList.contains('module') ? 'translateY(-7px)' : 'translateY(-2px)';
        card.style.transform = `perspective(1000px) rotateX(${(-py * strength).toFixed(2)}deg) rotateY(${(px * strength).toFixed(2)}deg) ${lift}`;
      });
      card.addEventListener('pointerleave', () => { card.style.transform = ''; });
    });
  }

  /* ───────── custom cursor ───────── */
  const cursor = $('.cursor');
  const cursorDot = $('.cursor__dot');
  const cursorRing = $('.cursor__ring');
  const cursorLabel = $('.cursor__label');
  let cx = window.innerWidth / 2, cy = window.innerHeight / 2;
  let rx = cx, ry = cy;
  let cursorVisible = false;

  if (cursor && finePointer && !reduced) {
    const move = (e) => {
      cx = e.clientX; cy = e.clientY;
      if (!cursorVisible) {
        cursor.style.opacity = '1';
        cursorVisible = true;
        body.classList.add('cursor-ready');
      }
      if (cursorDot) cursorDot.style.transform = `translate(${cx}px, ${cy}px) translate(-50%,-50%)`;
    };
    window.addEventListener('pointermove', move, { passive: true });

    const cursorTick = () => {
      rx = lerp(rx, cx, 0.16);
      ry = lerp(ry, cy, 0.16);
      if (cursorRing) cursorRing.style.transform = `translate(${rx}px, ${ry}px) translate(-50%,-50%)`;
      requestAnimationFrame(cursorTick);
    };
    requestAnimationFrame(cursorTick);

    const hoverables = $$('a, button, [data-cursor]');
    hoverables.forEach(el => {
      el.addEventListener('pointerenter', () => {
        cursor.classList.add('is-hover');
        const label = el.getAttribute('data-cursor');
        if (label) {
          cursor.classList.add('is-label');
          if (cursorLabel) cursorLabel.textContent = label;
        }
      });
      el.addEventListener('pointerleave', () => {
        cursor.classList.remove('is-hover', 'is-label');
      });
    });

    document.addEventListener('mouseleave', () => {
      cursor.style.opacity = '0';
      cursorVisible = false;
    });
    document.addEventListener('mouseenter', () => {
      if (cursorVisible) cursor.style.opacity = '1';
    });
  }

  /* ───────── to top ───────── */
  $('#toTop')?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  });

  /* ───────── image fallback ───────── */
  $$('img[data-fallback]').forEach(img => {
    img.addEventListener('error', () => {
      img.style.display = 'none';
      img.parentElement?.classList.add('img-missing');
    });
  });

  /* ═════════════════ petals ═════════════════ */
  const canvas = $('#petals');
  if (canvas && !reduced) {
    const ctx = canvas.getContext('2d');
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let W = 0, H = 0;
    let petals = [];
    let bursts = [];
    const colors = ['#f6c2d3', '#fbdde7', '#f0a8c0', '#f7cfdc', '#eeb0c5'];
    let pointer = { x: -9999, y: -9999 };
    let time = 0;
    let hidden = false;

    window.addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
    document.addEventListener('mouseleave', () => { pointer.x = -9999; pointer.y = -9999; });
    document.addEventListener('visibilitychange', () => { hidden = document.hidden; });

    function resize() {
      W = window.innerWidth; H = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildPetals();
    }

    function makePetal(atTop = false) {
      const depth = rand(0.35, 1);
      return {
        x: rand(-30, W + 30),
        y: atTop ? rand(-H * 0.2, -10) : rand(0, H),
        size: rand(4.5, 11) * depth + 2.2,
        vy: rand(0.3, 0.95) * depth + 0.12,
        vx: rand(-0.25, 0.25),
        rot: rand(0, Math.PI * 2),
        vr: rand(-0.012, 0.012),
        sway: rand(0.25, 1.1),
        phase: rand(0, Math.PI * 2),
        swaySpeed: rand(0.004, 0.012),
        alpha: rand(0.3, 0.68) * depth,
        color: colors[Math.floor(Math.random() * colors.length)],
        depth
      };
    }

    function buildPetals() {
      const count = clamp(Math.round(W / 42), 14, 36);
      petals = Array.from({ length: count }, () => makePetal(false));
    }

    function drawPetal(p) {
      const s = p.size;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.alpha;

      const g = ctx.createLinearGradient(0, -s, 0, s);
      g.addColorStop(0, 'rgba(255,248,251,.98)');
      g.addColorStop(0.5, p.color);
      g.addColorStop(1, 'rgba(196,116,143,.32)');
      ctx.fillStyle = g;
      ctx.shadowColor = 'rgba(242,184,202,.28)';
      ctx.shadowBlur = p.depth > 0.7 ? 6 : 2;

      // petal with a notched tip
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.95);
      ctx.bezierCurveTo(s * 0.66, -s * 0.58, s * 0.74, s * 0.18, s * 0.16, s * 0.9);
      ctx.quadraticCurveTo(s * 0.05, s * 0.72, 0, s * 0.62);
      ctx.quadraticCurveTo(-s * 0.05, s * 0.72, -s * 0.16, s * 0.9);
      ctx.bezierCurveTo(-s * 0.74, s * 0.18, -s * 0.66, -s * 0.58, 0, -s * 0.95);
      ctx.closePath();
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.globalAlpha = p.alpha * 0.4;
      ctx.strokeStyle = 'rgba(255,244,248,.7)';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.62);
      ctx.quadraticCurveTo(s * 0.08, 0, 0, s * 0.52);
      ctx.stroke();
      ctx.restore();
    }

    function spawnBurst(x, y) {
      const n = 7;
      for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2);
        const sp = rand(1.2, 3.8);
        bursts.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 0.8,
          size: rand(4, 9),
          rot: rand(0, 6.28),
          vr: rand(-0.1, 0.1),
          life: 1,
          decay: rand(0.012, 0.022),
          color: colors[Math.floor(Math.random() * colors.length)]
        });
      }
      if (bursts.length > 90) bursts = bursts.slice(-90);
    }

    function frame() {
      if (hidden) { requestAnimationFrame(frame); return; }
      ctx.clearRect(0, 0, W, H);
      time += 0.016;

      const wind = Math.sin(time * 0.35) * 0.32 + 0.12;

      for (const p of petals) {
        p.y += p.vy;
        p.phase += p.swaySpeed;
        p.x += Math.sin(p.phase) * p.sway * 0.35 + wind * p.depth + p.vx;
        p.rot += p.vr;

        if (finePointer) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 16000 && d2 > 1) {
            const d = Math.sqrt(d2);
            const f = (1 - d / 126) * 0.9;
            p.x += (dx / d) * f;
            p.y += (dy / d) * f * 0.5;
          }
        }

        if (p.y > H + 30 || p.x < -60 || p.x > W + 60) {
          Object.assign(p, makePetal(true));
        }
        drawPetal(p);
      }

      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.vy += 0.025;
        b.vx *= 0.985;
        b.x += b.vx;
        b.y += b.vy;
        b.rot += b.vr;
        b.life -= b.decay;
        if (b.life <= 0) { bursts.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = b.life * 0.85;
        const s = b.size;
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot);
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, s * 0.5, s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      requestAnimationFrame(frame);
    }

    document.addEventListener('pointerdown', (e) => {
      if (!finePointer) return;
      spawnBurst(e.clientX, e.clientY);
    }, { passive: true });

    resize();
    window.addEventListener('resize', resize);
    requestAnimationFrame(frame);
  }

  /* ───────── initial pass (after all refs exist) ───────── */
  onScroll();

  /* ───────── smooth in-page focus ───────── */
  $$('a[href^="#"]').forEach(a => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (!id || id === '#') return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      const top = target.getBoundingClientRect().top + window.scrollY - 40;
      window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
    });
  });

})();
