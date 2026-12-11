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

  const drawLabel = (ctx, text, x, y, color = 'rgba(180,224,218,0.78)', align = 'left') => {
    ctx.save();
    ctx.font = '600 9.5px ui-monospace, Consolas, monospace';
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    ctx.restore();
  };

  // Simulation 1: Asymmetric two-color lipid bilayer with domain nucleation and budding
  const drawAsymmetricBudding = (ctx, w, h, elapsedMs) => {
    const period = 6800;
    const u = (((elapsedMs % period) + period) % period) / period;

    // Background lab field
    const bg = ctx.createRadialGradient(w * 0.44, h * 0.54, 12, w * 0.44, h * 0.54, Math.max(w, h) * 0.72);
    bg.addColorStop(0, '#133e47');
    bg.addColorStop(0.55, '#0a2530');
    bg.addColorStop(1, '#061720');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle micron grid
    ctx.strokeStyle = 'rgba(145,242,211,0.055)';
    ctx.lineWidth = 1;
    for (let x = 24; x < w; x += 28) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 24; y < h; y += 28) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    const cx = w * 0.42;
    const cy = h * 0.55;
    const baseR = Math.min(w, h) * 0.295;
    const gap = 5.2;
    const budAngle = -0.34;
    const cosA = Math.cos(budAngle);
    const sinA = Math.sin(budAngle);

    // Phase progress values
    const nucP = u < 0.24 ? smoothstep(u / 0.24) : 1;
    const budP = u < 0.24 ? 0 : (u < 0.58 ? smoothstep((u - 0.24) / 0.34) : 1);
    const detached = u >= 0.58;
    const driftP = detached ? smoothstep((u - 0.58) / 0.28) : 0;
    const fadeOut = u > 0.84 ? 1 - smoothstep((u - 0.84) / 0.14) : 1;
    const recoverP = u > 0.82 ? smoothstep((u - 0.82) / 0.18) : 0;

    // Mother vesicle subtly contracts during budding to conserve area, then recovers
    const motherR = baseR * (1 - 0.065 * budP * (1 - recoverP));

    // Faint aqueous core fill of mother GUV
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, motherR - gap * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(17, 68, 76, 0.45)';
    ctx.fill();
    ctx.restore();

    // Soft floating encapsulated biomolecules inside mother lumen
    for (let i = 0; i < 6; i++) {
      const ang = i * 1.08 + elapsedMs * 0.00045 * (i % 2 === 0 ? 1 : -1);
      const rad = motherR * (0.28 + (i % 3) * 0.16);
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      ctx.beginPath();
      ctx.arc(px, py, i % 2 === 0 ? 2.4 : 1.7, 0, Math.PI * 2);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,154,121,0.58)' : 'rgba(145,242,211,0.55)';
      ctx.fill();
    }

    // Helper to trace smooth budding contour (mother + emerging domain bud) before scission
    const drawAsymmetricMother = (showDomainOnMother) => {
      const steps = 140;
      const domHalfSpan = 0.38 * nucP * (1 - 0.55 * budP);
      const neckPinch = budP;

      const samplePoint = (theta, radialOffset) => {
        // Angle difference from bud axis
        let d = theta - budAngle;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        const absD = Math.abs(d);

        let r = motherR + radialOffset;
        if (!detached && budP > 0) {
          // Smooth bell-shaped outward protrusion with neck constriction
          const sigma = 0.46 - 0.16 * neckPinch;
          const bulge = Math.exp(-(absD * absD) / (2 * sigma * sigma));
          const pinchRing = Math.exp(-Math.pow((absD - sigma * 1.15) / 0.14, 2));
          r += baseR * 0.54 * neckPinch * bulge - baseR * 0.11 * Math.pow(neckPinch, 1.5) * pinchRing;
        }
        return [cx + Math.cos(theta) * r, cy + Math.sin(theta) * r, absD];
      };

      const strokeLeaflet = (offset, baseColor, domainColor, width) => {
        // Full base leaflet
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const th = (i / steps) * Math.PI * 2;
          const [x, y] = samplePoint(th, offset);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = width;
        ctx.lineJoin = 'round';
        ctx.stroke();

        // Phase-separated domain arc on mother before scission
        if (showDomainOnMother && nucP > 0.02) {
          const span = Math.max(0.08, domHalfSpan + (budP > 0 ? 0.16 * (1 - budP * 0.5) : 0));
          ctx.save();
          ctx.beginPath();
          const dSteps = 44;
          for (let i = 0; i <= dSteps; i++) {
            const th = budAngle - span + (i / dSteps) * (span * 2);
            const [x, y] = samplePoint(th, offset);
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = domainColor;
          ctx.lineWidth = width + 0.9;
          ctx.lineCap = 'round';
          ctx.shadowColor = domainColor;
          ctx.shadowBlur = 10;
          ctx.stroke();
          ctx.restore();
        }
      };

      // Outer leaflet (Mint + Gold phase domain)
      ctx.save();
      ctx.shadowColor = 'rgba(145,242,211,0.38)';
      ctx.shadowBlur = 10;
      strokeLeaflet(0, '#91f2d3', '#ffd27d', 3.1);
      ctx.restore();

      // Inner leaflet (Warm Coral + deep Coral-Gold coupled inner domain)
      strokeLeaflet(-gap, '#ff9a79', '#ff6e4a', 2.7);
    };

    drawAsymmetricMother(!detached);

    // Growing bud bulb during late budding (0.34 -> 0.58) for crisp necked vesicle shape
    if (!detached && budP > 0.32) {
      const bulbP = smoothstep((budP - 0.32) / 0.68);
      const budR = baseR * (0.2 + 0.15 * bulbP);
      const dist = motherR + budR * (0.62 + 0.42 * bulbP);
      const bx = cx + cosA * dist;
      const by = cy + sinA * dist;

      // Translucent bud lumen
      ctx.beginPath();
      ctx.arc(bx, by, budR - gap * 0.4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(24, 62, 68, 0.85)';
      ctx.fill();

      // Outer gold domain leaflet on bud
      ctx.save();
      ctx.beginPath();
      ctx.arc(bx, by, budR, budAngle - Math.PI * 0.82, budAngle + Math.PI * 0.82);
      ctx.strokeStyle = '#ffd27d';
      ctx.lineWidth = 3.4;
      ctx.lineCap = 'round';
      ctx.shadowColor = '#ffd27d';
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.restore();

      // Inner coral leaflet on bud
      ctx.beginPath();
      ctx.arc(bx, by, Math.max(4, budR - gap), budAngle - Math.PI * 0.78, budAngle + Math.PI * 0.78);
      ctx.strokeStyle = '#ff7b54';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Detached asymmetric daughter vesicle drifting away after scission
    if (detached && fadeOut > 0.01) {
      const budR = baseR * 0.35;
      const startDist = motherR + budR * 1.12;
      const dist = startDist + driftP * (w * 0.16);
      const bx = cx + cosA * dist;
      const by = cy + sinA * dist - driftP * 6;

      ctx.save();
      ctx.globalAlpha = fadeOut;

      // Brief subtle scission ring right at pinch-off
      if (driftP < 0.25) {
        const sparkP = driftP / 0.25;
        const sx = cx + cosA * (motherR + 3);
        const sy = cy + sinA * (motherR + 3);
        ctx.beginPath();
        ctx.arc(sx, sy, 3 + sparkP * 11, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 210, 125, ' + (0.75 * (1 - sparkP)).toFixed(2) + ')';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Daughter aqueous lumen
      ctx.beginPath();
      ctx.arc(bx, by, budR - gap * 0.4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(26, 65, 71, 0.6)';
      ctx.fill();

      // Daughter outer leaflet (gold phase-separated domain)
      ctx.beginPath();
      ctx.arc(bx, by, budR, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffd27d';
      ctx.lineWidth = 3.2;
      ctx.shadowColor = '#ffd27d';
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Daughter inner leaflet (coral)
      ctx.beginPath();
      ctx.arc(bx, by, Math.max(4, budR - gap), 0, Math.PI * 2);
      ctx.strokeStyle = '#ff7b54';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Tiny encapsulated dot inside daughter
      ctx.beginPath();
      ctx.arc(bx + 2, by - 1, 2.1, 0, Math.PI * 2);
      ctx.fillStyle = '#91f2d3';
      ctx.fill();

      ctx.restore();
    }

    // Minimal scientific legend (top-left)
    const ly = 16;
    const legendItems = [
      { c: '#91f2d3', label: 'Outer' },
      { c: '#ff9a79', label: 'Inner' },
      { c: '#ffd27d', label: 'Domain' }
    ];
    let lx = 12;
    legendItems.forEach((item) => {
      ctx.beginPath();
      ctx.arc(lx + 4, ly, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = item.c;
      ctx.fill();
      drawLabel(ctx, item.label, lx + 11, ly + 0.5, 'rgba(210,236,232,0.86)');
      lx += item.label.length * 6.2 + 22;
    });

    const stageLabel = u < 0.24 ? 'DOMAIN NUCLEATION' : (u < 0.58 ? 'OUTWARD BUDDING' : 'DAUGHTER VESICLE');
    drawLabel(ctx, stageLabel, 12, h - 13, 'rgba(145,242,211,0.72)');
  };

  // Simulation 2: Surfactant-free double cross-junction PDMS microfluidic GUV generator (Commun. Chem. 2021)
  const drawMicrofluidicGuv = (ctx, w, h, elapsedMs) => {
    ctx.fillStyle = '#071d26';
    ctx.fillRect(0, 0, w, h);

    const cy = h * 0.52;
    const j1 = w * 0.24;
    const j2 = w * 0.51;
    const iaHalf = 9.5;
    const woHalf = 13;
    const outHalf = 25;
    const loW = 15;
    const oaW = 18;

    // Fluid background fills inside PDMS channels
    // 1. Inner aqueous (IA) stream entering left -> j1
    ctx.fillStyle = 'rgba(126, 235, 210, 0.34)';
    ctx.fillRect(0, cy - iaHalf, j1 + 4, iaHalf * 2);

    // 2. Lipid-in-Oil (LO) vertical inlets + intermediate W/O channel (amber/gold)
    ctx.fillStyle = 'rgba(242, 179, 82, 0.30)';
    ctx.fillRect(j1 - loW * 0.5, 0, loW, h);
    ctx.fillRect(j1, cy - woHalf, j2 - j1 + 4, woHalf * 2);

    // 3. Outer Aqueous (OA) vertical inlets + wider hydrophilic outlet channel (cool teal-blue)
    ctx.fillStyle = 'rgba(75, 168, 201, 0.24)';
    ctx.fillRect(j2 - oaW * 0.5, 0, oaW, h);
    ctx.fillRect(j2, cy - outHalf, w - j2, outHalf * 2);

    // Pulsing pinch jet at Junction 1 (IA sheared by LO)
    const speed = 0.00058;
    const phase = ((((elapsedMs * speed) % 1) + 1) % 1);
    const pinch = Math.sin(phase * Math.PI * 2) * 0.5 + 0.5;
    ctx.beginPath();
    ctx.moveTo(0, cy - iaHalf * 0.65);
    ctx.quadraticCurveTo(j1 - 4, cy - iaHalf * (0.55 - 0.35 * pinch), j1 + 7 + pinch * 6, cy);
    ctx.quadraticCurveTo(j1 - 4, cy + iaHalf * (0.55 - 0.35 * pinch), 0, cy + iaHalf * 0.65);
    ctx.closePath();
    ctx.fillStyle = 'rgba(145, 242, 211, 0.65)';
    ctx.fill();

    // Flowing W/O droplets between Junction 1 and Junction 2
    const woCount = 3;
    for (let i = 0; i < woCount; i++) {
      const f = (phase + i / woCount) % 1;
      const x = j1 + 10 + f * (j2 - j1 - 12);
      const rx = 8.5 + 1.5 * Math.sin(f * Math.PI);
      const ry = 7.4;

      // Aqueous droplet core inside lipid-oil channel
      ctx.beginPath();
      ctx.ellipse(x, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(145, 242, 211, 0.52)';
      ctx.fill();
      ctx.strokeStyle = '#ffd27d';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // Downstream W/O/W double emulsions -> oil-cap dewetting -> pure GUVs (j2 -> right outlet)
    const guvCount = 4;
    for (let i = 0; i < guvCount; i++) {
      const f = (phase + i / guvCount) % 1;
      const x = j2 + 8 + f * (w - j2 + 16);
      const guvR = 11.5;

      // Dewetting progression: 0..0.38 thin oil shell slides back, 0.38..0.68 cap beads up & pinches off, >0.68 pure GUV
      const dewet = smoothstep(f / 0.52);
      const detach = smoothstep((f - 0.44) / 0.24);

      // Dewetting amber oil shell / detaching oil droplet
      if (f < 0.88) {
        const oilAlpha = f > 0.7 ? 1 - smoothstep((f - 0.7) / 0.18) : 0.9;
        ctx.save();
        ctx.globalAlpha = oilAlpha;

        if (detach < 0.95) {
          // Sliding oil cap hugging trailing edge of vesicle
          const capX = x - dewet * 9.5;
          const capY = cy - dewet * 4.5;
          const capR = guvR * (1.22 - 0.72 * dewet);
          ctx.beginPath();
          ctx.arc(capX, capY, Math.max(3.6, capR), 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(245, 181, 83, 0.72)';
          ctx.fill();
        }
        if (detach > 0.08) {
          // Detached tiny 1-octanol droplet drifting upward-left away from pure GUV
          const ox = x - 11 - detach * 10;
          const oy = cy - 7 - detach * 10;
          ctx.beginPath();
          ctx.arc(ox, oy, 3.6, 0, Math.PI * 2);
          ctx.fillStyle = '#f5b553';
          ctx.fill();
        }
        ctx.restore();
      }

      // Pure unilamellar GUV emerging
      ctx.beginPath();
      ctx.arc(x, cy, guvR, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(130, 238, 212, 0.24)';
      ctx.fill();
      ctx.save();
      ctx.strokeStyle = '#91f2d3';
      ctx.lineWidth = 2.4;
      ctx.shadowColor = 'rgba(145,242,211,0.5)';
      ctx.shadowBlur = 7;
      ctx.stroke();
      ctx.restore();
    }

    // Crisp PDMS channel walls
    ctx.strokeStyle = 'rgba(155, 232, 220, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    // Top wall segments
    ctx.moveTo(0, cy - iaHalf); ctx.lineTo(j1 - loW * 0.5, cy - iaHalf); ctx.lineTo(j1 - loW * 0.5, 0);
    ctx.moveTo(j1 + loW * 0.5, 0); ctx.lineTo(j1 + loW * 0.5, cy - woHalf); ctx.lineTo(j2 - oaW * 0.5, cy - woHalf); ctx.lineTo(j2 - oaW * 0.5, 0);
    ctx.moveTo(j2 + oaW * 0.5, 0); ctx.lineTo(j2 + oaW * 0.5, cy - outHalf); ctx.lineTo(w, cy - outHalf);
    // Bottom wall segments
    ctx.moveTo(0, cy + iaHalf); ctx.lineTo(j1 - loW * 0.5, cy + iaHalf); ctx.lineTo(j1 - loW * 0.5, h);
    ctx.moveTo(j1 + loW * 0.5, h); ctx.lineTo(j1 + loW * 0.5, cy + woHalf); ctx.lineTo(j2 - oaW * 0.5, cy + woHalf); ctx.lineTo(j2 - oaW * 0.5, h);
    ctx.moveTo(j2 + oaW * 0.5, h); ctx.lineTo(j2 + oaW * 0.5, cy + outHalf); ctx.lineTo(w, cy + outHalf);
    ctx.stroke();

    // Subtle scientific micro-labels
    drawLabel(ctx, 'IA', 10, cy - iaHalf - 10, '#91f2d3');
    drawLabel(ctx, 'LO', j1 + loW * 0.5 + 5, 16, '#ffd27d');
    drawLabel(ctx, 'OA', j2 + oaW * 0.5 + 5, 16, '#89d4ed');
    drawLabel(ctx, 'W/O', (j1 + j2) * 0.5, cy - woHalf - 10, 'rgba(255,210,125,0.8)', 'center');
    drawLabel(ctx, 'DEWETTING → GUVs', w - 12, h - 13, 'rgba(145,242,211,0.78)', 'right');
  };

  // Simulation 3 (Option 3A): Multi-core complex emulsion / synthetic carrier with sequential controlled cargo release
  const drawMultidrugRelease = (ctx, w, h, elapsedMs) => {
    const period = 7500;
    const u = (((elapsedMs % period) + period) % period) / period;

    // Deep formulation backdrop
    const bg = ctx.createRadialGradient(w * 0.36, h * 0.52, 10, w * 0.45, h * 0.52, Math.max(w, h) * 0.75);
    bg.addColorStop(0, '#163c4b');
    bg.addColorStop(0.55, '#0b2431');
    bg.addColorStop(1, '#061620');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.33;
    const cy = h * 0.54;
    const R = Math.min(w, h) * 0.31;

    // Target tissue / cell interface arc on the right
    const targetX = w * 0.87;
    const targetR = h * 0.92;
    ctx.save();
    ctx.beginPath();
    ctx.arc(targetX + targetR * 0.88, cy, targetR, Math.PI * 0.72, Math.PI * 1.28);
    ctx.strokeStyle = 'rgba(145, 242, 211, 0.42)';
    ctx.lineWidth = 4;
    ctx.shadowColor = 'rgba(145, 242, 211, 0.35)';
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(targetX + targetR * 0.88 + 6, cy, targetR, Math.PI * 0.72, Math.PI * 1.28);
    ctx.strokeStyle = 'rgba(145, 242, 211, 0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Outer complex emulsion / synthetic cell shell
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 55, 66, 0.62)';
    ctx.fill();
    ctx.save();
    ctx.strokeStyle = 'rgba(165, 242, 224, 0.72)';
    ctx.lineWidth = 2.6;
    ctx.shadowColor = 'rgba(145, 242, 211, 0.35)';
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, cy, R - 4.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(165, 242, 224, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Three distinct color-coded therapeutic micro-cores (polypharmacy / multi-cargo)
    const cores = [
      { ox: 0.30, oy: -0.34, r: 0.28, color: '#91f2d3', label: 'A', targetY: cy - 36 },
      { ox: 0.34, oy: 0.32, r: 0.27, color: '#ff9a79', label: 'B', targetY: cy + 36 },
      { ox: -0.36, oy: 0.02, r: 0.29, color: '#ffd27d', label: 'C', targetY: cy }
    ];

    const activeIdx = clamp(Math.floor(u * 3), 0, 2);
    const localU = (u * 3) % 1;

    // Draw receptor docking points along target arc
    const dockX = targetX - targetR * 0.11;
    cores.forEach((core, idx) => {
      const isDocking = idx === activeIdx && localU > 0.45;
      const glow = isDocking ? Math.sin(((localU - 0.45) / 0.55) * Math.PI) : 0;
      ctx.save();
      ctx.beginPath();
      ctx.arc(dockX - 2, core.targetY, 4.2 + glow * 4, 0, Math.PI * 2);
      ctx.fillStyle = core.color;
      ctx.globalAlpha = 0.25 + glow * 0.65;
      ctx.shadowColor = core.color;
      ctx.shadowBlur = 12 * glow;
      ctx.fill();
      ctx.restore();
    });

    // Draw the 3 encapsulated micro-cores inside carrier
    cores.forEach((core, idx) => {
      const x = cx + core.ox * R;
      const y = cy + core.oy * R;
      const cr = core.r * R;
      const isActive = idx === activeIdx;
      const pulse = isActive ? Math.sin(localU * Math.PI) : 0;

      ctx.save();
      if (pulse > 0.05) {
        ctx.beginPath();
        ctx.arc(x, y, cr + pulse * 6, 0, Math.PI * 2);
        ctx.strokeStyle = core.color;
        ctx.globalAlpha = 0.38 * pulse;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(x, y, cr * (1 + 0.06 * pulse), 0, Math.PI * 2);
      ctx.fillStyle = core.color + '30';
      ctx.fill();
      ctx.strokeStyle = core.color;
      ctx.lineWidth = 2.1;
      ctx.shadowColor = core.color;
      ctx.shadowBlur = isActive ? 10 : 3;
      ctx.stroke();
      ctx.restore();

      // Tiny inner payload granules inside each core
      for (let g = 0; g < 3; g++) {
        const ga = g * 2.1 + elapsedMs * 0.0008 + idx;
        ctx.beginPath();
        ctx.arc(x + Math.cos(ga) * cr * 0.42, y + Math.sin(ga) * cr * 0.42, 1.8, 0, Math.PI * 2);
        ctx.fillStyle = core.color;
        ctx.fill();
      }
    });

    // Sequential released payload burst from active core across carrier rim -> target interface
    const activeCore = cores[activeIdx];
    const gateAngle = activeIdx === 0 ? -0.35 : (activeIdx === 1 ? 0.35 : 0);
    const gateX = cx + Math.cos(gateAngle) * R;
    const gateY = cy + Math.sin(gateAngle) * R;

    // Transient release gate glow on carrier rim
    const gateGlow = Math.sin(localU * Math.PI);
    ctx.save();
    ctx.beginPath();
    ctx.arc(gateX, gateY, 4 + gateGlow * 3.5, 0, Math.PI * 2);
    ctx.fillStyle = activeCore.color;
    ctx.globalAlpha = 0.65 * gateGlow;
    ctx.shadowColor = activeCore.color;
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.restore();

    // 6 calibrated payload nanocarriers streaming smoothly to target interface
    const particleCount = 6;
    for (let p = 0; p < particleCount; p++) {
      const delay = p * 0.075;
      const pt = clamp((localU - delay) / 0.52, 0, 1);
      if (pt <= 0 || pt >= 1) continue;
      const e = smoothstep(pt);
      const spreadY = (p - (particleCount - 1) / 2) * 5.2 * Math.sin(e * Math.PI);
      const px = gateX + (dockX - 4 - gateX) * e;
      const py = gateY + (activeCore.targetY - gateY) * e + spreadY;
      const alpha = pt < 0.12 ? pt / 0.12 : (pt > 0.85 ? (1 - pt) / 0.15 : 1);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(px, py, 3.1, 0, Math.PI * 2);
      ctx.fillStyle = activeCore.color;
      ctx.shadowColor = activeCore.color;
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.restore();
    }

    drawLabel(ctx, 'MULTI-CORE CARRIER', 12, 16, 'rgba(210,236,232,0.82)');
    drawLabel(ctx, 'TARGET', w - 42, 16, 'rgba(145,242,211,0.78)', 'right');
    drawLabel(ctx, 'SEQUENTIAL RELEASE · CARGO ' + activeCore.label, 12, h - 13, activeCore.color);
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
