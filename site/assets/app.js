/**
 * Serenity Power — 2.5D Cinematic Vector Engine & Interactive Application.
 * Single centralized rAF loop deriving all 16 scenes cleanly from scroll progress p in [0, 1].
 */

const RASTER_SPRITES = new Set([
  'nb-ref-conduit-matrix',
  'nb-ref-sofc-powerhouse',
  'nb-s03-diesel-cutaway',
  'nb-s03-sofc-housing-iso',
]);

const PLANE_SPEEDS = {
  '01-atmosphere': 0.08,
  '02-distant-terrain': 0.18,
  '03-distant-infra': 0.30,
  '04-primary-env': 0.46,
  '05-central-subject': 0.66,
  '06-technical-details': 0.85,
  '07-energy-pathways': 0.92,
  '08-midground-objects': 1.18,
  '09-foreground-framing': 1.55,
  '10-transition-geometry': 2.0,
};

const qs = new URLSearchParams(location.search);
const isScreenshotMode = qs.get('screenshot') === '1';
const forcedReduced = qs.get('reducedMotion') === '1';
const forcedReading = qs.get('reading') === '1';
const forcedP = qs.has('p') ? Math.min(1, Math.max(0, Number(qs.get('p')))) : null;

const reducedMq = matchMedia('(prefers-reduced-motion: reduce)');
const finePointerMq = matchMedia('(pointer: fine)');
const mobileMq = matchMedia('(max-width: 768px)');

const state = {
  scenes: [],
  loadedBundles: new Set(),
  pendingBundles: new Map(),
  p: forcedP ?? 0,
  targetP: forcedP ?? 0,
  px: 0,
  py: 0,
  targetPx: 0,
  targetPy: 0,
  rafId: 0,
  readingMode: forcedReading,
  lang: 'en',
  itDict: null,
  enSnapshot: new Map(),
  inspectorStage: 'gas',
  inspectorCoverOpen: true,
};

const elHeader = document.getElementById('site-header');
const elLoader = document.getElementById('stage-loader');
const elCanvasWrap = document.getElementById('stage-canvas-wrap');
const elWipeOverlay = document.getElementById('scene-wipe-overlay');
const elRail = document.getElementById('scene-rail');
const elSceneName = document.getElementById('stage-scene-name');
const elSpriteHost = document.getElementById('svg-sprite-host');
const elReadingToggle = document.getElementById('reading-toggle');
const elScrollSpacer = document.getElementById('scroll-spacer');

const sceneLayerEls = new Map();
const hudSectionEls = new Map();
const railBtnEls = new Map();

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const isReduced = () => forcedReduced || reducedMq.matches;

async function injectSpriteBundle(bundleName) {
  if (state.loadedBundles.has(bundleName)) return;
  if (state.pendingBundles.has(bundleName)) return state.pendingBundles.get(bundleName);
  const promise = fetch(`assets/bundles/${bundleName}.svg`)
    .then((r) => (r.ok ? r.text() : ''))
    .then((svgText) => {
      if (svgText && elSpriteHost) {
        const div = document.createElement('div');
        div.innerHTML = svgText;
        const svg = div.querySelector('svg');
        if (svg) elSpriteHost.appendChild(svg);
      }
      state.loadedBundles.add(bundleName);
      state.pendingBundles.delete(bundleName);
    })
    .catch(() => {
      state.loadedBundles.add(bundleName);
      state.pendingBundles.delete(bundleName);
    });
  state.pendingBundles.set(bundleName, promise);
  return promise;
}

function plateSrc(plateId) {
  const width = mobileMq.matches ? 800 : 1600;
  return `assets/plates/${plateId}-${width}.webp`;
}

function hydrateSceneMedia(sceneId) {
  const layer = sceneLayerEls.get(sceneId);
  if (!layer) return;
  layer.querySelectorAll('.scene-plate[data-plate-id]').forEach((img) => {
    if (!img.getAttribute('src')) {
      img.src = plateSrc(img.dataset.plateId);
    }
  });
  layer.querySelectorAll('image[data-href]').forEach((imgEl) => {
    if (!imgEl.getAttribute('href')) {
      imgEl.setAttribute('href', imgEl.dataset.href);
    }
  });
}

function isInitiallyEagerScene(scene) {
  if (forcedP === null) return scene.id === 'scene-01';
  const idx = Math.max(0, state.scenes.findIndex((s) => forcedP >= s.scrollWindow[0] && forcedP <= s.scrollWindow[1]));
  const scIdx = state.scenes.findIndex((s) => s.id === scene.id);
  return scIdx === idx || scIdx === idx + 1;
}

