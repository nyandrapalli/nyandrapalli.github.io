const progress = document.querySelector('.reading-progress');
const year = document.querySelector('#year');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (year) year.textContent = new Date().getFullYear();

if (progress) {
  let scheduled = false;
  const updateProgress = () => {
    const distance = document.documentElement.scrollHeight - window.innerHeight;
    const amount = distance > 0 ? Math.min(1, Math.max(0, window.scrollY / distance)) : 0;
    progress.style.transform = 'scaleX(' + amount + ')';
    scheduled = false;
  };
  window.addEventListener('scroll', () => {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(updateProgress);
    }
  }, { passive: true });
  updateProgress();
}

document.querySelectorAll('.mobile-nav a').forEach((link) => {
  link.addEventListener('click', () => {
    const menu = link.closest('details');
    if (menu) menu.open = false;
  });
});

// Editorial scroll-reveal choreography
if (!reducedMotion && 'IntersectionObserver' in window) {
  const revealGroups = [
    '.impact-item',
    '.research-card',
    '.agenda-list > div',
    '.paper',
    '.experience-row',
    '.art-card',
    '.competency-card',
    '.cv-item'
  ];

  const targets = [];
  revealGroups.forEach((selector) => {
    const nodes = Array.from(document.querySelectorAll(selector));
    nodes.forEach((node, idx) => {
      node.classList.add('reveal');
      node.style.setProperty('--delay', Math.min(idx % 4, 3) * 75 + 'ms');
      targets.push(node);
    });
  });

  if (targets.length) {
    document.documentElement.classList.add('has-motion');
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -36px 0px' });

    targets.forEach((el) => observer.observe(el));
  }
}

// Interactive optical-trap / shear physics on hero synthetic cell (direct pointer interaction)
const visualFrame = document.querySelector('[data-interactive-cell]');
if (visualFrame && window.matchMedia('(pointer: fine)').matches) {
  const svg = visualFrame.querySelector('#hero-cell');
  const membraneLayer = svg ? svg.querySelector('[data-membrane-layer]') : null;
  const trapCursor = svg ? svg.querySelector('.cell-trap-cursor') : null;
  const vesicles = svg ? Array.from(svg.querySelectorAll('[data-vesicle]')) : [];

  if (svg && membraneLayer && vesicles.length) {
    const state = {
      active: false,
      targetX: 0,
      targetY: 0,
      curX: 0,
      curY: 0,
      svgX: 310,
      svgY: 310,
      rafId: 0
    };

    const vesiclesMeta = vesicles.map((el) => ({
      el,
      cx: parseFloat(el.getAttribute('data-cx') || '310'),
      cy: parseFloat(el.getAttribute('data-cy') || '310'),
      mobility: parseFloat(el.getAttribute('data-mobility') || '0.18'),
      x: 0,
      y: 0
    }));

    const tick = () => {
      const ease = state.active ? 0.12 : 0.08;
      state.curX += (state.targetX - state.curX) * ease;
      state.curY += (state.targetY - state.curY) * ease;

      // Subtle membrane tension / shear perturbation around center
      const mx = state.curX * 8;
      const my = state.curY * 8;
      const dist = Math.hypot(state.curX, state.curY);
      const sx = 1 + dist * 0.022;
      const sy = 1 - dist * 0.015;
      membraneLayer.setAttribute(
        'transform',
        'translate(' + mx.toFixed(2) + ' ' + my.toFixed(2) + ') translate(310 310) scale(' + sx.toFixed(4) + ' ' + sy.toFixed(4) + ') translate(-310 -310)'
      );

      // Stokes-like size-dependent subcompartment drift toward optical-trap focus
      let maxDelta = Math.abs(state.targetX - state.curX) + Math.abs(state.targetY - state.curY);
      vesiclesMeta.forEach((v) => {
        const dx = state.active ? (state.svgX - v.cx) * v.mobility : 0;
        const dy = state.active ? (state.svgY - v.cy) * v.mobility : 0;
        const clamped = Math.hypot(dx, dy);
        const limit = 26;
        const factor = clamped > limit ? limit / clamped : 1;
        const tx = dx * factor;
        const ty = dy * factor;
        v.x += (tx - v.x) * 0.1;
        v.y += (ty - v.y) * 0.1;
        maxDelta += Math.abs(tx - v.x) + Math.abs(ty - v.y);
        v.el.setAttribute('transform', 'translate(' + v.x.toFixed(2) + ' ' + v.y.toFixed(2) + ')');
      });

      if (trapCursor) {
        trapCursor.setAttribute('transform', 'translate(' + state.svgX.toFixed(1) + ' ' + state.svgY.toFixed(1) + ')');
      }

      if (state.active || maxDelta > 0.08) {
        state.rafId = requestAnimationFrame(tick);
      } else {
        state.rafId = 0;
      }
    };

    const ensureRunning = () => {
      if (!state.rafId) state.rafId = requestAnimationFrame(tick);
    };

    visualFrame.addEventListener('pointermove', (e) => {
      const rect = svg.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      state.active = true;
      state.targetX = Math.max(-1, Math.min(1, nx));
      state.targetY = Math.max(-1, Math.min(1, ny));
      state.svgX = 310 + state.targetX * 155;
      state.svgY = 310 + state.targetY * 155;
      visualFrame.classList.add('is-interacting');
      ensureRunning();
    });

    visualFrame.addEventListener('pointerleave', () => {
      state.active = false;
      state.targetX = 0;
      state.targetY = 0;
      visualFrame.classList.remove('is-interacting');
      ensureRunning();
    });
  }
}

