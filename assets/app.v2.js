(() => {
  'use strict';

  const menu = document.querySelector('.mobile-nav');
  if (menu) {
    menu.addEventListener('click', (e) => {
      if (e.target.closest('a')) menu.open = false;
    });
    document.addEventListener('click', (e) => {
      if (menu.open && !menu.contains(e.target)) menu.open = false;
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menu.open) {
        menu.open = false;
        const sum = menu.querySelector('summary');
        if (sum) sum.focus();
      }
    });
  }

  // Copy direct email button
  const copyEmail = document.getElementById('copy-email');
  const copyFeedback = document.getElementById('copy-feedback');
  let copyTimer = 0;
  if (copyEmail && window.isSecureContext && navigator.clipboard && navigator.clipboard.writeText) {
    copyEmail.hidden = false;
    copyEmail.addEventListener('click', async () => {
      clearTimeout(copyTimer);
      try {
        await navigator.clipboard.writeText('contact@serenitypower.ca');
        copyFeedback.textContent = 'Email copied: contact@serenitypower.ca';
      } catch {
        copyFeedback.textContent = 'Copy the address above: contact@serenitypower.ca';
      }
      copyTimer = setTimeout(() => { copyFeedback.textContent = ''; }, 4000);
    });
  }

  // Dynamic disclosure summary labels
  const studyToggle = document.querySelector('.study-toggle');
  const studyLabel = studyToggle ? studyToggle.querySelector('summary') : null;
  const syncStudyLabel = () => {
    if (studyLabel) studyLabel.textContent = studyToggle.open ? 'Lower the cover' : 'Lift the cover';
  };
  if (studyToggle) {
    syncStudyLabel();
    studyToggle.addEventListener('toggle', syncStudyLabel);
  }
  document.querySelectorAll('.stage-label').forEach((l) =>
    l.addEventListener('click', () => { if (studyToggle) studyToggle.open = true; })
  );
  document.querySelectorAll('.stage-radio').forEach((r) =>
    r.addEventListener('change', () => { if (studyToggle) studyToggle.open = true; })
  );

  const coverageToggle = document.getElementById('more-coverage-toggle');
  const coverageSummary = coverageToggle ? coverageToggle.querySelector('summary') : null;
  const coverageClosedText = coverageSummary ? coverageSummary.textContent.trim() : 'More coverage';
  const syncCoverageLabel = () => {
    if (coverageSummary) {
      coverageSummary.textContent = coverageToggle.open ? 'Show fewer updates' : coverageClosedText;
    }
  };
  if (coverageToggle) {
    syncCoverageLabel();
    coverageToggle.addEventListener('toggle', syncCoverageLabel);
  }

  // Contact inquiry builder (opens pre-filled mailto + shows copy-details fallback)
  const inquiryForm = document.getElementById('contact-form');
  const inquiryFallback = document.getElementById('inquiry-fallback');
  const copyDetailsBtn = document.getElementById('copy-inquiry-details');
  const inquiryStatus = document.getElementById('inquiry-copy-status');
  let lastPreparedMessage = '';
  if (inquiryForm) {
    inquiryForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(inquiryForm);
      const name = String(data.get('name') || '').trim();
      const email = String(data.get('email') || '').trim();
      const company = String(data.get('company') || '').trim();
      const industry = String(data.get('industry') || '').trim();
      const message = String(data.get('message') || '').trim();

      const subject = `Serenity Power inquiry — ${company || name || 'New conversation'}`;
      const bodyLines = [
        'Hello Serenity Power,',
        '',
        message || 'I would like to discuss Serenity Power systems.',
        '',
        `Name: ${name}`,
        `Email: ${email}`,
        `Company / Organisation: ${company}`,
        `Industry focus: ${industry || 'Not specified'}`,
      ];
      lastPreparedMessage = `To: contact@serenitypower.ca\nSubject: ${subject}\n\n${bodyLines.join('\n')}`;

      if (inquiryFallback) inquiryFallback.hidden = false;
      if (inquiryStatus) inquiryStatus.textContent = '';

      const mailtoUrl = `mailto:contact@serenitypower.ca?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyLines.join('\n'))}`;
      window.location.href = mailtoUrl;
    });
  }
  if (copyDetailsBtn && navigator.clipboard && navigator.clipboard.writeText) {
    copyDetailsBtn.addEventListener('click', async () => {
      if (!lastPreparedMessage) return;
      try {
        await navigator.clipboard.writeText(lastPreparedMessage);
        if (inquiryStatus) inquiryStatus.textContent = 'Inquiry details copied.';
      } catch {
        if (inquiryStatus) inquiryStatus.textContent = 'Please email contact@serenitypower.ca directly.';
      }
    });
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) =>
      entries.forEach((e) => e.target.classList.toggle('is-visible', e.isIntersecting))
    );
    document.querySelectorAll('.market-motion, .contact-contour').forEach((e) => observer.observe(e));
    document.addEventListener('visibilitychange', () =>
      document.documentElement.classList.toggle('tab-hidden', document.hidden)
    );
  }

  if (new URLSearchParams(location.search).has('static')) return;

  const root = document.documentElement;
  const body = document.body;
  const $ = (id) => document.getElementById(id);
  const stage = document.querySelector('.stage');
  const sections = [...document.querySelectorAll('.chapter')];
  const nav = [...document.querySelectorAll('.chapter-nav a')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  const ids = [
    'sky', 'hero-cue', 'hero-word', 'world', 'terrain', 'water', 'ground', 'site-trees',
    'source', 'source-label', 'loads', 'windows', 'monitor-trace', 'monitor-signal',
    'control-light', 'unit', 'unit-inside', 'unit-shell', 'unit-overview-label',
    'handling-layer', 'conversion-layer', 'output-layer', 'lid', 'stage-connectors',
    'stage-gas-pulse', 'stage-power-pulse', 'anatomy-labels', 'gas-held', 'electrical',
    'branch-one', 'branch-two', 'pump-port', 'control-port', 'pump-pulse', 'control-pulse',
    'thread', 'thread-under', 'signals', 'legend', 'end-orbit', 'end-bridge',
    'chapter-count', 'rail-hint', 'art-caption'
  ];
  const el = Object.fromEntries(ids.map((id) => [id, $(id)]));

  const curves = [
    [64, 600, 193, 566, 301, 618, 413, 583, 525, 548, 640, 601, 753, 574, 866, 547, 922, 580, 1027, 551],
    [291, 498, 313, 508, 331, 509, 350, 503, 369, 497, 384, 488, 402, 479, 420, 470, 438, 464, 458, 461],
    [291, 498, 313, 508, 331, 509, 350, 503, 369, 497, 384, 488, 402, 479, 420, 470, 438, 464, 458, 461],
    [650, 505, 680, 520, 700, 534, 742, 510, 780, 490, 790, 475, 820, 468, 845, 461, 859, 457, 874, 447],
    [650, 505, 680, 520, 700, 534, 742, 510, 780, 490, 790, 475, 820, 468, 845, 461, 859, 457, 874, 447]
  ];

  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const ramp = (p, a, b) => smooth((p - a) / (b - a));
  const opacity = (id, v) => { el[id].style.opacity = clamp(v).toFixed(3); };
  const trans = (id, x, y, s = 1) =>
    el[id].setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${s.toFixed(4)})`);

  const regions = [...document.querySelectorAll('.company-section')];
  const siteNav = [...document.querySelectorAll('.global-nav a, .mobile-nav nav a, .header-contact')];
  const chapterNav = document.querySelector('.chapter-nav');
  const rail = document.querySelector('.footer-rail');
  const storyEl = $('story');

  let regionOffsets = [];
  let storyEnd = 0;
  let maxScroll = 1;
  let activeRegion = -2;
  let readingState = false;
  let chromeState = true;
  let mobileHideState = false;
  let offsets = [];
  let frame = 0;
  let last = -1;
  let active = -1;
  let inView = true;

  const pulses = [0, 1, 2].map((i) => [$('pulse' + i), $('epulse' + i)]);

  function makeRoute(points) {
    const lengths = points.slice(1).map((v, i) => Math.hypot(v[0] - points[i][0], v[1] - points[i][1]));
    return { points, lengths, total: lengths.reduce((a, b) => a + b, 0) };
  }

  const outputRoute = makeRoute([[693, 524], [743, 549], [788, 527], [819, 542]]);
  const controlRoute = makeRoute([[743, 549], [743, 568], [707, 586]]);
  const gasTransferRoute = makeRoute([[495, 480], [510, 470], [525, 458]]);
  const powerTransferRoute = makeRoute([[600, 478], [615, 485], [638, 500]]);

  function along(route, t) {
    let distance = clamp(t) * route.total;
    for (let i = 0; i < route.lengths.length; i++) {
      const len = route.lengths[i];
      if (distance <= len || i === route.lengths.length - 1) {
        const q = len ? clamp(distance / len) : 0;
        return route.points[i].map((n, j) => mix(n, route.points[i + 1][j], q));
      }
      distance -= len;
    }
    return route.points[route.points.length - 1];
  }

  function measure() {
    const y = scrollY;
    offsets = sections.map((s) => s.getBoundingClientRect().top + y);
    regionOffsets = regions.map((s) => s.getBoundingClientRect().top + y);
    storyEnd = storyEl.getBoundingClientRect().bottom + y;
    maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    activeRegion = -2;
    last = -1;
    schedule();
  }

  function schedule() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(render);
  }

  function point(a, t) {
    t = clamp(t, 0, .99999) * 3;
    const seg = Math.floor(t);
    const u = t - seg;
    const q = 1 - u;
    const k = seg * 6;
    const start = seg ? k : 0;
    return [0, 1].map((j) =>
      q * q * q * a[start + j] +
      3 * q * q * u * a[k + 2 + j] +
      3 * q * u * u * a[k + 4 + j] +
      u * u * u * a[k + 6 + j]
    );
  }

  function render() {
    frame = 0;
    const y = window.scrollY;
    const reading = y >= storyEnd - 95;
    const chromeVisible = y <= storyEnd - innerHeight + 40;
    const mobileStoryHide = y >= storyEnd - innerHeight * 0.56;

    if (chromeVisible !== chromeState) {
      chromeState = chromeVisible;
      chapterNav.hidden = !chromeVisible;
      rail.hidden = !chromeVisible;
      body.classList.toggle('story-exit', !chromeVisible);
    }
    if (mobileStoryHide !== mobileHideState) {
      mobileHideState = mobileStoryHide;
      body.classList.toggle('mobile-story-hide', mobileStoryHide);
    }

    root.style.setProperty('--page-progress', clamp(y / maxScroll).toFixed(4));

    if (reading !== readingState) {
      readingState = reading;
      body.classList.toggle('reading', reading);
      if (reading) body.classList.remove('ambient-on');
      last = -1;
    }

    let region = -1;
    if (y + innerHeight >= document.documentElement.scrollHeight - 48) {
      region = regions.length - 1;
    } else {
      for (let i = 0; i < regionOffsets.length; i++) {
        if (y + 115 >= regionOffsets[i]) region = i;
      }
    }
    if (region !== activeRegion) {
      activeRegion = region;
      body.classList.toggle('reading-ink', region >= 0 && regions[region].classList.contains('ink'));
      body.classList.toggle('reading-mineral', region >= 0 && regions[region].classList.contains('mineral'));
      const activeId = region >= 0 ? '#' + regions[region].id : '';
      siteNav.forEach((a) => {
        if (activeId && a.hash === activeId) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
    }

    let idx = 0;
    while (idx < 4 && y >= offsets[idx + 1]) idx++;
    const raw = clamp(
      idx + (y - offsets[idx]) / Math.max(1, (offsets[idx + 1] ?? offsets[idx] + innerHeight) - offsets[idx]),
      0,
      4
    );
    const p = reduce.matches ? Math.round(raw) : raw;
    root.style.setProperty('--progress', (raw / 4).toFixed(4));
    if (p === last) return;
    last = p;

    const n = Math.min(4, Math.floor(raw + .5));
    if (n !== active) {
      active = n;
      sections.forEach((section, i) => section.classList.toggle('is-active', i === n));
      nav.forEach((a, i) => (i === n ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
      el['chapter-count'].textContent = '0' + (n + 1);
      el['rail-hint'].textContent = n === 4 ? 'Scroll for company overview' : 'Scroll to learn more';
    }

    const born = ramp(p, .35, .90);
    const open = ramp(p, 1.18, 1.94) * (1 - ramp(p, 2.12, 2.78));
    const shell = (1 - ramp(p, 1.35, 1.55)) + ramp(p, 2.46, 2.66);
    const inside = ramp(p, 1.42, 1.62) * (1 - ramp(p, 2.39, 2.59));
    const labels = ramp(p, 1.82, 1.96) * (1 - ramp(p, 2.10, 2.25));
    const power = ramp(p, 2.4, 3);
    const end = ramp(p, 3.2, 4);
    const quiet = 1 - ramp(p, .06, .43);
    const pump = ramp(power, .38, .78);
    const control = ramp(power, .55, .92);

    opacity('sky', quiet);
    opacity('hero-cue', reduce.matches ? 0 : quiet);
    opacity('hero-word', quiet);
    opacity('terrain', mix(.9, .22, born) + .23 * end);
    opacity('water', mix(.85, .08, born) + .2 * end);
    opacity('ground', born * (1 - .55 * open));
    opacity('site-trees', born * (1 - .9 * open));
    opacity('source', born * (1 - .8 * open));
    opacity('source-label', born * (1 - open) * (1 - power));
    opacity('loads', born * (.28 + .72 * power) * (1 - .83 * open));
    opacity('unit', born);
    opacity('unit-shell', shell);
    opacity('unit-inside', inside);
    opacity('stage-connectors', ramp(p, 1.7, 1.95) * (1 - ramp(p, 2.10, 2.35)));
    opacity('handling-layer', ramp(p, 1.25, 1.52));
    opacity('conversion-layer', ramp(p, 1.42, 1.72));
    opacity('output-layer', ramp(p, 1.58, 1.88));
    opacity('unit-overview-label', born * shell);
    opacity('anatomy-labels', labels);
    opacity('windows', ramp(power, .78, .86) * .8);
    opacity('monitor-trace', ramp(power, .82, .91));
    opacity('monitor-signal', ramp(power, .91, 1));
    opacity('control-light', mix(.15, 1, ramp(control, .94, 1)));
    opacity('pump-port', ramp(pump, .94, 1));
    opacity('control-port', ramp(control, .94, 1));
    opacity('pump-pulse', ramp(pump, 0, .06) * (1 - ramp(pump, .94, 1)));
    opacity('control-pulse', ramp(control, 0, .06) * (1 - ramp(control, .94, 1)));
    opacity('electrical', power);
    opacity('gas-held', ramp(p, 1.65, 1.95));
    opacity('legend', born * (1 - .8 * open));
    opacity('end-orbit', end * .55);
    opacity('end-bridge', end);

    const transfer = ramp(p, 1.62, 2.15);
    const gp = along(gasTransferRoute, transfer);
    const sp = along(powerTransferRoute, ramp(transfer, .55, 1));
    trans('stage-gas-pulse', gp[0], gp[1]);
    trans('stage-power-pulse', sp[0] - 3, sp[1] - 3);
    opacity('stage-gas-pulse', 1 - ramp(transfer, .45, .6));
    opacity('stage-power-pulse', ramp(transfer, .55, .72));
    trans('handling-layer', 0, 0);
    trans('conversion-layer', 0, 0);
    trans('lid', 0, -66 * open);
    trans('unit-shell', 0, -24 * open);
    el.world.setAttribute(
      'transform',
      `translate(${(-21 * open - 12 * end).toFixed(2)} ${(15 * born - 12 * open + 17 * end).toFixed(2)}) translate(550 470) scale(${(1 + .1 * open - .04 * end).toFixed(4)}) translate(-550 -470)`
    );

    el['branch-one'].style.strokeDashoffset = (1 - pump).toFixed(3);
    el['branch-two'].style.strokeDashoffset = (1 - control).toFixed(3);
    const pp = along(outputRoute, pump);
    const cp = along(controlRoute, control);
    trans('pump-pulse', pp[0] - 2.5, pp[1] - 2.5);
    trans('control-pulse', cp[0] - 2.5, cp[1] - 2.5);

    const c = Math.min(3, Math.floor(p));
    const f = smooth(p - c);
    const coords = curves[c].map((v, i) => mix(v, curves[c + 1][i], f));
    let d = `M${coords[0].toFixed(2)} ${coords[1].toFixed(2)}`;
    for (let i = 2; i < coords.length; i += 6) {
      d += 'C' + coords.slice(i, i + 6).map((v) => v.toFixed(2)).join(' ');
    }
    el.thread.setAttribute('d', d);
    el['thread-under'].setAttribute('d', d);
    el.thread.style.stroke = `color-mix(in srgb, var(--power) ${(power * 100).toFixed(1)}%, color-mix(in srgb, var(--gas) ${(born * 100).toFixed(1)}%, var(--line)))`;
    el.thread.style.strokeWidth = String(mix(1.2, 2, born));
    opacity('thread', (.65 + .35 * born) * (1 - ramp(p, 1.65, 1.95)));
    opacity('thread-under', .7 * (1 - ramp(p, 1.65, 1.95)));
    opacity('signals', born);

    pulses.forEach(([gas, electric], i) => {
      const q = reduce.matches ? (i + 1) / 4 : (p * .65 + i * .28) % 1;
      const pos = point(p >= 1 ? curves[1] : coords, q);
      gas.setAttribute('cx', pos[0].toFixed(2));
      gas.setAttribute('cy', pos[1].toFixed(2));
      gas.style.opacity = String((1 - power) * (reduce.matches ? 1 : smooth(q / .12) * smooth((1 - q) / .12)));
      const qout = clamp(pump - (i + 1) * .14);
      const ep = along(outputRoute, qout);
      electric.setAttribute('transform', `translate(${(ep[0] - 3).toFixed(2)} ${(ep[1] - 3).toFixed(2)})`);
      electric.style.opacity = String(
        power * ramp(pump, (i + 1) * .14, (i + 1) * .14 + .08) * (1 - ramp(qout, .88, 1))
      );
    });

    body.classList.toggle('ambient-on', p < .7 && !reduce.matches && inView && !readingState);
  }

  root.classList.add('motion-ready');
  measure();
  render();

  document.querySelectorAll('details').forEach((d) => d.addEventListener('toggle', measure));
  if ('ResizeObserver' in window) {
    let resizeRaf = 0;
    new ResizeObserver(() => {
      if (!resizeRaf) resizeRaf = requestAnimationFrame(() => { resizeRaf = 0; measure(); });
    }).observe(document.querySelector('main'));
  }

  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', measure, { passive: true });
  addEventListener('pageshow', measure);
  reduce.addEventListener('change', () => { last = -1; schedule(); });
  document.addEventListener('visibilitychange', () => {
    body.classList.toggle('paused', document.hidden);
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else {
      last = -1;
      schedule();
    }
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((e) => {
      inView = e[e.length - 1].isIntersecting;
      body.classList.toggle('paused', !inView || document.hidden);
      last = -1;
      schedule();
    }, { threshold: 0 }).observe(stage);
  }
})();