function buildSceneDom(scene) {
  const layer = document.createElement('div');
  layer.className = 'scene-layer';
  layer.dataset.sceneId = scene.id;
  layer.dataset.theme = scene.theme;

  const eager = isInitiallyEagerScene(scene);

  if (scene.plate) {
    const img = document.createElement('img');
    img.className = 'scene-plate';
    img.alt = '';
    img.decoding = 'async';
    img.dataset.plateId = scene.plate;
    if (eager) img.src = plateSrc(scene.plate);
    layer.appendChild(img);
  }

  // Z-sandwiched monumental cover title for Scene 1 (between backdrop and near alpine ridge)
  if (scene.id === 'scene-01') {
    const titleDiv = document.createElement('div');
    titleDiv.className = 'cover-z-title';
    titleDiv.id = 'cover-z-title';
    titleDiv.textContent = 'serenity';
    layer.appendChild(titleDiv);
  }

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'scene-svg-stack');
  svg.setAttribute('viewBox', '0 0 1600 900');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');

  // Render layered asset groups ordered by plane depth
  const planeGroups = new Map();
  const getPlaneGroup = (plane) => {
    if (!planeGroups.has(plane)) {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('data-plane', plane);
      svg.appendChild(g);
      planeGroups.set(plane, g);
    }
    return planeGroups.get(plane);
  };

  for (const item of scene.layers || []) {
    if (RASTER_SPRITES.has(item.symbol)) {
      const fo = document.createElementNS('http://www.w3.org/2000/svg', 'image');
      const spriteHref = `assets/plates/${item.symbol}.webp`;
      fo.dataset.href = spriteHref;
      if (eager) fo.setAttribute('href', spriteHref);
      fo.setAttribute('x', String(item.x));
      fo.setAttribute('y', String(item.y));
      fo.setAttribute('width', String(item.w));
      fo.setAttribute('height', String(item.h));
      if (item.opacity != null) fo.setAttribute('opacity', String(item.opacity));
      if (item.mobileHide) fo.setAttribute('class', 'hide-on-mobile');
      getPlaneGroup(item.plane).appendChild(fo);
    } else {
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', `#${item.symbol}`);
      use.setAttribute('x', String(item.x));
      use.setAttribute('y', String(item.y));
      use.setAttribute('width', String(item.w));
      use.setAttribute('height', String(item.h));
      if (item.opacity != null) use.setAttribute('opacity', String(item.opacity));
      if (item.mobileHide) use.setAttribute('class', 'hide-on-mobile');
      if (scene.id === 'scene-04') use.setAttribute('data-comp-id', item.symbol);
      getPlaneGroup(item.plane).appendChild(use);
    }
  }

  // Continuous "Follow the Energy" pathway
  if (scene.threadPath) {
    const gPath = getPlaneGroup('07-energy-pathways');
    const thread = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    thread.setAttribute('d', scene.threadPath);
    thread.setAttribute('fill', 'none');
    thread.setAttribute('pathLength', '1');
    thread.setAttribute('class', 'scene-energy-thread');
    const isDark = scene.theme === 'midnight';
    const col =
      scene.energyMode === 'electrical'
        ? (isDark ? '#76BCE3' : '#2A6EA6')
        : (isDark ? '#E39B52' : '#C4742E');
    thread.setAttribute('stroke', col);
    thread.setAttribute('stroke-width', '2.5');
    thread.setAttribute('stroke-linecap', 'round');
    if (scene.energyMode === 'gas' || scene.energyMode === 'network') {
      thread.setAttribute('stroke-dasharray', '10 6');
    }
    gPath.appendChild(thread);
  }

  // Scene 1 Z-foreground alpine ridge sits cleanly ABOVE the cover-z-title
  if (scene.id === 'scene-01' && scene.wipeLayer) {
    const nearSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    nearSvg.setAttribute('class', 'scene-near-overlay');
    nearSvg.setAttribute('viewBox', '0 0 1344 756');
    nearSvg.setAttribute('preserveAspectRatio', 'xMidYMax slice');
    const u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    u.setAttribute('href', `#${scene.wipeLayer}`);
    u.setAttribute('x', '0');
    u.setAttribute('y', '0');
    u.setAttribute('width', '1344');
    u.setAttribute('height', '756');
    nearSvg.appendChild(u);
    layer.appendChild(svg);
    layer.appendChild(nearSvg);
  } else {
    layer.appendChild(svg);
  }

  elCanvasWrap.appendChild(layer);
  sceneLayerEls.set(scene.id, layer);
}

function setWipeGraphic(wipeId, wipeIdRight = null, transformStyle = '', rightTransform = '') {
  if (!wipeId) {
    elWipeOverlay.classList.remove('is-active');
    elWipeOverlay.innerHTML = '';
    return;
  }
  elWipeOverlay.classList.add('is-active');
  const rightUse = wipeIdRight
    ? `<use href="#${wipeIdRight}" x="0" y="0" width="1600" height="900" style="transform:${rightTransform};transform-box:view-box;transform-origin:center center"/>`
    : '';
  elWipeOverlay.innerHTML = `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" style="width:100%;height:100%;display:block">
    <use href="#${wipeId}" x="0" y="0" width="1600" height="900" style="transform:${transformStyle};transform-box:view-box;transform-origin:center center"/>
    ${rightUse}
  </svg>`;
}

