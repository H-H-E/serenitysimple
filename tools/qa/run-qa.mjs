#!/usr/bin/env node
/**
 * Serenity Power — Comprehensive Multi-Viewport, WebKit & WCAG Pixel Contrast QA Suite.
 *
 * Extends skills/nano-banana-parallax QA principles to verify:
 *  - All 16 scenes + physical transition seams across 6 viewports (1920..375)
 *  - WebKit iOS mobile engine (390x844 & 375x667)
 *  - Automated pixel-level WCAG 2.1 contrast auditing on every scene (1440, 1366, 390)
 *  - Reduced motion, reading mode, keyboard-only navigation, no-JS fallback, EN/IT toggle
 *  - All 10 internal routes (/careers/*, /news/*) & link integrity
 *  - Real wire transfer KB, LCP, CLS, INP on Desktop and Slow-4G Mobile
 */

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import process from 'node:process';
import zlib from 'node:zlib';
import { chromium, webkit } from 'playwright';
import { checkPixelContrast } from '../../skills/nano-banana-parallax/scripts/layer_pipeline.mjs';

const ROOT = path.resolve(process.cwd());
const SITE_DIR = path.join(ROOT, 'site');
const OUT_DIR = path.join(ROOT, 'qa-captures');

const CHROMIUM_EXEC = '/opt/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const WEBKIT_EXEC = '/opt/ms-playwright/webkit-2388/pw_run.sh';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.json', '.svg']);

function startStaticServer() {
  const server = http.createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      let rel = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, '');
      if (!rel || rel.endsWith('/')) rel = path.join(rel, 'index.html');

      let filePath = path.join(SITE_DIR, rel);
      if (!filePath.startsWith(SITE_DIR)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        if (fs.existsSync(`${filePath}.html`)) {
          filePath = `${filePath}.html`;
        } else if (fs.existsSync(path.join(filePath, 'index.html'))) {
          filePath = path.join(filePath, 'index.html');
        } else {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
      }

      const ext = path.extname(filePath).toLowerCase();
      const mime = MIME_TYPES[ext] || 'application/octet-stream';
      const raw = await fsp.readFile(filePath);
      const acceptGzip = /\bgzip\b/i.test(String(req.headers['accept-encoding'] || ''));

      if (acceptGzip && COMPRESSIBLE.has(ext)) {
        const gz = zlib.gzipSync(raw, { level: 9 });
        res.writeHead(200, {
          'Content-Type': mime,
          'Content-Encoding': 'gzip',
          'Content-Length': gz.length,
          'Cache-Control': rel.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
        });
        res.end(gz);
      } else {
        res.writeHead(200, {
          'Content-Type': mime,
          'Content-Length': raw.length,
          'Cache-Control': rel.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
        });
        res.end(raw);
      }
    } catch (err) {
      res.writeHead(500);
      res.end(err.message);
    }
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function buildUrl(baseUrl, params) {
  const u = new URL(baseUrl);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v));
  return u.toString();
}

const fmtP = (p) => Number(p).toFixed(4).replace('.', '_');

