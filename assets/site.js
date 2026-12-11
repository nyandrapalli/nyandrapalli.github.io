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

// Biophysical Canvas 2D looping simulations for the 3 Research Pillar cards
const simContainers = Array.from(document.querySelectorAll('.card-sim[data-sim]'));
if (simContainers.length) {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const smoothstep = (x) => {
    const t = clamp(x, 0, 1);
    return t * t * (3 - 2 * t);
  };
  const easeOutCubic = (x) => {
    const t = clamp(x, 0, 1);
    return 1 - Math.pow(1 - t, 3);
  };
  const posMod = (n, m) => ((n % m) + m) % m;

  const drawLabel = (ctx, text, x, y, color = 'rgba(180,224,218,0.78)', align = 'left', alpha = 1) => {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '600 9.5px ui-monospace, Consolas, monospace';
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    ctx.restore();
  };

  // Helper: tangent-continuous catenoid neck connecting mother circle (0,0,rM) and bud circle (D,0,rB)
  const buildBuddingGeometry = (rM, rB, D, s) => {
    const aM = 0.56 * (1 - 0.54 * s);
    const aB = 1.18 * (1 - 0.62 * s);
    const mx = rM * Math.cos(aM);
    const my = rM * Math.sin(aM);
    const bx = D - rB * Math.cos(aB);
    const by = rB * Math.sin(aB);
    const chord = Math.hypot(bx - mx, by - my);
    const h = chord * (0.36 + 0.06 * s);

    // Upper neck tangents: leaving mother clockwise at -aM, entering bud clockwise at pi+aB
    const tMx = Math.sin(aM);
    const tMy = Math.cos(aM);
    const tBx = Math.sin(aB);
    const tBy = -Math.cos(aB);

    return {
      aM, aB, mx, my, bx, by,
      c1x: mx + tMx * h, c1y: -my + tMy * h,
      c2x: bx - tBx * h, c2y: -by - tBy * h
    };
  };

  // Simulation 1: Smooth asymmetric two-color lipid bilayer with catenoid domain budding
  const drawAsymmetricBudding = (ctx, w, h, elapsedMs) => {
    const period = 7600;
    const u = posMod(elapsedMs, period) / period;

    // Soft confocal lab background
    const bg = ctx.createRadialGradient(w * 0.43, h * 0.54, 10, w * 0.45, h * 0.54, Math.max(w, h) * 0.72);
    bg.addColorStop(0, '#14414b');
    bg.addColorStop(0.55, '#0a2530');
    bg.addColorStop(1, '#06161f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle micron reticle
    ctx.strokeStyle = 'rgba(145,242,211,0.045)';
    ctx.lineWidth = 1;
    for (let x = 24; x < w; x += 28) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 24; y < h; y += 28) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    const cx = w * 0.41;
    const cy = h * 0.55;
    const baseR = Math.min(w, h) * 0.295;
    const gap = 5.4;
    const budAngle = -0.32;
    const breathe = Math.sin(elapsedMs * 0.0022) * 0.65;

    // Smooth phase curves
    const nucP = u < 0.24 ? smoothstep(u / 0.24) : 1;
    const budP = u < 0.24 ? 0 : (u < 0.64 ? smoothstep((u - 0.24) / 0.40) : 1);
    const detached = u >= 0.64;
    const driftP = detached ? easeOutCubic((u - 0.64) / 0.26) : 0;
    const fadeOut = u > 0.86 ? 1 - smoothstep((u - 0.86) / 0.13) : 1;
    const recoverP = u > 0.64 ? smoothstep((u - 0.64) / 0.28) : 0;

    // Subtle area conservation: mother contracts slightly as bud grows, then relaxes smoothly
    const rM = baseR * (1 - 0.06 * budP * (1 - recoverP)) + breathe;
    const rB = baseR * (0.28 + 0.09 * budP);
    const startD = rM - rB * 0.82;
    const scissionD = rM + rB * 1.03;
    const D = detached ? scissionD + driftP * (w * 0.165) : startD + (scissionD - startD) * budP;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(budAngle);

    if (!detached && budP > 0.01) {
      // Unified tangent-continuous mother + catenoid neck + emerging bud
      const gOut = buildBuddingGeometry(rM, rB, D, budP);
      const gIn = buildBuddingGeometry(rM - gap, Math.max(6, rB - gap), D, budP);

      // Unified soft lumen fill (mother + neck + bud)
      ctx.beginPath();
      ctx.arc(0, 0, rM - gap * 0.45, gOut.aM, Math.PI * 2 - gOut.aM);
      ctx.bezierCurveTo(gOut.c1x, gOut.c1y, gOut.c2x, gOut.c2y, gOut.bx, -gOut.by);
      ctx.arc(D, 0, rB - gap * 0.45, Math.PI + gOut.aB, Math.PI - gOut.aB);
      ctx.bezierCurveTo(gOut.c2x, -gOut.c2y, gOut.c1x, -gOut.c1y, gOut.mx, gOut.my);
      ctx.closePath();
      ctx.fillStyle = 'rgba(18, 70, 79, 0.5)';
      ctx.fill();

      // Gentle internal cargo particles
      for (let i = 0; i < 6; i++) {
        const ang = i * 1.05 + elapsedMs * 0.00042 * (i % 2 === 0 ? 1 : -1);
        const rad = rM * (0.25 + (i % 3) * 0.16);
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * rad, Math.sin(ang) * rad, i % 2 === 0 ? 2.2 : 1.6, 0, Math.PI * 2);
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,154,121,0.52)' : 'rgba(145,242,211,0.52)';
        ctx.fill();
      }

      // Outer leaflet: Mint on mother arc
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, rM, gOut.aM, Math.PI * 2 - gOut.aM);
      ctx.strokeStyle = '#91f2d3';
      ctx.lineWidth = 3.1;
      ctx.lineCap = 'round';
      ctx.shadowColor = 'rgba(145,242,211,0.4)';
      ctx.shadowBlur = 9;
      ctx.stroke();
      ctx.restore();

      // Outer leaflet: Gold phase-separated domain along smooth neck + bud cap
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(gOut.mx, -gOut.my);
      ctx.bezierCurveTo(gOut.c1x, gOut.c1y, gOut.c2x, gOut.c2y, gOut.bx, -gOut.by);
      ctx.arc(D, 0, rB, Math.PI + gOut.aB, Math.PI - gOut.aB);
      ctx.bezierCurveTo(gOut.c2x, -gOut.c2y, gOut.c1x, -gOut.c1y, gOut.mx, gOut.my);
      ctx.strokeStyle = '#ffd27d';
      ctx.lineWidth = 3.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = 'rgba(255,210,125,0.65)';
      ctx.shadowBlur = 11;
      ctx.stroke();
      ctx.restore();

      // Inner leaflet: Warm Coral on mother arc
      ctx.beginPath();
      ctx.arc(0, 0, rM - gap, gIn.aM, Math.PI * 2 - gIn.aM);
      ctx.strokeStyle = '#ff9a79';
      ctx.lineWidth = 2.7;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Inner leaflet: Deep Coral-Gold coupled inner domain along neck + bud
      ctx.beginPath();
      ctx.moveTo(gIn.mx, -gIn.my);
      ctx.bezierCurveTo(gIn.c1x, gIn.c1y, gIn.c2x, gIn.c2y, gIn.bx, -gIn.by);
      ctx.arc(D, 0, Math.max(6, rB - gap), Math.PI + gIn.aB, Math.PI - gIn.aB);
      ctx.bezierCurveTo(gIn.c2x, -gIn.c2y, gIn.c1x, -gIn.c1y, gIn.mx, gIn.my);
      ctx.strokeStyle = '#ff7852';
      ctx.lineWidth = 2.7;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    } else {
      // Closed circular mother GUV (during nucleation or after scission)
      ctx.beginPath();
      ctx.arc(0, 0, rM - gap * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(18, 70, 79, 0.5)';
      ctx.fill();

      for (let i = 0; i < 6; i++) {
        const ang = i * 1.05 + elapsedMs * 0.00042 * (i % 2 === 0 ? 1 : -1);
        const rad = rM * (0.25 + (i % 3) * 0.16);
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * rad, Math.sin(ang) * rad, i % 2 === 0 ? 2.2 : 1.6, 0, Math.PI * 2);
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,154,121,0.52)' : 'rgba(145,242,211,0.52)';
        ctx.fill();
      }

      // Outer mint leaflet
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, rM, 0, Math.PI * 2);
      ctx.strokeStyle = '#91f2d3';
      ctx.lineWidth = 3.1;
      ctx.shadowColor = 'rgba(145,242,211,0.4)';
      ctx.shadowBlur = 9;
      ctx.stroke();
      ctx.restore();

      // Inner coral leaflet
      ctx.beginPath();
      ctx.arc(0, 0, rM - gap, 0, Math.PI * 2);
      ctx.strokeStyle = '#ff9a79';
      ctx.lineWidth = 2.7;
      ctx.stroke();

      // Smoothly nucleating gold domain arc before budding begins
      if (!detached && nucP > 0.01) {
        const span = 0.54 * nucP;
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, rM, -span, span);
        ctx.strokeStyle = '#ffd27d';
        ctx.lineWidth = 3.6;
        ctx.lineCap = 'round';
        ctx.shadowColor = 'rgba(255,210,125,0.7)';
        ctx.shadowBlur = 12;
        ctx.stroke();
        ctx.restore();

        ctx.beginPath();
        ctx.arc(0, 0, rM - gap, -span * 0.94, span * 0.94);
        ctx.strokeStyle = '#ff7852';
        ctx.lineWidth = 2.9;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // Detached asymmetric daughter vesicle drifting gracefully away
      if (detached && fadeOut > 0.01) {
        ctx.save();
        ctx.globalAlpha = fadeOut;

        // Soft scission ripple right at neck closure
        if (driftP < 0.35) {
          const sp = driftP / 0.35;
          ctx.beginPath();
          ctx.arc(rM + 2, 0, 2 + sp * 12, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255,210,125,' + (0.55 * (1 - sp)).toFixed(2) + ')';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }

        const driftY = Math.sin(driftP * Math.PI) * -4;
        ctx.beginPath();
        ctx.arc(D, driftY, rB - gap * 0.45, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(24, 66, 73, 0.58)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(D, driftY, rB, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffd27d';
        ctx.lineWidth = 3.2;
        ctx.shadowColor = 'rgba(255,210,125,0.6)';
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.shadowBlur = 0;

        ctx.beginPath();
        ctx.arc(D, driftY, Math.max(6, rB - gap), 0, Math.PI * 2);
        ctx.strokeStyle = '#ff7852';
        ctx.lineWidth = 2.6;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(D + 2, driftY - 1, 2.0, 0, Math.PI * 2);
        ctx.fillStyle = '#91f2d3';
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.restore();

    // Minimal legend (top-left)
    const ly = 16;
    let lx = 12;
    [
      { c: '#91f2d3', label: 'Outer' },
      { c: '#ff9a79', label: 'Inner' },
      { c: '#ffd27d', label: 'Domain' }
    ].forEach((item) => {
      ctx.beginPath();
      ctx.arc(lx + 4, ly, 3.1, 0, Math.PI * 2);
      ctx.fillStyle = item.c;
      ctx.fill();
      drawLabel(ctx, item.label, lx + 11, ly + 0.5, 'rgba(210,236,232,0.86)');
      lx += item.label.length * 6.2 + 22;
    });

    const stageLabel = u < 0.24 ? 'DOMAIN NUCLEATION' : (u < 0.64 ? 'OUTWARD BUDDING' : 'DAUGHTER VESICLE');
    drawLabel(ctx, stageLabel, 12, h - 13, 'rgba(145,242,211,0.76)');
  };

  // Simulation 2: Smooth double cross-junction PDMS microfluidic GUV generator (Commun. Chem. 2021)
  const drawMicrofluidicGuv = (ctx, w, h, elapsedMs) => {
    const bg = ctx.createLinearGradient(0, 0, w, 0);
    bg.addColorStop(0, '#071b24');
    bg.addColorStop(0.55, '#08202a');
    bg.addColorStop(1, '#071d27');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const cy = h * 0.52;
    const j1 = w * 0.24;
    const j2 = w * 0.50;
    const iaHalf = 9.5;
    const woHalf = 13.5;
    const outHalf = 26;
    const loW = 15;
    const oaW = 18;
    const rF = 5;

    // Soft gradient fluid fills inside channels
    const iaGrad = ctx.createLinearGradient(0, cy - iaHalf, 0, cy + iaHalf);
    iaGrad.addColorStop(0, 'rgba(126,235,210,0.18)');
    iaGrad.addColorStop(0.5, 'rgba(145,242,211,0.40)');
    iaGrad.addColorStop(1, 'rgba(126,235,210,0.18)');
    ctx.fillStyle = iaGrad;
    ctx.fillRect(0, cy - iaHalf, j1 + 2, iaHalf * 2);

    const loGrad = ctx.createLinearGradient(j1 - loW * 0.5, 0, j1 + loW * 0.5, 0);
    loGrad.addColorStop(0, 'rgba(242,179,82,0.18)');
    loGrad.addColorStop(0.5, 'rgba(245,186,90,0.34)');
    loGrad.addColorStop(1, 'rgba(242,179,82,0.18)');
    ctx.fillStyle = loGrad;
    ctx.fillRect(j1 - loW * 0.5, 0, loW, h);
    ctx.fillStyle = 'rgba(242,179,82,0.26)';
    ctx.fillRect(j1, cy - woHalf, j2 - j1 + 2, woHalf * 2);

    const oaGrad = ctx.createLinearGradient(j2 - oaW * 0.5, 0, j2 + oaW * 0.5, 0);
    oaGrad.addColorStop(0, 'rgba(75,168,201,0.14)');
    oaGrad.addColorStop(0.5, 'rgba(89,184,216,0.28)');
    oaGrad.addColorStop(1, 'rgba(75,168,201,0.14)');
    ctx.fillStyle = oaGrad;
    ctx.fillRect(j2 - oaW * 0.5, 0, oaW, h);
    ctx.fillStyle = 'rgba(75,168,201,0.20)';
    ctx.fillRect(j2, cy - outHalf, w - j2, outHalf * 2);

    // Subtle animated laminar streamlines entering both junctions
    const flowOffset = (elapsedMs * 0.032) % 18;
    ctx.save();
    ctx.setLineDash([5, 13]);
    ctx.lineDashOffset = -flowOffset;
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,210,125,0.22)';
    ctx.beginPath();
    ctx.moveTo(j1, 0); ctx.lineTo(j1, cy - woHalf);
    ctx.moveTo(j1, h); ctx.lineTo(j1, cy + woHalf);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(137,212,237,0.24)';
    ctx.beginPath();
    ctx.moveTo(j2, 0); ctx.lineTo(j2, cy - outHalf);
    ctx.moveTo(j2, h); ctx.lineTo(j2, cy + outHalf);
    ctx.stroke();
    ctx.restore();

    // Unified continuous droplet train (7 evenly spaced droplets flowing continuously from j1 -> outlet)
    const count = 7;
    const travelDist = (w + 26) - (j1 + 6);
    const rate = 0.00018;
    const masterPhase = posMod(elapsedMs * rate, 1);

    // Smoothly synchronized IA liquid thread pinching off right at j1
    const pinchT = posMod(masterPhase * count, 1);
    const neck = Math.sin(pinchT * Math.PI);
    const tipX = j1 + 4 + pinchT * (travelDist / count) * 0.42;
    ctx.beginPath();
    ctx.moveTo(0, cy - iaHalf * 0.62);
    ctx.bezierCurveTo(
      j1 - 6, cy - iaHalf * 0.56,
      j1 + 2, cy - iaHalf * (0.48 - 0.34 * neck),
      tipX, cy
    );
    ctx.bezierCurveTo(
      j1 + 2, cy + iaHalf * (0.48 - 0.34 * neck),
      j1 - 6, cy + iaHalf * 0.56,
      0, cy + iaHalf * 0.62
    );
    ctx.closePath();
    ctx.fillStyle = 'rgba(145,242,211,0.58)';
    ctx.fill();

    for (let i = 0; i < count; i++) {
      const f = (masterPhase + i / count) % 1;
      const x = j1 + 6 + f * travelDist;

      // Normalized progress across Junction 2 (0 before j2, smoothly ramps 0 -> 1 downstream)
      const pastJ2 = clamp((x - (j2 - 8)) / (w - (j2 - 8)), 0, 1);

      if (x < j2 - 4) {
        // W/O droplet inside lipid-oil channel, smoothly emerging from pinch-off
        const birth = smoothstep((x - j1) / 14);
        const rx = 8.4 * (0.75 + 0.25 * birth);
        const ry = 7.4 * (0.75 + 0.25 * birth);
        ctx.beginPath();
        ctx.ellipse(x, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(145,242,211,0.52)';
        ctx.fill();
        ctx.strokeStyle = '#ffd27d';
        ctx.lineWidth = 1.9;
        ctx.stroke();
      } else {
        // Seamless W/O -> W/O/W -> continuous oil-cap dewetting -> pure surfactant-free GUV
        const enter = smoothstep((x - (j2 - 4)) / 18);
        const guvR = 8.2 + 3.2 * enter;

        // Continuous oil-cap migration & detachment (no discrete switch!)
        const slide = smoothstep(pastJ2 / 0.52);
        const detach = smoothstep((pastJ2 - 0.40) / 0.30);
        const oilFade = pastJ2 > 0.72 ? 1 - smoothstep((pastJ2 - 0.72) / 0.22) : 0.88;

        if (oilFade > 0.02) {
          ctx.save();
          ctx.globalAlpha = oilFade;
          // Oil shell center shifts smoothly from concentric (0,0) -> trailing upper-left rim -> detached droplet
          const ox = x - slide * 10.5 - detach * 11;
          const oy = cy - slide * 5.2 - detach * 9.5;
          const oR = guvR * (1.26 - 0.68 * slide) - detach * 1.4;
          const oilGrad = ctx.createRadialGradient(ox - 1, oy - 1, 1, ox, oy, Math.max(3.2, oR));
          oilGrad.addColorStop(0, '#ffd98a');
          oilGrad.addColorStop(1, 'rgba(242,172,72,0.75)');
          ctx.beginPath();
          ctx.arc(ox, oy, Math.max(3.2, oR), 0, Math.PI * 2);
          ctx.fillStyle = oilGrad;
          ctx.fill();
          ctx.restore();
        }

        // Pure glowing unilamellar GUV emerging smoothly
        const coreGrad = ctx.createRadialGradient(x - 2, cy - 2, 1, x, cy, guvR);
        coreGrad.addColorStop(0, 'rgba(175,250,232,0.34)');
        coreGrad.addColorStop(1, 'rgba(120,230,206,0.16)');
        ctx.beginPath();
        ctx.arc(x, cy, guvR, 0, Math.PI * 2);
        ctx.fillStyle = coreGrad;
        ctx.fill();
        ctx.save();
        ctx.strokeStyle = '#91f2d3';
        ctx.lineWidth = 2.3;
        ctx.shadowColor = 'rgba(145,242,211,0.52)';
        ctx.shadowBlur = 8;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Crisp PDMS channel walls with soft-lithography rounded fillets
    ctx.strokeStyle = 'rgba(162,236,224,0.58)';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawCornerWall = (pts) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i++) {
        ctx.arcTo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], rF);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last[0], last[1]);
      ctx.stroke();
    };

    // Top channel walls
    drawCornerWall([[0, cy - iaHalf], [j1 - loW * 0.5, cy - iaHalf], [j1 - loW * 0.5, 0]]);
    drawCornerWall([[j1 + loW * 0.5, 0], [j1 + loW * 0.5, cy - woHalf], [j2 - oaW * 0.5, cy - woHalf], [j2 - oaW * 0.5, 0]]);
    drawCornerWall([[j2 + oaW * 0.5, 0], [j2 + oaW * 0.5, cy - outHalf], [w, cy - outHalf]]);
    // Bottom channel walls
    drawCornerWall([[0, cy + iaHalf], [j1 - loW * 0.5, cy + iaHalf], [j1 - loW * 0.5, h]]);
    drawCornerWall([[j1 + loW * 0.5, h], [j1 + loW * 0.5, cy + woHalf], [j2 - oaW * 0.5, cy + woHalf], [j2 - oaW * 0.5, h]]);
    drawCornerWall([[j2 + oaW * 0.5, h], [j2 + oaW * 0.5, cy + outHalf], [w, cy + outHalf]]);

    drawLabel(ctx, 'IA', 10, cy - iaHalf - 10, '#91f2d3');
    drawLabel(ctx, 'LO', j1 + loW * 0.5 + 5, 16, '#ffd27d');
    drawLabel(ctx, 'OA', j2 + oaW * 0.5 + 5, 16, '#89d4ed');
    drawLabel(ctx, 'W/O', (j1 + j2) * 0.5, cy - woHalf - 10, 'rgba(255,210,125,0.82)', 'center');
    drawLabel(ctx, 'DEWETTING → GUVs', w - 12, h - 13, 'rgba(145,242,211,0.8)', 'right');
  };

  // Simulation 3 (Option 3A): Smooth multi-core complex emulsion with sequential controlled release
  const drawMultidrugRelease = (ctx, w, h, elapsedMs) => {
    const period = 8400;
    const u = posMod(elapsedMs, period) / period;

    const bg = ctx.createRadialGradient(w * 0.35, h * 0.52, 10, w * 0.45, h * 0.52, Math.max(w, h) * 0.76);
    bg.addColorStop(0, '#163d4d');
    bg.addColorStop(0.55, '#0b2330');
    bg.addColorStop(1, '#06151f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.32;
    const cy = h * 0.54;
    const breathe = Math.sin(elapsedMs * 0.002) * 0.7;
    const R = Math.min(w, h) * 0.31 + breathe;

    // Curved target membrane interface on the right
    const targetX = w * 0.87;
    const targetR = h * 0.92;
    const dockX = targetX - targetR * 0.11;
    ctx.save();
    ctx.beginPath();
    ctx.arc(targetX + targetR * 0.88, cy, targetR, Math.PI * 0.70, Math.PI * 1.30);
    ctx.strokeStyle = 'rgba(145,242,211,0.44)';
    ctx.lineWidth = 3.8;
    ctx.shadowColor = 'rgba(145,242,211,0.38)';
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(targetX + targetR * 0.88 + 6, cy, targetR, Math.PI * 0.70, Math.PI * 1.30);
    ctx.strokeStyle = 'rgba(145,242,211,0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Outer complex emulsion shell with soft inner glow
    const shellGrad = ctx.createRadialGradient(cx - 8, cy - 8, 6, cx, cy, R);
    shellGrad.addColorStop(0, 'rgba(26,82,96,0.58)');
    shellGrad.addColorStop(1, 'rgba(12,44,55,0.68)');
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = shellGrad;
    ctx.fill();
    ctx.save();
    ctx.strokeStyle = 'rgba(165,242,224,0.74)';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = 'rgba(145,242,211,0.36)';
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R - 4.8, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(165,242,224,0.26)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 6]);
    ctx.lineDashOffset = -(elapsedMs * 0.012);
    ctx.stroke();
    ctx.restore();

    const cores = [
      { ox: 0.29, oy: -0.34, r: 0.27, color: '#91f2d3', label: 'A', gateAng: -0.34, targetY: cy - 36 },
      { ox: 0.33, oy: 0.32, r: 0.27, color: '#ff9a79', label: 'B', gateAng: 0.34, targetY: cy + 36 },
      { ox: -0.35, oy: 0.02, r: 0.28, color: '#ffd27d', label: 'C', gateAng: 0.0, targetY: cy }
    ];

    const activeIdx = clamp(Math.floor(u * 3), 0, 2);
    const localU = posMod(u * 3, 1);

    // Subtle receptor docking halos + smooth sequential uptake ripple
    cores.forEach((core, idx) => {
      const isDocking = idx === activeIdx && localU > 0.38;
      const dockWave = isDocking ? Math.pow(Math.sin(((localU - 0.38) / 0.62) * Math.PI), 1.4) : 0;
      ctx.save();
      if (dockWave > 0.02) {
        ctx.beginPath();
        ctx.arc(dockX - 2, core.targetY, 5 + dockWave * 11, 0, Math.PI * 2);
        ctx.strokeStyle = core.color;
        ctx.globalAlpha = 0.45 * dockWave;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(dockX - 2, core.targetY, 3.8 + dockWave * 3.2, 0, Math.PI * 2);
      ctx.fillStyle = core.color;
      ctx.globalAlpha = 0.24 + dockWave * 0.7;
      ctx.shadowColor = core.color;
      ctx.shadowBlur = 12 * dockWave;
      ctx.fill();
      ctx.restore();
    });

    // Draw the 3 gently drifting therapeutic micro-cores
    const coreCoords = cores.map((core, idx) => {
      const driftX = Math.sin(elapsedMs * 0.0014 + idx * 2.1) * 1.8;
      const driftY = Math.cos(elapsedMs * 0.0016 + idx * 1.7) * 1.8;
      const x = cx + core.ox * R + driftX;
      const y = cy + core.oy * R + driftY;
      const cr = core.r * R;
      const isActive = idx === activeIdx;
      const pulse = isActive ? Math.pow(Math.sin(localU * Math.PI), 1.4) : 0;

      ctx.save();
      if (pulse > 0.03) {
        ctx.beginPath();
        ctx.arc(x, y, cr + pulse * 6.5, 0, Math.PI * 2);
        ctx.strokeStyle = core.color;
        ctx.globalAlpha = 0.38 * pulse;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(x, y, cr * (1 + 0.055 * pulse), 0, Math.PI * 2);
      ctx.fillStyle = core.color + '2e';
      ctx.fill();
      ctx.strokeStyle = core.color;
      ctx.lineWidth = 2.0;
      ctx.shadowColor = core.color;
      ctx.shadowBlur = isActive ? 11 : 3;
      ctx.stroke();
      ctx.restore();

      for (let g = 0; g < 3; g++) {
        const ga = g * 2.09 + elapsedMs * 0.00075 + idx;
        ctx.beginPath();
        ctx.arc(x + Math.cos(ga) * cr * 0.42, y + Math.sin(ga) * cr * 0.42, 1.75, 0, Math.PI * 2);
        ctx.fillStyle = core.color;
        ctx.fill();
      }
      return { x, y };
    });

    // Smooth curved streamline release from active core -> rim gate -> target receptor
    const activeCore = cores[activeIdx];
    const startPos = coreCoords[activeIdx];
    const gateX = cx + Math.cos(activeCore.gateAng) * R;
    const gateY = cy + Math.sin(activeCore.gateAng) * R;
    const gateEnv = Math.pow(Math.sin(localU * Math.PI), 1.3);

    // Glowing transient membrane gate
    ctx.save();
    ctx.beginPath();
    ctx.arc(gateX, gateY, 3.6 + gateEnv * 4, 0, Math.PI * 2);
    ctx.fillStyle = activeCore.color;
    ctx.globalAlpha = 0.62 * gateEnv;
    ctx.shadowColor = activeCore.color;
    ctx.shadowBlur = 11;
    ctx.fill();
    ctx.restore();

    // 7 smooth Bézier-guided payload nanocarriers
    const pCount = 7;
    for (let p = 0; p < pCount; p++) {
      const delay = p * 0.062;
      const pt = clamp((localU - delay) / 0.56, 0, 1);
      if (pt <= 0.001 || pt >= 0.999) continue;
      const e = smoothstep(pt);
      const fan = (p - (pCount - 1) / 2) * 5.4;

      // Quadratic Bézier from active core -> control point outside gate -> target dock
      const cpx = gateX + (dockX - gateX) * 0.42;
      const cpy = gateY + fan;
      const inv = 1 - e;
      const px = inv * inv * startPos.x + 2 * inv * e * cpx + e * e * (dockX - 3);
      const py = inv * inv * startPos.y + 2 * inv * e * cpy + e * e * activeCore.targetY;
      const alpha = pt < 0.16 ? smoothstep(pt / 0.16) : (pt > 0.82 ? 1 - smoothstep((pt - 0.82) / 0.18) : 1);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(px, py, 2.9, 0, Math.PI * 2);
      ctx.fillStyle = activeCore.color;
      ctx.shadowColor = activeCore.color;
      ctx.shadowBlur = 9;
      ctx.fill();
      ctx.restore();
    }

    const labelAlpha = localU < 0.12 ? smoothstep(localU / 0.12) : (localU > 0.88 ? 1 - smoothstep((localU - 0.88) / 0.12) : 1);
    drawLabel(ctx, 'MULTI-CORE CARRIER', 12, 16, 'rgba(210,236,232,0.82)');
    drawLabel(ctx, 'TARGET', w - 42, 16, 'rgba(145,242,211,0.78)', 'right');
    drawLabel(ctx, 'SEQUENTIAL RELEASE · CARGO ' + activeCore.label, 12, h - 13, activeCore.color, 'left', labelAlpha);
  };

  const renderers = {
    'asymmetric-budding': drawAsymmetricBudding,
    'microfluidic-guv': drawMicrofluidicGuv,
    'multidrug-release': drawMultidrugRelease
  };

  const sims = simContainers.map((box) => {
    const type = box.getAttribute('data-sim');
    const canvas = box.querySelector('canvas');
    const toggle = box.querySelector('.sim-toggle');
    const ctx = canvas ? canvas.getContext('2d') : null;
    const sim = {
      box,
      canvas,
      ctx,
      render: renderers[type],
      w: 360,
      h: 220,
      visible: true,
      paused: false,
      elapsed: 0
    };

    const resize = () => {
      if (!canvas || !ctx) return;
      const rect = box.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      sim.w = rect.width;
      sim.h = rect.height;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (sim.render) sim.render(ctx, sim.w, sim.h, sim.elapsed);
    };

    if ('ResizeObserver' in window) {
      new ResizeObserver(resize).observe(box);
    } else {
      window.addEventListener('resize', resize);
    }
    window.addEventListener('load', resize);
    resize();

    if (toggle) {
      toggle.addEventListener('click', () => {
        sim.paused = !sim.paused;
        toggle.textContent = sim.paused ? '▶' : '❚❚';
        toggle.setAttribute('aria-pressed', sim.paused ? 'true' : 'false');
        toggle.setAttribute('aria-label', (sim.paused ? 'Play ' : 'Pause ') + type + ' animation');
      });
    }
    return sim;
  }).filter((s) => s.ctx && s.render);

  if (sims.length) {
    if ('IntersectionObserver' in window) {
      const visObs = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          const found = sims.find((s) => s.box === entry.target);
          if (found) found.visible = entry.isIntersecting;
        });
      }, { threshold: 0.05 });
      sims.forEach((s) => visObs.observe(s.box));
    }

    let lastTs = null;
    const loop = (now) => {
      const dt = lastTs === null ? 16 : clamp(now - lastTs, 0, 64);
      lastTs = now;
      sims.forEach((s) => {
        if (s.visible && !s.paused) {
          s.elapsed += dt;
          s.render(s.ctx, s.w, s.h, s.elapsed);
        }
      });
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