function render(p) {
  if (state.readingMode) return;
  document.documentElement.style.setProperty('--p', p.toFixed(5));
  document.body.classList.toggle('has-scrolled', p > 0.024);

  const scenes = state.scenes;
  if (!scenes.length) return;

  // Determine primary scene + active transition
  let idx = scenes.findIndex((s) => p >= s.scrollWindow[0] && p < s.scrollWindow[1]);
  if (idx < 0) idx = p >= 1 ? scenes.length - 1 : 0;

  const cur = scenes[idx];
  const next = scenes[idx + 1] || null;
  const tr = cur.transitionOut;
  const inTrans = Boolean(next && tr && p > tr.start && p <= tr.end && !isReduced());
  const t = inTrans ? clamp01((p - tr.start) / (tr.end - tr.start)) : 0;

  // Hydrate current scene media, and preload adjacent scene bundles/plates once scrolling starts
  hydrateSceneMedia(cur.id);
  if (p > 0.005 || forcedP !== null) {
    if (next) {
      injectSpriteBundle(next.id);
      hydrateSceneMedia(next.id);
      if (next.plate) {
        const img = sceneLayerEls.get(next.id)?.querySelector('.scene-plate');
        if (img && img.decode) img.decode().catch(() => {});
      }
    }
    if (idx > 0) {
      injectSpriteBundle(scenes[idx - 1].id);
      hydrateSceneMedia(scenes[idx - 1].id);
    }
  }

  // Header & footer theme sync
  const visualScene = inTrans && t > 0.55 ? next : cur;
  if (elHeader) elHeader.dataset.theme = visualScene.theme;
  if (elSceneName) elSceneName.textContent = `${String(visualScene.index).padStart(2, '0')} / 16 · ${visualScene.title}`;

  // Sync HUD copy pocket visibility cleanly (fade out cleanly before wipe reaches center seam)
  const hudActive = inTrans && t > 0.5 ? next : cur;
  const hudOpacity = inTrans ? (t < 0.5 ? clamp01(1 - t / 0.28) : clamp01((t - 0.72) / 0.28)) : 1;
  for (const [id, sec] of hudSectionEls.entries()) {
    const isVis = id === hudActive.id;
    sec.classList.toggle('is-visible', isVis);
    sec.style.opacity = isVis ? String(hudOpacity) : '';
    sec.style.visibility = isVis && hudOpacity <= 0.01 ? 'hidden' : '';
  }
  for (const [id, btn] of railBtnEls.entries()) {
    btn.setAttribute('aria-current', id === hudActive.id ? 'true' : 'false');
  }

  // Strictly cull: only cur (and next strictly inside [tStart, tEnd]) are visible
  const hideMobile = mobileMq.matches;
  const localSpan = Math.max(0.001, cur.scrollWindow[1] - cur.scrollWindow[0]);
  const localP = clamp01((p - cur.scrollWindow[0]) / localSpan);

  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];
    const layer = sceneLayerEls.get(sc.id);
    if (!layer) continue;

    const showCur = i === idx;
    const showNext = inTrans && i === idx + 1;
    layer.classList.toggle('is-active', showCur || showNext);

    if (!showCur && !showNext) {
      layer.style.clipPath = '';
      layer.style.transform = '';
      continue;
    }

    // Apply subtle multi-plane parallax within active scene
    const progressRef = showCur ? localP : 0;
    const motionFactor = isReduced() ? 0 : hideMobile ? 0.45 : 1;
    const ptrX = isReduced() || !finePointerMq.matches ? 0 : state.px * 14;
    const ptrY = isReduced() || !finePointerMq.matches ? 0 : state.py * 9;

    const plate = layer.querySelector('.scene-plate');
    if (plate) {
      const zScale = 1.04 + progressRef * 0.05 * motionFactor;
      const panX = (progressRef - 0.5) * -18 * motionFactor + ptrX * 0.25;
      const panY = (progressRef - 0.5) * -10 * motionFactor + ptrY * 0.25;
      plate.style.transform = `translate3d(${panX.toFixed(1)}px, ${panY.toFixed(1)}px, 0) scale(${zScale.toFixed(3)})`;
    }

    if (sc.id === 'scene-01') {
      const zTitle = layer.querySelector('#cover-z-title');
      if (zTitle) {
        const ty = progressRef * -72 * motionFactor + ptrY * 0.45;
        zTitle.style.transform = `translate3d(${(ptrX * 0.4).toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
        zTitle.style.opacity = String(clamp01(1 - progressRef * 1.4));
      }
      const near = layer.querySelector('.scene-near-overlay');
      if (near) {
        const nScale = 1 + progressRef * 0.35 * motionFactor;
        const nTy = progressRef * 48 * motionFactor;
        near.style.transform = `translate3d(${(ptrX * 1.3).toFixed(1)}px, ${nTy.toFixed(1)}px, 0) scale(${nScale.toFixed(3)})`;
      }
    }

    layer.querySelectorAll('[data-plane]').forEach((g) => {
      const speed = PLANE_SPEEDS[g.dataset.plane] ?? 0.5;
      const tx = ((progressRef - 0.5) * -28 * speed * motionFactor) + ptrX * speed;
      const ty = ((progressRef - 0.5) * -18 * speed * motionFactor) + ptrY * speed;
      g.setAttribute('transform', `translate(${tx.toFixed(1)} ${ty.toFixed(1)})`);
    });

    // Scene 4 exploded inspector animation
    if (sc.id === 'scene-04') {
      updateScene4Visuals(layer);
    }

    // Physical transition transforms & clip-paths (strictly 1-way or parting doors)
    layer.style.clipPath = '';
    layer.style.transform = '';
    layer.style.opacity = '1';
  }

  // Handle physical wipe mask strictly inside transition window
  if (!inTrans) {
    setWipeGraphic(null);
    return;
  }

  const outLayer = sceneLayerEls.get(cur.id);
  const inLayer = sceneLayerEls.get(next.id);
  const type = tr.type;

  if (type === 'vertical-column-wipe' && cur.wipeLayer) {
    const xPct = (1 - t) * 118 - 59; // sweeps across from right to left one-way
    setWipeGraphic(cur.wipeLayer, null, `translateX(${xPct.toFixed(2)}%)`);
    if (inLayer) inLayer.style.clipPath = `inset(0 0 0 ${Math.max(0, (1 - t) * 100).toFixed(2)}%)`;
  } else if (type === 'horizontal-ledge-tilt' && cur.wipeLayer) {
    const yPct = (1 - t) * 112 - 56;
    setWipeGraphic(cur.wipeLayer, null, `translateY(${yPct.toFixed(2)}%)`);
    if (inLayer) inLayer.style.clipPath = `inset(${Math.max(0, (1 - t) * 100).toFixed(2)}% 0 0 0)`;
  } else if (type === 'parting-doors' && cur.wipeLayer && cur.wipeLayerRight) {
    // Doors close from flanks [0..0.42], hold closed [0.42..0.58] while scene swaps behind seam, open [0.58..1]
    let doorOffsetPct;
    if (t < 0.42) {
      doorOffsetPct = 52 * (1 - t / 0.42);
      if (inLayer) inLayer.classList.remove('is-active');
    } else if (t <= 0.58) {
      doorOffsetPct = 0;
      if (outLayer) outLayer.classList.toggle('is-active', t < 0.5);
      if (inLayer) inLayer.classList.toggle('is-active', t >= 0.5);
    } else {
      doorOffsetPct = 52 * ((t - 0.58) / 0.42);
      if (outLayer) outLayer.classList.remove('is-active');
    }
    setWipeGraphic(
      cur.wipeLayer,
      cur.wipeLayerRight,
      `translateX(-${doorOffsetPct.toFixed(2)}%)`,
      `translateX(${doorOffsetPct.toFixed(2)}%)`
    );
  } else if (type === 'aperture-zoom' && cur.wipeLayer) {
    const zOut = 1 + t * 1.4;
    setWipeGraphic(cur.wipeLayer, null, `scale(${zOut.toFixed(3)})`);
    const tReveal = clamp01((t - 0.14) / 0.86);
    const irisX = cur.id === 'scene-01' ? 75 : 72;
    const irisY = cur.id === 'scene-01' ? 72 : 58;
    if (inLayer) inLayer.style.clipPath = `circle(${(tReveal * 125).toFixed(2)}% at ${irisX}% ${irisY}%)`;
  } else if (type === 'ridge-wipe' && cur.wipeLayer) {
    const shift = (0.5 - t) * 140;
    setWipeGraphic(cur.wipeLayer, null, `translate(${shift.toFixed(1)}%, ${(shift * 0.4).toFixed(1)}%)`);
    if (inLayer) inLayer.style.clipPath = `inset(${Math.max(0, (1 - t) * 100).toFixed(2)}% 0 0 0)`;
  } else {
    // Smooth architectural scale / pan continuity across shared sky/horizon
    setWipeGraphic(null);
    if (outLayer) outLayer.style.opacity = String(1 - t);
    if (inLayer) inLayer.style.opacity = String(t);
  }
}

function updateScene4Visuals(layer) {
  const stage = state.inspectorStage;
  const coverOpen = state.inspectorCoverOpen;
  layer.querySelectorAll('[data-comp-id]').forEach((el) => {
    const cid = el.getAttribute('data-comp-id');
    if (cid === 'nb-mech-bop-01-enclosure') {
      el.setAttribute('transform', coverOpen ? 'translate(0 -92)' : 'translate(0 185)');
      el.setAttribute('opacity', coverOpen ? '0.28' : '0.98');
    } else if (cid === 'nb-mech-bop-02-scrubber' || cid === 'nb-mech-bop-06-reformer') {
      el.setAttribute('opacity', !coverOpen ? '0.25' : stage === 'gas' ? '1' : '0.45');
    } else if (cid === 'nb-mech-bop-04-stack') {
      el.setAttribute('opacity', !coverOpen ? '0.25' : stage === 'conversion' ? '1' : '0.52');
    } else if (cid === 'nb-mech-bop-05-recuperator' || cid === 'nb-mech-bop-07-inverter') {
      el.setAttribute('opacity', !coverOpen ? '0.25' : stage === 'output' ? '1' : '0.48');
    }
  });
}

function scrollToScene(sceneId) {
  const sc = state.scenes.find((s) => s.id === sceneId);
  if (!sc) return;
  if (state.readingMode) {
    const target = document.getElementById(sc.slug);
    if (target) target.scrollIntoView({ behavior: isReduced() ? 'auto' : 'smooth' });
    return;
  }
  injectSpriteBundle(sc.id);
  hydrateSceneMedia(sc.id);
  const restP = sc.id === 'scene-01' ? 0 : sc.scrollWindow[0] + (sc.scrollWindow[1] - sc.scrollWindow[0]) * 0.42;
  const maxScroll = Math.max(1, elScrollSpacer.offsetHeight - innerHeight);
  window.scrollTo({
    top: Math.round(restP * maxScroll),
    behavior: isReduced() || isScreenshotMode ? 'auto' : 'smooth',
  });
  if (isReduced() || isScreenshotMode) {
    state.targetP = restP;
    state.p = restP;
    render(restP);
  }
}

function tick() {
  state.rafId = 0;
  if (state.readingMode) return;
  const maxScroll = Math.max(1, elScrollSpacer.offsetHeight - innerHeight);
  if (forcedP === null) {
    state.targetP = clamp01(window.scrollY / maxScroll);
  }
  const smooth = isScreenshotMode || isReduced() ? 1 : 0.22;
  state.p += (state.targetP - state.p) * smooth;
  state.px += (state.targetPx - state.px) * 0.14;
  state.py += (state.targetPy - state.py) * 0.14;

  render(state.p);

  if (
    Math.abs(state.targetP - state.p) > 0.0004 ||
    Math.abs(state.targetPx - state.px) > 0.002 ||
    Math.abs(state.targetPy - state.py) > 0.002
  ) {
    scheduleTick();
  }
}

function scheduleTick() {
  if (!state.rafId) state.rafId = requestAnimationFrame(tick);
}

function bindInteractions() {
  // APG keyboard ArrowLeft / ArrowRight / Home / End navigation across all [role="tablist"] controls
  document.querySelectorAll('[role="tablist"]').forEach((tablist) => {
    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
    tablist.addEventListener('keydown', (e) => {
      const idx = tabs.indexOf(document.activeElement);
      if (idx < 0) return;
      let nextIdx = -1;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = tabs.length - 1;
      if (nextIdx >= 0) {
        e.preventDefault();
        tabs[nextIdx].focus();
        tabs[nextIdx].click();
      }
    });
  });

  // Scene jumps (header nav, buttons, rail, mobile drawer)
  document.addEventListener('click', (e) => {
    const jumper = e.target.closest('[data-jump]');
    if (jumper) {
      e.preventDefault();
      const targetScene = jumper.getAttribute('data-jump');
      const dlg = document.getElementById('mobile-nav-dialog');
      if (dlg?.open) dlg.close();
      if (jumper.dataset.prefill) {
        applyContactPrefill(jumper.dataset.prefill, jumper.dataset.sector || '');
      }
      scrollToScene(targetScene);
      return;
    }

    const prefillBtn = e.target.closest('[data-prefill]');
    if (prefillBtn && !prefillBtn.hasAttribute('data-jump')) {
      applyContactPrefill(prefillBtn.dataset.prefill, prefillBtn.dataset.sector || '');
    }
  });

  // Reading mode toggle
  if (elReadingToggle) {
    elReadingToggle.addEventListener('click', () => {
      state.readingMode = !state.readingMode;
      document.body.classList.toggle('reading-mode', state.readingMode);
      elReadingToggle.setAttribute('aria-pressed', String(state.readingMode));
      if (!state.readingMode) {
        render(state.p);
      }
    });
  }

  // Mobile dialog drawer
  const mobBtn = document.getElementById('mobile-menu-btn');
  const mobDlg = document.getElementById('mobile-nav-dialog');
  const mobClose = document.getElementById('mobile-nav-close');
  const mobReading = document.getElementById('mobile-reading-btn');
  if (mobBtn && mobDlg) {
    mobBtn.addEventListener('click', () => mobDlg.showModal());
    mobClose?.addEventListener('click', () => mobDlg.close());
  }
  if (mobReading && elReadingToggle) {
    mobReading.addEventListener('click', () => {
      mobDlg?.close();
      elReadingToggle.click();
    });
  }

  // Scene 4 System Inspector tabs & cover toggle
  const inspectorDesc = {
    gas: '<strong>01 Fuel Handling:</strong> Desulfurization, pressure regulation, and pre-reforming condition natural gas, biogas/RNG, or hydrogen before entering the anode.',
    conversion: '<strong>02 Ceramic Stack:</strong> Metal-supported SOFC cells convert chemical fuel energy electrochemically at high target efficiency (>60% target).',
    output: '<strong>03 Thermal & Output:</strong> Recuperative heat exchange, DC/DC conditioning, and telemetry deliver steady site power.',
  };
  const elReadout = document.getElementById('inspector-readout');
  const elCoverBtn = document.getElementById('inspector-cover-btn');
  document.querySelectorAll('[data-stage]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.inspectorStage = btn.dataset.stage;
      state.inspectorCoverOpen = true;
      document.querySelectorAll('[data-stage]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      if (elCoverBtn) {
        elCoverBtn.setAttribute('aria-pressed', 'true');
        elCoverBtn.textContent = 'Cover: Open';
      }
      if (elReadout) elReadout.innerHTML = inspectorDesc[state.inspectorStage] || '';
      scheduleTick();
    });
  });
  if (elCoverBtn) {
    elCoverBtn.addEventListener('click', () => {
      state.inspectorCoverOpen = !state.inspectorCoverOpen;
      elCoverBtn.setAttribute('aria-pressed', String(state.inspectorCoverOpen));
      elCoverBtn.textContent = state.inspectorCoverOpen ? 'Cover: Open' : 'Cover: Closed';
      scheduleTick();
    });
  }

  // Scene 7 Comparison Tabs (300 kW vs 100 W)
  document.querySelectorAll('[data-comp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.comp;
      document.querySelectorAll('[data-comp]').forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', String(on));
      });
      const p300 = document.getElementById('comp-panel-300kw');
      const p100 = document.getElementById('comp-panel-100w');
      if (p300) p300.hidden = target !== '300kw';
      if (p100) p100.hidden = target !== '100w';
    });
  });

  // Scene 11 Distributed Power Sector Tabs
  const sectorCopy = {
    utilities: '<strong>Remote Utilities &amp; Microgrids:</strong> Steady local power for northern communities and grid-edge substations where diesel transport is costly.',
    rental: '<strong>Rental Power Providers:</strong> Potential quieter (<40 dB target) modular generation route as multi-kW units mature.',
    mining: '<strong>Mining &amp; Industrial Operations:</strong> On-site electricity where suitable fuel supply and industrial electrical demand coincide.',
    aviation: '<strong>Aviation GSE (1 kW DAIR + RXN HUB):</strong> Awarded $75,000 DAIR funding to develop a 1 kW-class hydrogen-enabled charging and resilient power station.',
  };
  const elSectorDetail = document.getElementById('sector-detail');
  document.querySelectorAll('[data-sector-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.sectorTab;
      document.querySelectorAll('[data-sector-tab]').forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', String(on));
      });
      if (elSectorDetail) elSectorDetail.innerHTML = sectorCopy[key] || '';
    });
  });

  // Scene 14 News Filter Controls
  document.querySelectorAll('[data-news-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const filter = btn.dataset.newsFilter;
      document.querySelectorAll('[data-news-filter]').forEach((b) => b.classList.toggle('is-active', b === btn));
      document.querySelectorAll('#news-archive-grid .news-card').forEach((card) => {
        const cats = (card.dataset.cat || '').split(/\s+/);
        card.hidden = filter !== 'all' && !cats.includes(filter);
      });
    });
  });

  // Scene 16 Inquiry Draft Studio
  const form = document.getElementById('inquiry-form');
  const draftBox = document.getElementById('draft-ready-box');
  const draftPreview = document.getElementById('draft-preview');
  const draftMailto = document.getElementById('draft-mailto');
  const draftGmail = document.getElementById('draft-gmail');
  const draftCopy = document.getElementById('draft-copy');

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('inq-name')?.value.trim() || '';
      const email = document.getElementById('inq-email')?.value.trim() || '';
      const company = document.getElementById('inq-company')?.value.trim() || 'Not specified';
      const industry = document.getElementById('inq-industry')?.value || 'Not specified';
      const focus = document.getElementById('inq-focus')?.value || 'General Inquiry';
      const msg = document.getElementById('inq-message')?.value.trim() || '';

      const subject = `Serenity Power inquiry from ${name || company}`;
      const body = [
        `Name: ${name}`,
        `Email: ${email}`,
        `Company: ${company}`,
        `Industry Focus: ${industry}`,
        `Topic: ${focus}`,
        '',
        'Message:',
        msg,
      ].join('\n');

      if (draftPreview) draftPreview.textContent = body;
      if (draftMailto) draftMailto.href = `mailto:contact@serenitypower.ca?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      if (draftGmail) draftGmail.href = `https://mail.google.com/mail/?view=cm&to=contact@serenitypower.ca&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      if (draftBox) {
        draftBox.hidden = false;
        draftBox.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  if (draftCopy && draftPreview) {
    draftCopy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(draftPreview.textContent);
        const status = document.getElementById('draft-status');
        if (status) status.textContent = 'Email draft copied — paste into any email client to send to contact@serenitypower.ca';
      } catch {
        // ignore clipboard permission errors
      }
    });
  }

  // EN | IT Toggle
  const btnEn = document.getElementById('lang-en');
  const btnIt = document.getElementById('lang-it');
  if (btnEn && btnIt) {
    btnEn.addEventListener('click', () => switchLanguage('en'));
    btnIt.addEventListener('click', () => switchLanguage('it'));
  }

  // Keyboard navigation between scenes when stage focused/active
  addEventListener('keydown', (e) => {
    if (state.readingMode || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    if (e.key === 'PageDown') {
      e.preventDefault();
      const idx = state.scenes.findIndex((s) => state.p >= s.scrollWindow[0] && state.p < s.scrollWindow[1]);
      const next = state.scenes[Math.min(state.scenes.length - 1, Math.max(0, idx) + 1)];
      if (next) scrollToScene(next.id);
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      const idx = state.scenes.findIndex((s) => state.p >= s.scrollWindow[0] && state.p < s.scrollWindow[1]);
      const prev = state.scenes[Math.max(0, idx - 1)];
      if (prev) scrollToScene(prev.id);
    }
  });
}

function applyContactPrefill(focusVal, sectorVal) {
  const fSel = document.getElementById('inq-focus');
  const sSel = document.getElementById('inq-industry');
  if (fSel && focusVal) {
    for (const opt of fSel.options) {
      if (opt.value === focusVal) {
        fSel.value = focusVal;
        break;
      }
    }
  }
  if (sSel && sectorVal) {
    for (const opt of sSel.options) {
      if (opt.value === sectorVal) {
        sSel.value = sectorVal;
        break;
      }
    }
  }
}

function resolveKey(obj, pathStr) {
  return pathStr.split('.').reduce((acc, k) => (acc != null ? acc[k] : undefined), obj);
}

async function switchLanguage(lang) {
  if (lang === state.lang) return;
  if (lang === 'it' && !state.itDict) {
    try {
      const r = await fetch('assets/i18n-it.json');
      if (r.ok) state.itDict = await r.json();
    } catch {
      return;
    }
  }
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (!state.enSnapshot.has(el)) state.enSnapshot.set(el, el.textContent);
    if (lang === 'en') {
      el.textContent = state.enSnapshot.get(el);
    } else if (state.itDict) {
      const val = resolveKey(state.itDict, key);
      if (typeof val === 'string') el.textContent = val;
    }
  });
  state.lang = lang;
  document.documentElement.lang = lang;
  document.getElementById('lang-en')?.setAttribute('aria-pressed', String(lang === 'en'));
  document.getElementById('lang-it')?.setAttribute('aria-pressed', String(lang === 'it'));
}

async function boot() {
  const scenesResp = await fetch('assets/scenes.json').then((r) => r.json());
  state.scenes = scenesResp.scenes || [];

  // Load critical Beat-0 SVG bundles cleanly
  await Promise.all([injectSpriteBundle('shared-symbols'), injectSpriteBundle('scene-01')]);

  // Build scene layers & HUD maps
  for (const sc of state.scenes) {
    buildSceneDom(sc);
    const sec = document.querySelector(`.atlas-scene[data-scene="${sc.id}"]`);
    if (sec) hudSectionEls.set(sc.id, sec);

    if (elRail) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.title = sc.title;
      b.setAttribute('aria-label', `Scene ${sc.index}: ${sc.title}`);
      b.addEventListener('click', () => scrollToScene(sc.id));
      elRail.appendChild(b);
      railBtnEls.set(sc.id, b);
    }
  }

  bindInteractions();

  if (state.readingMode) {
    document.body.classList.add('reading-mode');
    if (elReadingToggle) elReadingToggle.setAttribute('aria-pressed', 'true');
  } else {
    document.body.classList.add('cinematic-ready');
  }

  // Handle initial hash jump (unless ?p= is explicitly pinned)
  let activeBootSceneId = 'scene-01';
  if (forcedP === null && location.hash && !state.readingMode) {
    const targetId = location.hash.slice(1);
    const targetSec = document.getElementById(targetId);
    const sceneId = targetSec?.dataset.scene;
    const sc = state.scenes.find((s) => s.id === sceneId);
    if (sc) {
      activeBootSceneId = sc.id;
      const restP = sc.id === 'scene-01' ? 0 : sc.scrollWindow[0] + (sc.scrollWindow[1] - sc.scrollWindow[0]) * 0.42;
      const maxScroll = Math.max(1, elScrollSpacer.offsetHeight - innerHeight);
      window.scrollTo(0, Math.round(restP * maxScroll));
      state.p = restP;
      state.targetP = restP;
      await injectSpriteBundle(sc.id);
      hydrateSceneMedia(sc.id);
    }
  }

  // If ?p= is given in QA, preload target scene's sprite bundle + plate before marking screenshot-ready
  if (forcedP !== null) {
    const idx = Math.max(0, state.scenes.findIndex((s) => forcedP >= s.scrollWindow[0] && forcedP <= s.scrollWindow[1]));
    const sc = state.scenes[idx] || state.scenes[0];
    activeBootSceneId = sc.id;
    await injectSpriteBundle(sc.id);
    hydrateSceneMedia(sc.id);
    if (state.scenes[idx + 1]) {
      await injectSpriteBundle(state.scenes[idx + 1].id);
      hydrateSceneMedia(state.scenes[idx + 1].id);
    }
  }

  // Wait for Beat-0 / visible plate <img> & fonts (strictly naturalWidth > 0, never Promise.all(decode))
  const activeLayers = Array.from(elCanvasWrap.querySelectorAll('.scene-plate'));
  const targetPlateImgs = activeLayers.filter((img) => {
    const scId = img.closest('.scene-layer')?.dataset.sceneId;
    if (forcedP !== null) {
      const idx = Math.max(0, state.scenes.findIndex((s) => forcedP >= s.scrollWindow[0] && forcedP <= s.scrollWindow[1]));
      return scId === state.scenes[idx]?.id || scId === state.scenes[idx + 1]?.id;
    }
    return scId === activeBootSceneId;
  });

  await Promise.all([
    document.fonts.ready,
    ...targetPlateImgs.map(
      (img) =>
        new Promise((resolve) => {
          if (img.complete && img.naturalWidth > 0) return resolve();
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          setTimeout(done, 4500);
        })
    ),
  ]);

  render(state.p);

  if (isScreenshotMode && elLoader) {
    elLoader.style.display = 'none';
  } else if (elLoader) {
    elLoader.classList.add('is-done');
  }

  // Listeners for continuous scrolling & fine pointer parallax
  addEventListener('scroll', scheduleTick, { passive: true });
  addEventListener('resize', () => {
    // Update responsive plate sizes only on already-hydrated scenes
    document.querySelectorAll('.scene-plate[data-plate-id]').forEach((img) => {
      if (!img.getAttribute('src')) return;
      const desired = plateSrc(img.dataset.plateId);
      if (!img.src.endsWith(desired)) img.src = desired;
    });
    render(state.p);
  }, { passive: true });

  addEventListener('pointermove', (e) => {
    if (!finePointerMq.matches || isReduced() || isScreenshotMode || state.readingMode) return;
    state.targetPx = (e.clientX / innerWidth - 0.5) * 2;
    state.targetPy = (e.clientY / innerHeight - 0.5) * 2;
    scheduleTick();
  }, { passive: true });

  // Lazily warm-preload Scene 2 & Scene 3 only on first user interaction
  if (!isScreenshotMode && forcedP === null) {
    const warmNext = () => {
      injectSpriteBundle('scene-02');
      hydrateSceneMedia('scene-02');
      removeEventListener('scroll', warmNext);
      removeEventListener('pointerdown', warmNext);
      removeEventListener('keydown', warmNext);
    };
    addEventListener('scroll', warmNext, { once: true, passive: true });
    addEventListener('pointerdown', warmNext, { once: true, passive: true });
    addEventListener('keydown', warmNext, { once: true, passive: true });
  }

  if (isScreenshotMode) {
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        document.body.id = 'screenshot-ready';
      })
    );
  }
}

boot().catch((err) => {
  console.error('Atlas boot failed:', err);
  document.body.classList.add('reading-mode');
  if (elLoader) elLoader.style.display = 'none';
  if (isScreenshotMode) document.body.id = 'screenshot-ready';
});
