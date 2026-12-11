#!/usr/bin/env node
/** Measured local Lighthouse results and static build budgets. Does not claim field INP. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { brotliCompressSync, gzipSync, constants } from 'node:zlib';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import lighthouse from 'lighthouse';
import { launch } from 'chrome-launcher';
const { values } = parseArgs({ options: {
  help: { type: 'boolean', short: 'h' },
  url: { type: 'string', default: 'http://127.0.0.1:8135' },
  root: { type: 'string', default: 'dist' },
  out: { type: 'string', default: 'qa/performance' },
  chrome: { type: 'string', default: process.env.SERENITY_CHROMIUM || '/usr/bin/chromium' },
  'skip-lighthouse': { type: 'boolean', default: false },
  serve: { type: 'boolean', default: false },
  port: { type: 'string', default: '8135' },
} });
if (values.help) {
  console.log('Usage: node tools/qa/performance.mjs [--serve --port 8135] [--url http://127.0.0.1:8135] [--root dist] [--out qa/performance] [--chrome /usr/bin/chromium] [--skip-lighthouse]');
  process.exit(0);
}
const directory = path.resolve(values.root);
const output = path.resolve(values.out);
await fs.mkdir(output, { recursive: true });
let labServer = null;
if (values.serve && !values['skip-lighthouse']) {
  values.url = `http://127.0.0.1:${values.port}`;
  const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'serve-compressed.mjs');
  labServer = spawn(process.execPath, [script, '--root', directory, '--port', values.port], { stdio: ['ignore', 'pipe', 'pipe'] });
  process.once('exit', () => labServer?.kill());
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Local performance server did not start within 10 seconds.')), 10000);
    labServer.once('error', reject);
    labServer.stdout.on('data', chunk => { if (String(chunk).includes('Compressed lab server:')) { clearTimeout(timeout); resolve(); } });
    labServer.stderr.on('data', chunk => process.stderr.write(chunk));
    labServer.once('exit', code => { clearTimeout(timeout); if (code !== 0) reject(new Error(`Local performance server exited ${code}`)); });
  });
}
async function filesAt(directory) {
  const items = await fs.readdir(directory, { withFileTypes: true });
  const lists = await Promise.all(items.map(async item => item.isDirectory() ? filesAt(path.join(directory, item.name)) : [path.join(directory, item.name)]));
  return lists.flat();
}
const files = await Promise.all((await filesAt(directory)).map(async filename => {
  const data = await fs.readFile(filename);
  const measureCompression = /\.m?js$/.test(filename);
  return { file: path.relative(directory, filename).replaceAll(path.sep, '/'), bytes: data.length,
    gzipBytes: measureCompression ? gzipSync(data, { level: 9, mtime: 0 }).length : null,
    brotliBytes: measureCompression ? brotliCompressSync(data, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length : null };
}));
const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0);
const javascript = files.filter(row => /\.m?js$/.test(row.file));
const publicAssets = files.filter(row => row.file.startsWith('assets/') || /\.(svg|webp|avif|png|jpe?g|gif|woff2?)$/i.test(row.file));
const staticBudgets = {
  publicFiles: files.length,
  allBuildRawBytes: sum(files, 'bytes'),
  applicationJavaScript: { files: javascript, rawBytes: sum(javascript, 'bytes'), gzipBytes: sum(javascript, 'gzipBytes'), brotliBytes: sum(javascript, 'brotliBytes'), targetCompressedBytes: 50_000, passes: sum(javascript, 'brotliBytes') < 50_000 },
  publicAssetLibrary: { files: publicAssets.length, rawBytes: sum(publicAssets, 'bytes'), targetRawBytes: 5_000_000, passes: sum(publicAssets, 'bytes') < 5_000_000 },
  largestFiles: [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 20),
};
const report = {
  measuredAt: new Date().toISOString(), url: values.url, environment: `Chromium lab. ${values.serve ? 'The included static server uses Brotli/gzip responses.' : 'The target server supplies response compression, if any.'} Lighthouse mobile uses simulated slow-4G and 4× CPU throttling.`,
  budgetsAreTargets: true, static: staticBudgets, lighthouse: [],
  inp: { measured: false, reason: 'Navigation-only Lighthouse runs do not establish field INP. Interaction response checks, if present elsewhere, are lab samples and not a 75th-percentile field INP claim.' },
  actualIOSDevice: { measured: false, reason: 'No physical iPhone connected to this environment. WebKit emulation is separate from a real-device test.' },
};
const modes = [
  { name: 'mobile', width: 390, height: 844, formFactor: 'mobile', throttling: { rttMs: 150, throughputKbps: 1638.4, requestLatencyMs: 0, downloadThroughputKbps: 0, uploadThroughputKbps: 0, cpuSlowdownMultiplier: 4 }, transferBudget: 500_000 },
  { name: 'desktop', width: 1440, height: 900, formFactor: 'desktop', throttling: { rttMs: 40, throughputKbps: 10240, requestLatencyMs: 0, downloadThroughputKbps: 0, uploadThroughputKbps: 0, cpuSlowdownMultiplier: 1 }, transferBudget: 800_000 },
];
if (!values['skip-lighthouse']) {
  for (const mode of modes) {
    const chrome = await launch({ chromePath: values.chrome, chromeFlags: ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run'] });
    try {
      const result = await lighthouse(values.url, {
        port: chrome.port, output: ['html', 'json'], logLevel: 'error',
        onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
        formFactor: mode.formFactor,
        screenEmulation: { mobile: mode.formFactor === 'mobile', width: mode.width, height: mode.height, deviceScaleFactor: 1, disabled: false },
        throttlingMethod: 'simulate', throttling: mode.throttling,
      });
      if (!result?.lhr) throw new Error('Lighthouse returned no result.');
      const lhr = result.lhr;
      for (const [index, extension] of ['html', 'json'].entries()) await fs.writeFile(path.join(output, `lighthouse-${mode.name}.${extension}`), result.report[index]);
      const audits = lhr.audits;
      const network = audits['network-requests']?.details?.items ?? [];
      const transfer = network.reduce((total, item) => total + (item.transferSize ?? 0), 0);
      const metric = id => ({ value: audits[id]?.numericValue ?? null, display: audits[id]?.displayValue ?? null });
      const summary = {
        mode: mode.name, lighthouseVersion: lhr.lighthouseVersion, browser: lhr.environment?.hostUserAgent,
        finalUrl: lhr.finalDisplayedUrl ?? lhr.finalUrl, viewport: [mode.width, mode.height], throttling: mode.throttling,
        performanceScore: Math.round((lhr.categories.performance?.score ?? 0) * 100),
        accessibilityScore: Math.round((lhr.categories.accessibility?.score ?? 0) * 100),
        bestPracticesScore: Math.round((lhr.categories['best-practices']?.score ?? 0) * 100),
        seoScore: Math.round((lhr.categories.seo?.score ?? 0) * 100),
        lcp: metric('largest-contentful-paint'), cls: metric('cumulative-layout-shift'), fcp: metric('first-contentful-paint'), tbt: metric('total-blocking-time'), speedIndex: metric('speed-index'),
        initialNetworkTransferBytes: transfer, initialRequestCount: network.length,
        transferBudgetBytes: mode.transferBudget, passesTransferBudget: transfer < mode.transferBudget,
        requests: network.map(({ url, resourceType, transferSize, resourceSize, statusCode }) => ({ url, resourceType, transferSize, resourceSize, statusCode })),
        failedAudits: Object.values(audits).filter(a => a.score !== null && a.score < 1 && a.scoreDisplayMode !== 'informative').map(({ id, title, score, displayValue, description }) => ({ id, title, score, displayValue, description })),
        runtimeError: lhr.runtimeError ?? null,
      };
      report.lighthouse.push(summary);
      console.log(JSON.stringify({ mode: mode.name, performance: summary.performanceScore, accessibility: summary.accessibilityScore, lcp: summary.lcp.value, cls: summary.cls.value, transfer }));
    } finally { await chrome.kill(); }
  }
}
await fs.writeFile(path.join(output, 'performance-report.json'), JSON.stringify(report, null, 2) + '\n');
const rows = report.lighthouse.map(r => `| ${r.mode} | ${r.performanceScore} | ${r.lcp.display} | ${r.cls.display} | ${(r.initialNetworkTransferBytes / 1000).toFixed(1)} KB | ${r.accessibilityScore} |`).join('\n');
const markdown = `# Measured performance report\n\nMeasured ${report.measuredAt} against ${values.url}. These are local lab observations, not production field data.\n\n| Mode | Lighthouse performance | LCP | CLS | Initial transfer | Accessibility |\n| --- | ---: | ---: | ---: | ---: | ---: |\n${rows}\n\n## Static payload\n\n- Application JavaScript: ${staticBudgets.applicationJavaScript.rawBytes.toLocaleString()} bytes raw; ${staticBudgets.applicationJavaScript.brotliBytes.toLocaleString()} bytes Brotli; target under 50,000 compressed bytes.\n- Complete public asset library: ${staticBudgets.publicAssetLibrary.rawBytes.toLocaleString()} raw bytes across ${staticBudgets.publicAssetLibrary.files} files; target under 5,000,000 bytes.\n- Initial transfer includes the resources actually requested during Lighthouse navigation, including any near-scene preload.\n- Mobile uses 390 × 844, simulated 1.6 Mbps slow-4G, 150 ms RTT and 4× CPU slowdown. Desktop uses 1440 × 900, 10 Mbps, 40 ms RTT and no CPU slowdown.\n- The local server uses Brotli quality 6 on compressible responses. The static JavaScript budget above is separately measured with Brotli quality 11. These are explicit, different measurements.\n\n## Limits\n\nField INP was not measured. TBT and scripted input response are not substitutes for field INP. Physical iOS Safari testing was not performed in this environment. Production CDN latency, real device thermals, geographic conditions and repeat visits may differ. Full Lighthouse HTML and JSON files provide the exact audit details.\n`;
await fs.writeFile(path.join(output, 'performance-report.md'), markdown);
console.log(`Performance report saved to ${path.join(output, 'performance-report.json')}`);
labServer?.kill();
