#!/usr/bin/env node
/**
 * Serenity Power — Static Subpage Generator (/careers/* & /news/*).
 *
 * Emits all 9 verified internal routes from docs/audit/content-inventory.json
 * into site/careers/... and site/news/... using the exact Swiss-Japanese
 * editorial palette (with fixed high-contrast headers on every route).
 */

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const ROOT = path.resolve(process.cwd());
const SITE = path.join(ROOT, 'site');
const INVENTORY = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/audit/content-inventory.json'), 'utf8'));

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function pageShell({ title, description, canonicalPath, bodyHtml }) {
  const depth = canonicalPath.split('/').filter(Boolean).length;
  const prefix = '../'.repeat(depth);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="theme-color" content="#0E1B26">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="https://serenitypower.ca${esc(canonicalPath)}">
  <link rel="icon" type="image/svg+xml" href="${prefix}favicon.svg">
  <link rel="preload" href="${prefix}assets/fonts/brygada-1918-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="${prefix}assets/fonts/commissioner-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${prefix}assets/styles.css">
</head>
<body class="subpage-body">
  <a class="skip-link" href="#subpage-main">Skip to main content</a>
  <header class="subpage-header">
    <div class="subpage-header-inner">
      <a class="brand-lockup" href="${prefix}" aria-label="Serenity Power home">
        <svg viewBox="0 0 180 46" class="brand-wave" aria-hidden="true">
          <g transform="translate(-75.2, -1.6) scale(0.203)">
            <path d="M501.94,67.75c15.01,.02,29.67,.95,44.52,3.25c49.6,7.86,96.9,23.49,144.19,39.93c77.38,26.9,155.71,52.42,237.37,62.3c38.37,4.7,78.79,5.03,117.08-.5c38.62-5.35,76.04-16.06,111.41-32.51c20.56-9.64,39.47-21.65,57.52-35.39c2.58-1.92,5.22-3.68,7.91-5.42c-1.52,4.87-4.31,8.06-7.62,11.81C1220.61,124.07,1210,134.79,1198,144C1118.55,206.8,1015.06,224.69,920,215c-81.06-8.3-160-33.16-236.72-64.55C492.44,73.32,492.44,73.32,427.8,98.87c-17.06,7.29-30.09,19.36-39.8,35.13c-1.38-4.15,.23-6.7,1.94-10.5c2.94-6.4,6.67-11.88,11.1-17.34c25.04-26.79,62.67-33.1,97.63-33.13Z" fill="#76BCE3"/>
            <path d="M1250,10c1.14,3.43,.94,3.78-.52,6.89C1239.65,37.06,1231.9,48.84,1223,60c-11.6,14.28-24.75,27.11-39.59,37.97c-63.73,47.42-145.89,61.09-223.33,50.26C913.57,147.67,873.95,135.42,837,117c8.59,.66,16.96,2.2,25.42,3.78c86.51,16.08,175.45,20.31,260.4-13.04c21.37-8.84,40.43-18.7,58.18-30.74c15.03-11.37,29.02-24.9,41-40Z" fill="#E39B52"/>
            <path d="M691.85,192.48c3,2.76,6.09,5.39,9.2,8.02c-1.78-.64-4-1.75-6.44-2.69C631.6,171.18,576.74,150.01,518,142c-34.82-4.61-70.49-3.4-105.42-.5c72.35-57.24,209.41-5.56,272.48,42.92Z" fill="#F4F1E8"/>
          </g>
        </svg>
        <span class="brand-text">SERENITY <small>POWER</small></span>
      </a>
      <nav class="subpage-nav" aria-label="Main navigation">
        <a href="${prefix}#technology">Technology</a>
        <a href="${prefix}#comparison">Comparison</a>
        <a href="${prefix}#impact">Impact</a>
        <a href="${prefix}#team">Team</a>
        <a href="${prefix}#news">News</a>
        <a href="${prefix}careers"${canonicalPath.startsWith('/careers') ? ' aria-current="page"' : ''}>Careers</a>
        <a class="nav-cta" href="${prefix}#contact">Contact</a>
      </nav>
    </div>
  </header>
  <main id="subpage-main" class="subpage-main">
    ${bodyHtml}
  </main>
  <footer class="subpage-footer">
    <div class="subpage-footer-inner">
      <span>© 2026 Serenity Power Inc. All rights reserved.</span>
      <span>Electrifying the Oil &amp; Gas Industry Using Advanced Solid Oxide Fuel Cells</span>
      <div class="footer-links">
        <a href="https://www.linkedin.com/company/105534097/" target="_blank" rel="noopener noreferrer">LinkedIn</a>
        <a href="mailto:contact@serenitypower.ca">contact@serenitypower.ca</a>
      </div>
    </div>
  </footer>
</body>
</html>`;
}

async function buildCareers() {
  const roles = INVENTORY.careers.roles;
  const overviewCards = roles
    .map((r) => {
      const cleanTitle = r.title.replace(' – Serenity Power', '');
      return `
      <a class="subpage-card" href="/careers/${esc(r.slug)}">
        <span class="meta-label">Calgary · On-site · Co-op</span>
        <h2>${esc(cleanTitle)}</h2>
        <p>${esc(r.metadata[0])}</p>
        <p class="meta-sub">January 2027 (flexible) · 8, 12 or 16 months</p>
        <span class="card-cta">View opportunity →</span>
      </a>`;
    })
    .join('');

  const overviewHtml = pageShell({
    title: 'Careers | Serenity Power',
    description: 'Join a hands-on team working to bring solid oxide fuel cell technology from the lab to the field in Calgary.',
    canonicalPath: '/careers',
    bodyHtml: `
      <section class="subpage-hero">
        <a class="back-link" href="/">← Back to home</a>
        <p class="meta-label">SERENITY POWER / CAREERS</p>
        <h1>Build the future of power with us.</h1>
        <p class="lead">Join a hands-on team working to make clean, reliable power a reality. Our current co-op opportunities are based in Calgary.</p>
      </section>
      <section class="subpage-content">
        <p class="meta-label">WORK WITH US</p>
        <h2 class="section-heading">Open opportunities</h2>
        <div class="subpage-card-grid">${overviewCards}</div>
      </section>`,
  });
  await fsp.mkdir(path.join(SITE, 'careers'), { recursive: true });
  await fsp.writeFile(path.join(SITE, 'careers/index.html'), overviewHtml, 'utf8');

  for (const r of roles) {
    const cleanTitle = r.title.replace(' – Serenity Power', '');
    const metaItems = r.metadata.slice(1).map((m) => `<li>${esc(m)}</li>`).join('');
    const sectionsHtml = r.sections
      .map((sec) => {
        const blocks = sec.blocks
          .map((b) => {
            if (b.type === 'list') {
              return `<ul>${b.items.map((it) => `<li>${esc(it)}</li>`).join('')}</ul>`;
            }
            return b.text.length < 48 ? `<h3>${esc(b.text)}</h3>` : `<p>${esc(b.text)}</p>`;
          })
          .join('');
        return `<section class="role-section"><h2>${esc(sec.heading)}</h2>${blocks}</section>`;
      })
      .join('');

    const html = pageShell({
      title: r.title,
      description: r.metadata[0],
      canonicalPath: `/careers/${r.slug}`,
      bodyHtml: `
        <section class="subpage-hero">
          <a class="back-link" href="/careers">← All opportunities</a>
          <p class="meta-label">SERENITY POWER / CAREERS</p>
          <h1>${esc(cleanTitle)}</h1>
          <p class="lead">${esc(r.metadata[0])}</p>
        </section>
        <article class="subpage-article">
          <div class="glance-box">
            <h2>At a glance</h2>
            <ul>${metaItems}</ul>
          </div>
          ${sectionsHtml}
          <div class="apply-row">
            <a class="btn-primary" href="mailto:contact@serenitypower.ca?subject=${encodeURIComponent(`Application: ${cleanTitle}`)}">Apply by email →</a>
            <a class="btn-secondary" href="/#contact">Open inquiry form</a>
          </div>
        </article>`,
    });
    const dir = path.join(SITE, 'careers', r.slug);
    await fsp.mkdir(dir, { recursive: true });
    await fsp.writeFile(path.join(dir, 'index.html'), html, 'utf8');
  }
}

async function buildNews() {
  for (const rel of INVENTORY.newsAndFunding.companyReleases) {
    const bodyParas = rel.content
      .map((p) => {
        if (/^(About |Media Contact:|DAIR website:)/.test(p)) {
          const idx = p.indexOf(': ');
          if (idx > 0) {
            return `<section class="release-callout"><h2>${esc(p.slice(0, idx))}</h2><p>${esc(p.slice(idx + 2))}</p></section>`;
          }
        }
        return `<p>${esc(p)}</p>`;
      })
      .join('\n');

    const html = pageShell({
      title: `${rel.headline} | Serenity Power`,
      description: rel.summary,
      canonicalPath: `/news/${rel.slug}`,
      bodyHtml: `
        <section class="subpage-hero">
          <a class="back-link" href="/#news">← Back to news</a>
          <p class="meta-label">${esc(rel.publication)} · ${esc(rel.date)}</p>
          <h1>${esc(rel.headline)}</h1>
          <p class="lead">${esc(rel.summary)}</p>
        </section>
        <article class="subpage-article">
          ${bodyParas}
          <div class="apply-row">
            <a class="btn-secondary" href="${esc(rel.liveUrl)}" target="_blank" rel="noopener noreferrer">View original release on serenitypower.ca ↗</a>
            <a class="btn-primary" href="/#contact">Contact Serenity Power →</a>
          </div>
        </article>`,
    });
    const dir = path.join(SITE, 'news', rel.slug);
    await fsp.mkdir(dir, { recursive: true });
    await fsp.writeFile(path.join(dir, 'index.html'), html, 'utf8');
  }
}

async function main() {
  await buildCareers();
  await buildNews();
  console.log('Generated all 9 static /careers/* and /news/* routes inside site/.');
}

main().catch((e) => { console.error(e); process.exit(1); });