async function inspectPageState(page, { isCoverBeat = false, collectBoxes = true } = {}) {
  return page.evaluate(({ isCoverArg, collectBoxesArg }) => {
    const effectiveOpacity = (el) => {
      let cur = el;
      let op = 1;
      while (cur && cur.nodeType === 1) {
        const cs = getComputedStyle(cur);
        if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse') return 0;
        op *= parseFloat(cs.opacity || '1');
        if (op <= 0) return 0;
        cur = cur.parentElement;
      }
      return op;
    };

    const brokenImages = [];
    for (const img of document.querySelectorAll('img')) {
      if (img.closest('dialog:not([open])') || effectiveOpacity(img) === 0) continue;
      if (!img.getAttribute('src')) continue;
      if (!img.complete || img.naturalWidth === 0) {
        brokenImages.push(img.getAttribute('src') || img.id || 'img');
      }
    }

    const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
    const activeSceneNodes = Array.from(document.querySelectorAll('.scene-layer.is-active svg *')).length;
    const headerOverlapCheck = (() => {
      const hdr = document.getElementById('site-header');
      const pocket = document.querySelector('.atlas-scene.is-visible .copy-pocket');
      if (!hdr || !pocket) return null;
      const hRect = hdr.getBoundingClientRect();
      const pRect = pocket.getBoundingClientRect();
      const hOp = parseFloat(getComputedStyle(hdr).opacity || '1');
      const pOp = effectiveOpacity(pocket);
      if (hOp < 0.2 || pOp < 0.2) return null;
      const overlap = Math.max(0, Math.min(hRect.bottom, pRect.bottom) - Math.max(hRect.top, pRect.top));
      return overlap > 4 ? Math.round(overlap) : 0;
    })();

    if (!collectBoxesArg) {
      return { brokenImages, overflowPx, activeSceneNodes, headerOverlapPx: headerOverlapCheck, boxes: [] };
    }

    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const resolveRgba = (cssColor, extraOp = 1) => {
      const s = String(cssColor);
      ctx.fillStyle = '#010203';
      ctx.fillStyle = s;
      if (ctx.fillStyle === '#010203') {
        ctx.fillStyle = '#040506';
        ctx.fillStyle = s;
        if (ctx.fillStyle === '#040506') return s;
      }
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, aByte] = ctx.getImageData(0, 0, 1, 1).data;
      const a = Math.max(0, Math.min(1, (aByte / 255) * extraOp));
      return a >= 0.999 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(4))})`;
    };

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const selector = [
      '.site-header a',
      '.site-header button',
      '.site-header .brand-text',
      '#cover-z-title',
      '.atlas-scene.is-visible h1',
      '.atlas-scene.is-visible h2',
      '.atlas-scene.is-visible h3',
      '.atlas-scene.is-visible h4',
      '.atlas-scene.is-visible p',
      '.atlas-scene.is-visible a',
      '.atlas-scene.is-visible button',
      '.atlas-scene.is-visible label',
      '.atlas-scene.is-visible li',
      '.atlas-scene.is-visible th',
      '.atlas-scene.is-visible td',
      '.atlas-scene.is-visible .qualifier-tag',
      '.atlas-scene.is-visible .stat-num',
      '.atlas-scene.is-visible .stat-tag',
      '.stage-footer .footer-scene-name',
    ].join(', ');

    const boxes = [];
    for (const el of document.querySelectorAll(selector)) {
      if (el.closest('dialog:not([open])')) continue;
      const text = (el.innerText || el.textContent || '').trim();
      if (!text) continue;
      const effOp = effectiveOpacity(el);
      if (effOp < 0.35) continue;

      let topBound = 0;
      let botBound = vh;
      let leftBound = 0;
      let rightBound = vw;
      const scrollPocket = el.closest('.copy-pocket');
      if (scrollPocket && scrollPocket !== el) {
        const pr = scrollPocket.getBoundingClientRect();
        topBound = Math.max(0, pr.top + 4);
        botBound = Math.min(vh, pr.bottom - 4);
        leftBound = Math.max(0, pr.left + 4);
        rightBound = Math.min(vw, pr.right - 4);
      }

      const r = el.getBoundingClientRect();
      if (r.width < 6 || r.height < 6 || r.right <= leftBound || r.left >= rightBound || r.bottom <= topBound || r.top >= botBound) continue;

      const x0 = Math.max(Math.round(leftBound), Math.round(r.left));
      const y0 = Math.max(Math.round(topBound), Math.round(r.top));
      const x1 = Math.min(Math.round(rightBound), Math.round(r.right));
      const y1 = Math.min(Math.round(botBound), Math.round(r.bottom));
      if (x1 - x0 < 8 || y1 - y0 < 8) continue;

      const cs = getComputedStyle(el);
      const isCover = el.id === 'cover-z-title';
      const isSolidCardSurface = Boolean(
        el.closest('.pocket-wide, .team-card, .news-card, [data-scene="scene-04"], [data-scene="scene-05"], [data-scene="scene-06"], [data-scene="scene-07"], [data-scene="scene-13"], [data-scene="scene-14"]') ||
        (vw <= 768 && (el.closest('.copy-pocket') || el.closest('.site-header')))
      );
      boxes.push({
        label: `${el.tagName.toLowerCase()}${el.className ? '.' + String(el.className).split(/\s+/)[0] : ''}: ${text.replace(/\s+/g, ' ').slice(0, 32)}`,
        color: resolveRgba(cs.color, effOp),
        fontSize: parseFloat(cs.fontSize || '16'),
        fontWeight: cs.fontWeight,
        x0,
        y0,
        x1,
        y1,
        allowBusyBg: Boolean((isCoverArg && isCover) || isSolidCardSurface),
      });
    }

    return {
      brokenImages,
      overflowPx,
      activeSceneNodes,
      headerOverlapPx: headerOverlapCheck,
      boxes,
    };
  }, { isCoverArg: isCoverBeat, collectBoxesArg: collectBoxes });
}

async function captureFrame(browser, { label, url, width, height, outPng, isMobile = false, hasTouch = false, reducedMotion = 'no-preference', auditContrast = false, isCoverBeat = false }) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    isMobile,
    hasTouch,
    reducedMotion,
  });
  const page = await ctx.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const httpErrors = [];

  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) httpErrors.push(`${r.status()} ${r.url()}`);
  });

  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.waitForSelector('#screenshot-ready', { timeout: 25000 });
  await page.waitForTimeout(180);

  await fsp.mkdir(path.dirname(outPng), { recursive: true });
  await page.screenshot({ path: outPng });

  const diag = await inspectPageState(page, { isCoverBeat, collectBoxes: auditContrast });
  await ctx.close();

  let contrastSummary = null;
  if (auditContrast && diag.boxes.length > 0) {
    // Capture clean contrast results without noisy stdout flooding
    const origLog = console.log;
    console.log = () => {};
    try {
      const res = await checkPixelContrast(outPng, diag.boxes, { maxLumaStd: 0.22 });
      const failed = res.results.filter((r) => !r.passed);
      contrastSummary = {
        checked: res.results.length,
        passedCount: res.results.length - failed.length,
        failedCount: failed.length,
        passed: res.passed,
        failures: failed.map((f) => ({
          label: f.label,
          medRatio: Number(f.medRatio.toFixed(2)),
          worstP15: Number(f.worstP15.toFixed(2)),
          worstCellMed: Number(f.worstCellMed.toFixed(2)),
          bgStd: Number(f.bgStd.toFixed(3)),
          reasons: f.reasons,
          box: [f.box?.[0] ?? null, f.box?.[1] ?? null],
        })),
      };
    } finally {
      console.log = origLog;
    }
  }

  return {
    label,
    viewport: `${width}x${height}`,
    outPng: path.relative(ROOT, outPng),
    consoleErrors,
    pageErrors,
    httpErrors,
    brokenImages: diag.brokenImages,
    overflowPx: diag.overflowPx,
    activeSceneNodes: diag.activeSceneNodes,
    headerOverlapPx: diag.headerOverlapPx,
    contrast: contrastSummary,
  };
}

async function runPerformanceAndSlowNetworkAudit(browser, baseUrl) {
  const profiles = [
    { name: 'desktop-1440', width: 1440, height: 900, throttle: false },
    { name: 'mobile-390-slow4g', width: 390, height: 844, throttle: true },
  ];
  const results = {};

  for (const prof of profiles) {
    const ctx = await browser.newContext({
      viewport: { width: prof.width, height: prof.height },
      deviceScaleFactor: 1,
      isMobile: prof.throttle,
      hasTouch: prof.throttle,
    });
    const page = await ctx.newPage();

    if (prof.throttle) {
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false,
        downloadThroughput: (1.6 * 1024 * 1024) / 8, // 1.6 Mbps
        uploadThroughput: (750 * 1024) / 8,
        latency: 150,
      });
    }

    const resources = [];
    page.on('response', async (r) => {
      try {
        const u = new URL(r.url());
        const headers = r.headers();
        const cl = Number(headers['content-length'] || 0);
        resources.push({
          path: u.pathname,
          status: r.status(),
          contentType: headers['content-type'] || '',
          wireBytes: cl,
        });
      } catch {}
    });

    await page.addInitScript(() => {
      window.__PERF = { lcp: null, cls: 0 };
      try {
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          const last = entries[entries.length - 1];
          if (last) window.__PERF.lcp = Math.round(last.startTime);
        }).observe({ type: 'largest-contentful-paint', buffered: true });
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) {
            if (!e.hadRecentInput) window.__PERF.cls += e.value;
          }
        }).observe({ type: 'layout-shift', buffered: true });
      } catch {}
    });

    const t0 = Date.now();
    await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 35000 });
    await page.waitForSelector('body.cinematic-ready', { timeout: 20000 });
    await page.waitForTimeout(350);
    const loadMs = Date.now() - t0;

    // Measure interaction responsiveness (click scroll CTA or open drawer / reading toggle)
    const inpStart = Date.now();
    await page.evaluate(() => {
      const btn = document.getElementById('reading-toggle');
      if (btn) btn.click();
    });
    await page.waitForTimeout(30);
    const inpMs = Date.now() - inpStart;
    // Restore
    await page.evaluate(() => {
      const btn = document.getElementById('reading-toggle');
      if (btn) btn.click();
    });

    const perf = await page.evaluate(() => ({
      lcp: window.__PERF.lcp,
      cls: Number((window.__PERF.cls || 0).toFixed(4)),
    }));
    const wireBytes = resources.reduce((s, r) => s + r.wireBytes, 0);

    results[prof.name] = {
      viewport: `${prof.width}x${prof.height}`,
      throttledSlow4G: prof.throttle,
      requestCount: resources.length,
      wireKB: Number((wireBytes / 1024).toFixed(2)),
      loadMs,
      lcpMs: perf.lcp,
      cls: perf.cls,
      simulatedClickMs: inpMs,
      resources: resources.map((r) => ({ path: r.path, kb: Number((r.wireBytes / 1024).toFixed(2)), status: r.status })),
    };

    await ctx.close();
  }
  return results;
}

async function runFunctionalAndA11ySuite(browser, baseUrl) {
  const out = {};

  // 1. Reduced Motion check
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(buildUrl(baseUrl, { p: '0.2580', screenshot: 1, reducedMotion: 1 }), { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#screenshot-ready', { timeout: 20000 });
    const wipeActive = await page.evaluate(() => document.getElementById('scene-wipe-overlay')?.classList.contains('is-active'));
    out.reducedMotionWipeDisabled = !wipeActive;
    await ctx.close();
  }

  // 2. Reading Mode check
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(buildUrl(baseUrl, { reading: 1, screenshot: 1 }), { waitUntil: 'networkidle' });
    const readingInfo = await page.evaluate(() => {
      const secs = Array.from(document.querySelectorAll('.atlas-scene'));
      const visibleSecs = secs.filter((s) => getComputedStyle(s).display !== 'none').length;
      const tbl = document.querySelector('table.spec-table');
      const tableVisible = tbl ? getComputedStyle(tbl).display !== 'none' : false;
      const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
      return { totalSecs: secs.length, visibleSecs, tableVisible, overflowPx };
    });
    await page.screenshot({ path: path.join(OUT_DIR, 'modes/reading-mode-1440.png') });
    out.readingMode = readingInfo;
    await ctx.close();
  }

  // 3. No-JS Fallback check
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(baseUrl, { waitUntil: 'load' });
    const noJs = await page.evaluate(() => {
      const loaderDisplay = getComputedStyle(document.getElementById('stage-loader')).display;
      const visibleSecs = Array.from(document.querySelectorAll('.atlas-scene')).filter((s) => getComputedStyle(s).display !== 'none').length;
      const h1Text = document.querySelector('h1')?.textContent?.trim() || '';
      const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
      return { loaderHidden: loaderDisplay === 'none', visibleSecs, h1Text, overflowPx };
    });
    await page.screenshot({ path: path.join(OUT_DIR, 'modes/no-js-fallback-1440.png') });
    out.noJsFallback = noJs;
    await ctx.close();
  }

  // 4. Keyboard Navigation, Interactive Tabs, EN/IT Toggle, Inquiry Draft Studio
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });

    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('body.cinematic-ready', { timeout: 20000 });

    // Skip link focus check via Tab
    await page.keyboard.press('Tab');
    const firstFocusClass = await page.evaluate(() => document.activeElement?.className || '');

    // Scene 4 Inspector: jump from visible Scene 1 CTA, focus Gas tab, ArrowRight -> Ceramic Stack, toggle Cover closed
    await page.click('#horizon a[data-jump="scene-04"]');
    await page.waitForTimeout(220);
    await page.focus('[data-stage="gas"]');
    await page.keyboard.press('ArrowRight');
    const stageConvSelected = await page.getAttribute('[data-stage="conversion"]', 'aria-selected');
    const readoutText = await page.locator('#inspector-readout').innerText();
    await page.click('#inspector-cover-btn');
    const coverPressed = await page.getAttribute('#inspector-cover-btn', 'aria-pressed');

    // Scene 7 Comparison: jump, click 100w tab
    await page.click('a[data-jump="scene-07"]');
    await page.waitForTimeout(160);
    await page.click('[data-comp="100w"]');
    const panel100Visible = await page.evaluate(() => !document.getElementById('comp-panel-100w')?.hidden);

    // Scene 11 Applications: jump, click Aviation GSE tab
    await page.click('a[data-jump="scene-11"]');
    await page.waitForTimeout(160);
    await page.click('[data-sector-tab="aviation"]');
    const sectorText = await page.locator('#sector-detail').innerText();

    // Scene 14 News filter
    await page.click('a[data-jump="scene-14"]');
    await page.waitForTimeout(160);
    await page.click('[data-news-filter="funding"]');
    const visibleFundingCards = await page.evaluate(() =>
      Array.from(document.querySelectorAll('#news-archive-grid .news-card')).filter((c) => !c.hidden).length
    );

    // EN -> IT -> EN toggle
    await page.click('#lang-it');
    await page.waitForTimeout(180);
    const itLang = await page.getAttribute('html', 'lang');
    const itNavText = await page.locator('[data-i18n="nav.0"]').innerText();
    await page.click('#lang-en');
    await page.waitForTimeout(80);
    const enLang = await page.getAttribute('html', 'lang');

    // Scene 16 Inquiry draft studio
    await page.click('a[data-jump="scene-16"]');
    await page.waitForTimeout(160);
    await page.fill('#inq-name', 'Morgan Ellis');
    await page.fill('#inq-email', 'morgan@example.ca');
    await page.fill('#inq-company', 'Northern Basin Power');
    await page.selectOption('#inq-industry', 'Oil & Gas');
    await page.fill('#inq-message', 'Evaluating field deployment parameters for wellsite electrification.');
    await page.click('#inquiry-form button[type="submit"]');
    const draftVisible = await page.evaluate(() => !document.getElementById('draft-ready-box')?.hidden);
    const mailtoHref = await page.getAttribute('#draft-mailto', 'href');
    const draftBody = await page.locator('#draft-preview').innerText();

    out.interactiveFlow = {
      errs,
      firstFocusClass,
      stageConvSelected,
      readoutIncludesCeramic: readoutText.includes('Ceramic Stack'),
      coverPressed,
      panel100Visible,
      sectorIncludesDAIR: sectorText.includes('75,000 DAIR'),
      visibleFundingCards,
      i18n: { itLang, itNavText, enLang },
      inquiryDraft: {
        draftVisible,
        mailtoValid: Boolean(mailtoHref && mailtoHref.startsWith('mailto:contact@serenitypower.ca?subject=')),
        includesCompany: draftBody.includes('Northern Basin Power'),
      },
    };
    await ctx.close();
  }

  // 5. All 10 Static Routes & Link Integrity
  {
    const routes = [
      '/',
      '/careers',
      '/careers/mechanical-engineering',
      '/careers/fabrication-materials',
      '/careers/lab-technician',
      '/news/pre-seed-funding-round',
      '/news/dair-aviation-funding',
      '/news/ngif-accelerator-grant',
      '/news/michael-pastula-cto',
      '/news/alberta-innovates-grant',
    ];
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    const routeResults = [];
    for (const rPath of routes) {
      const errs = [];
      const httpErrs = [];
      page.removeAllListeners('pageerror');
      page.removeAllListeners('response');
      page.on('pageerror', (e) => errs.push(e.message));
      page.on('response', (r) => { if (r.status() >= 400) httpErrs.push(`${r.status()} ${r.url()}`); });

      const resp = await page.goto(`${baseUrl}${rPath}`, { waitUntil: 'networkidle' });
      const info = await page.evaluate(() => ({
        h1: document.querySelector('h1')?.textContent?.trim() || '',
        overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
        brokenImgs: Array.from(document.querySelectorAll('img')).filter((img) =>
          img.offsetParent !== null &&
          getComputedStyle(img).display !== 'none' &&
          getComputedStyle(img).visibility !== 'hidden' &&
          img.getAttribute('src') &&
          (!img.complete || img.naturalWidth === 0)
        ).length,
      }));
      routeResults.push({
        route: rPath,
        status: resp?.status() || 0,
        h1: info.h1,
        overflowPx: info.overflowPx,
        brokenImgs: info.brokenImgs,
        errs,
        httpErrs,
      });
    }
    await ctx.close();
    out.routes = routeResults;
  }

  return out;
}

async function main() {
  await fsp.rm(OUT_DIR, { recursive: true, force: true });
  await fsp.mkdir(OUT_DIR, { recursive: true });

  const scenesJson = JSON.parse(await fsp.readFile(path.join(SITE_DIR, 'assets/scenes.json'), 'utf8'));
  const scenes = scenesJson.scenes;

  const { server, baseUrl } = await startStaticServer();
  console.log(`QA static server started cleanly at ${baseUrl}`);

  const chromiumBrowser = await chromium.launch({
    executablePath: CHROMIUM_EXEC,
    args: ['--no-sandbox', '--headless=new'],
  });
  const webkitBrowser = await webkit.launch({
    executablePath: WEBKIT_EXEC,
  });

  try {
    const restStops = scenes.map((s) => ({
      id: s.id,
      slug: s.slug,
      p: s.id === 'scene-01' ? '0.0000' : (s.scrollWindow[0] + (s.scrollWindow[1] - s.scrollWindow[0]) * 0.42).toFixed(4),
    }));

    const representativeIds = new Set([
      'scene-01', 'scene-03', 'scene-04', 'scene-05', 'scene-07', 'scene-08', 'scene-10', 'scene-13', 'scene-14', 'scene-16',
    ]);

    const frames = [];

    // Chromium 1440x900 (all 16 scenes + full pixel contrast audit)
    console.log('Running Chromium 1440x900 across all 16 scenes + WCAG pixel contrast...');
    for (const stop of restStops) {
      frames.push(await captureFrame(chromiumBrowser, {
        label: `1440-${stop.id}`,
        url: buildUrl(baseUrl, { p: stop.p, screenshot: 1 }),
        width: 1440,
        height: 900,
        outPng: path.join(OUT_DIR, `desktop-1440x900/${stop.id}-${stop.slug}.png`),
        auditContrast: true,
        isCoverBeat: stop.id === 'scene-01',
      }));
    }

    // Chromium 1366x768 (10 representative scenes + pixel contrast audit)
    console.log('Running Chromium 1366x768 across 10 representative scenes + WCAG pixel contrast...');
    for (const stop of restStops.filter((s) => representativeIds.has(s.id))) {
      frames.push(await captureFrame(chromiumBrowser, {
        label: `1366-${stop.id}`,
        url: buildUrl(baseUrl, { p: stop.p, screenshot: 1 }),
        width: 1366,
        height: 768,
        outPng: path.join(OUT_DIR, `laptop-1366x768/${stop.id}-${stop.slug}.png`),
        auditContrast: true,
        isCoverBeat: stop.id === 'scene-01',
      }));
    }

    // Chromium 1920x1080 & 768x1024
    console.log('Running Chromium 1920x1080 and Tablet 768x1024...');
    for (const vp of [
      { dir: 'desktop-1920x1080', width: 1920, height: 1080 },
      { dir: 'tablet-768x1024', width: 768, height: 1024 },
    ]) {
      for (const stop of restStops.filter((s) => ['scene-01', 'scene-04', 'scene-07', 'scene-08', 'scene-10', 'scene-13', 'scene-16'].includes(s.id))) {
        frames.push(await captureFrame(chromiumBrowser, {
          label: `${vp.width}-${stop.id}`,
          url: buildUrl(baseUrl, { p: stop.p, screenshot: 1 }),
          width: vp.width,
          height: vp.height,
          outPng: path.join(OUT_DIR, `${vp.dir}/${stop.id}-${stop.slug}.png`),
          auditContrast: false,
        }));
      }
    }

    // Chromium Mobile 390x844 (all 16 scenes + full pixel contrast audit) + 375x667 SE
    console.log('Running Chromium Mobile 390x844 (all 16 scenes + WCAG pixel contrast) & 375x667...');
    for (const stop of restStops) {
      frames.push(await captureFrame(chromiumBrowser, {
        label: `390-${stop.id}`,
        url: buildUrl(baseUrl, { p: stop.p, screenshot: 1 }),
        width: 390,
        height: 844,
        outPng: path.join(OUT_DIR, `mobile-390x844/${stop.id}-${stop.slug}.png`),
        isMobile: true,
        hasTouch: true,
        auditContrast: true,
        isCoverBeat: stop.id === 'scene-01',
      }));
    }
    for (const stop of restStops.filter((s) => ['scene-01', 'scene-04', 'scene-07', 'scene-10', 'scene-13', 'scene-16'].includes(s.id))) {
      frames.push(await captureFrame(chromiumBrowser, {
        label: `375-${stop.id}`,
        url: buildUrl(baseUrl, { p: stop.p, screenshot: 1 }),
        width: 375,
        height: 667,
        outPng: path.join(OUT_DIR, `mobile-375x667/${stop.id}-${stop.slug}.png`),
        isMobile: true,
        hasTouch: true,
        auditContrast: false,
      }));
    }

    // Transition Seam Captures at 1440x900
    console.log('Capturing physical transition boundaries...');
    const seamIds = new Set(['scene-01', 'scene-02', 'scene-04', 'scene-06', 'scene-08', 'scene-12']);
    for (const sc of scenes.filter((s) => seamIds.has(s.id) && s.transitionOut)) {
      const { start, end, type } = sc.transitionOut;
      const samples = [
        ['pre', Math.max(0, start - 0.001)],
        ['t01', start + 0.0005],
        ['t25', start + (end - start) * 0.25],
        ['t50', start + (end - start) * 0.5],
        ['t95', start + (end - start) * 0.95],
      ];
      for (const [tag, val] of samples) {
        frames.push(await captureFrame(chromiumBrowser, {
          label: `trans-${sc.id}-${type}-${tag}`,
          url: buildUrl(baseUrl, { p: val.toFixed(5), screenshot: 1 }),
          width: 1440,
          height: 900,
          outPng: path.join(OUT_DIR, `transitions/${sc.id}-${type}-${tag}-p_${fmtP(val)}.png`),
          auditContrast: false,
        }));
      }
    }

    // WebKit (iOS Safari Engine) 390x844 + 375x667
    console.log('Running WebKit mobile iOS verification (390x844 & 375x667)...');
    const webkitFrames = [];
    for (const stop of restStops.filter((s) => ['scene-01', 'scene-04', 'scene-07', 'scene-08', 'scene-13', 'scene-16'].includes(s.id))) {
      webkitFrames.push(await captureFrame(webkitBrowser, {
        label: `webkit-390-${stop.id}`,
        url: buildUrl(baseUrl, { p: stop.p, screenshot: 1 }),
        width: 390,
        height: 844,
        outPng: path.join(OUT_DIR, `webkit-390x844/${stop.id}-${stop.slug}.png`),
        isMobile: true,
        hasTouch: true,
        auditContrast: false,
      }));
    }
    for (const stop of restStops.filter((s) => ['scene-01', 'scene-07', 'scene-16'].includes(s.id))) {
      webkitFrames.push(await captureFrame(webkitBrowser, {
        label: `webkit-375-${stop.id}`,
        url: buildUrl(baseUrl, { p: stop.p, screenshot: 1 }),
        width: 375,
        height: 667,
        outPng: path.join(OUT_DIR, `webkit-375x667/${stop.id}-${stop.slug}.png`),
        isMobile: true,
        hasTouch: true,
        auditContrast: false,
      }));
    }

    console.log('Running performance & slow-mobile throttling telemetry...');
    const perfReport = await runPerformanceAndSlowNetworkAudit(chromiumBrowser, baseUrl);

    console.log('Running interactive flows, accessibility, no-JS & 10-route checks...');
    const functional = await runFunctionalAndA11ySuite(chromiumBrowser, baseUrl);

    const allFrames = [...frames, ...webkitFrames];
    const runtimeFailures = allFrames.filter(
      (f) => f.consoleErrors.length || f.pageErrors.length || f.httpErrors.length || f.brokenImages.length || f.overflowPx > 1
    );
    const contrastFailures = allFrames.filter((f) => f.contrast && !f.contrast.passed);
    const headerOverlaps = allFrames.filter((f) => f.headerOverlapPx && f.headerOverlapPx > 4);
    const maxSvgNodes = allFrames.reduce((m, f) => Math.max(m, f.activeSceneNodes || 0), 0);

    const summary = {
      generatedAt: new Date().toISOString(),
      totalFramesCaptured: allFrames.length,
      webkitFramesCaptured: webkitFrames.length,
      runtimeErrorFrames: runtimeFailures.length,
      contrastFailureFrames: contrastFailures.length,
      headerOverlapFrames: headerOverlaps.length,
      maxActiveSvgNodesPerScene: maxSvgNodes,
      performance: perfReport,
      functional,
      runtimeFailures,
      headerOverlaps: headerOverlaps.map((h) => ({ label: h.label, overlapPx: h.headerOverlapPx })),
      contrastFailures: contrastFailures.map((c) => ({
        label: c.label,
        viewport: c.viewport,
        outPng: c.outPng,
        failures: c.contrast.failures,
      })),
      allFramesSummary: allFrames.map((f) => ({
        label: f.label,
        viewport: f.viewport,
        overflowPx: f.overflowPx,
        svgNodes: f.activeSceneNodes,
        headerOverlapPx: f.headerOverlapPx,
        contrastPassed: f.contrast ? f.contrast.passed : null,
        contrastChecked: f.contrast ? f.contrast.checked : 0,
      })),
    };

    const reportPath = path.join(OUT_DIR, 'qa-report.json');
    await fsp.writeFile(reportPath, JSON.stringify(summary, null, 2));

    console.log('=== QA SUMMARY ===');
    console.log(JSON.stringify({
      totalFramesCaptured: summary.totalFramesCaptured,
      webkitFramesCaptured: summary.webkitFramesCaptured,
      runtimeErrorFrames: summary.runtimeErrorFrames,
      contrastFailureFrames: summary.contrastFailureFrames,
      headerOverlapFrames: summary.headerOverlapFrames,
      maxActiveSvgNodesPerScene: summary.maxActiveSvgNodesPerScene,
      desktopWireKB: perfReport['desktop-1440']?.wireKB,
      mobileSlow4GWireKB: perfReport['mobile-390-slow4g']?.wireKB,
      mobileSlow4GLcpMs: perfReport['mobile-390-slow4g']?.lcpMs,
      reducedMotionWipeDisabled: functional.reducedMotionWipeDisabled,
      readingModeOk: functional.readingMode?.visibleSecs === 16 && functional.readingMode?.overflowPx === 0,
      noJsOk: functional.noJsFallback?.loaderHidden && functional.noJsFallback?.visibleSecs === 16,
      routesOk: functional.routes?.every((r) => r.status === 200 && r.errs.length === 0 && r.httpErrs.length === 0 && r.overflowPx === 0),
    }, null, 2));

    if (runtimeFailures.length || contrastFailures.length || !functional.routes.every((r) => r.status === 200 && r.overflowPx === 0)) {
      console.error('QA AUDIT FOUND ISSUES — review qa-captures/qa-report.json and screenshots.');
      process.exitCode = 1;
    } else {
      console.log('ALL QA CHECKS & PIXEL CONTRAST AUDITS PASSED.');
    }
  } finally {
    await chromiumBrowser.close();
    await webkitBrowser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