// Thematic filter for publications.html with smooth reveal transition
const filterBar = document.querySelector('[data-pub-filters]');
if (filterBar) {
  const buttons = Array.from(filterBar.querySelectorAll('button[data-filter]'));
  const sections = Array.from(document.querySelectorAll('.publication-section'));
  const entries = Array.from(document.querySelectorAll('.publication-entry'));
  const status = document.querySelector('[data-filter-status]');

  const applyFilter = (category) => {
    let visibleCount = 0;
    entries.forEach((entry) => {
      const tags = (entry.getAttribute('data-tags') || '').split(/\s+/).filter(Boolean);
      const match = category === 'all' || tags.includes(category);
      entry.hidden = !match;
      if (match) {
        visibleCount += 1;
        if (!reducedMotion) {
          entry.classList.remove('is-filtered-in');
          void entry.offsetWidth;
          entry.classList.add('is-filtered-in');
        }
      }
    });

    sections.forEach((section) => {
      const anyVisible = Array.from(section.querySelectorAll('.publication-entry')).some((el) => !el.hidden);
      section.hidden = !anyVisible;
    });

    buttons.forEach((btn) => {
      const active = btn.getAttribute('data-filter') === category;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    if (status) {
      status.textContent = 'Showing ' + visibleCount + ' of ' + entries.length + ' selected publications.';
    }
  };

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => applyFilter(btn.getAttribute('data-filter') || 'all'));
  });
}

// Active section scroll-spy for CV jump navigation
const jumpLinks = Array.from(document.querySelectorAll('.cv-jump-list a[href^="#"]'));
if (jumpLinks.length && 'IntersectionObserver' in window) {
  const linkById = new Map();
  const observedSections = [];
  jumpLinks.forEach((link) => {
    const id = link.getAttribute('href').slice(1);
    const sec = document.getElementById(id);
    if (sec) {
      linkById.set(id, link);
      observedSections.push(sec);
    }
  });

  if (observedSections.length) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          jumpLinks.forEach((l) => l.classList.remove('is-active'));
          const activeLink = linkById.get(entry.target.id);
          if (activeLink) activeLink.classList.add('is-active');
        }
      });
    }, { rootMargin: '-20% 0px -65% 0px', threshold: 0 });

    observedSections.forEach((sec) => spy.observe(sec));
  }
}

// Print / Save as PDF trigger on CV page
document.querySelectorAll('[data-print-cv]').forEach((btn) => {
  btn.addEventListener('click', () => window.print());
});
