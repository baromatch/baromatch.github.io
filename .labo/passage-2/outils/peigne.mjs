// A sweep of many pages: sideways overflow, script errors, broken pictures, layout shift while scrolling, axe, one h1, one amber button, small targets.
// Usage (from a clone of the site, for its node_modules): node peigne.mjs <base> <out.json> [--axe] [--large=320,390,...] [--texte=100,200] [--calme] name=/path ...
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire('/home/user/baromatch.github.io/package.json');
const { chromium } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const [base, sortie, ...reste] = process.argv.slice(2);
const opt = (n, d) => { const o = reste.find((x) => x.startsWith(`--${n}=`)); return o ? o.slice(n.length + 3) : d; };
const pages = reste.filter((x) => !x.startsWith('--')).map((x) => { const i = x.indexOf('='); return [x.slice(0, i), x.slice(i + 1)]; });
const largeurs = opt('large', '320,390,768,1024,1440,1920').split(',').map(Number);
const textes = opt('texte', '100').split(',').map(Number);
const calme = reste.includes('--calme'); const axe = reste.includes('--axe');
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const resultats = [];
const travail = pages.flatMap(([nom, p]) => largeurs.flatMap((l) => textes.map((t) => ({ nom, p, l, t }))));
const un = async ({ nom, p, l, t }) => {
  const h = l < 700 ? (l <= 360 ? 640 : 844) : l < 1100 ? 1024 : 900;
  const c = await b.newContext({ viewport: { width: l, height: h }, deviceScaleFactor: 1, isMobile: l < 700, hasTouch: l < 1100, locale: 'fr-FR', timezoneId: 'Europe/Paris', reducedMotion: calme ? 'reduce' : 'no-preference' });
  await c.route(/formspree|goatcounter|railway/, (r) => r.abort());
  const o = await c.newPage(); const erreurs = [];
  o.on('pageerror', (e) => erreurs.push(`script: ${e.message.slice(0, 160)}`));
  o.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|net::/.test(m.text())) erreurs.push(`console: ${m.text().slice(0, 160)}`); });
  o.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(base)) erreurs.push(`${r.status()} ${r.url().slice(base.length)}`); });
  await o.addInitScript(() => { window.__cls = 0; window.__qui = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__cls += e.value; for (const s of e.sources ?? []) window.__qui.push(`${s.node?.nodeName}.${s.node?.className?.baseVal ?? s.node?.className ?? ''} ${e.value.toFixed(4)}`); } }).observe({ type: 'layout-shift', buffered: true }); });
  if (t !== 100) await o.addInitScript((x) => { const f = () => { if (document.documentElement) { document.documentElement.style.fontSize = `${x}%`; return true; } return false; }; if (!f()) new MutationObserver((_, m) => { if (f()) m.disconnect(); }).observe(document, { childList: true }); }, t);
  await o.goto(base + p, { waitUntil: 'load' });
  
  await o.evaluate(() => document.fonts.ready); await o.waitForTimeout(500);
  const H = await o.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H; y += Math.round(h * 0.8)) { await o.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y); await o.waitForTimeout(60); }
  const lu = await o.evaluate(() => {
    const L = document.documentElement.clientWidth; const cache = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.overflowX !== 'visible' && s.overflowX !== 'clip' && x !== document.documentElement && x !== document.body) return true; if (s.overflowX === 'clip' && x !== e) return true; if (s.clipPath !== 'none' || s.visibility === 'hidden') return true; } return false; };
    const dehors = []; for (const e of document.querySelectorAll('body *')) { if (e.closest('svg') && e.tagName !== 'svg') continue; const r = e.getBoundingClientRect(); if (r.width && (r.right > L + 1 || r.left < -1) && !cache(e)) { dehors.push(`${e.tagName.toLowerCase()}.${(e.className.baseVal ?? e.className ?? '').toString().slice(0, 40)} ${Math.round(r.left)}→${Math.round(r.right)}`); if (dehors.length > 5) break; } }
    const ambre = [...document.querySelectorAll('a, button, input[type=submit]')].filter((e) => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return r.width > 30 && r.height > 24 && /rgb\(255, 177, 61\)/.test(s.backgroundColor) && s.visibility !== 'hidden' && !e.classList.contains('lien-evitement'); }).map((e) => e.textContent.trim().slice(0, 30));
    const petits = [...document.querySelectorAll('a, button, input:not([type=hidden]), select, summary')].filter((e) => { const r = e.getBoundingClientRect(); if (!r.width || !r.height) return false; const s = getComputedStyle(e); if (s.visibility === 'hidden' || e.tabIndex < 0 || e.closest('[hidden]') || e.classList.contains('visuellement-cache') || e.classList.contains('lien-evitement')) return false; if (e.tagName === 'A' && s.display === 'inline' && e.closest('p, li, dd, small')) return false; return r.height < 43.5 && r.width < 200 || r.height < 24; }).map((e) => `${e.tagName.toLowerCase()} « ${e.textContent.trim().slice(0, 24)} » ${Math.round(e.getBoundingClientRect().width)}×${Math.round(e.getBoundingClientRect().height)}`).slice(0, 6);
    const images = [...document.images].filter((i) => i.complete && !i.naturalWidth && i.currentSrc).map((i) => i.currentSrc.slice(-60));
    const sansAlt = [...document.images].filter((i) => !i.hasAttribute('alt')).length;
    return { defile: document.documentElement.scrollWidth - L, dehors, h1: document.querySelectorAll('h1').length, h1visibles: [...document.querySelectorAll('h1')].filter((e) => e.getBoundingClientRect().height > 0).length, ambre, petits, images, sansAlt, cls: Number(window.__cls.toFixed(4)), qui: window.__qui.slice(0, 4), hauteur: document.documentElement.scrollHeight };
  });
  let a = [];
  if (axe && t === 100 && (l === 390 || l === 1440)) { await o.evaluate(() => window.scrollTo(0, 0)); a = (await new AxeBuilder({ page: o }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze()).violations.map((v) => `${v.id} (${v.impact}) ×${v.nodes.length} ${v.nodes[0].target.join(' ').slice(0, 90)}`); }
  resultats.push({ nom, p, largeur: l, texte: t, ...lu, erreurs: [...new Set(erreurs)].slice(0, 5), axe: a });
  await c.close();
};
const file = [...travail]; await Promise.all(Array.from({ length: 3 }, async () => { while (file.length) { const x = file.shift(); try { await un(x); } catch (e) { resultats.push({ ...x, largeur: x.l, texte: x.t, erreurs: [`MESURE: ${e.message.slice(0, 200)}`] }); } } }));
await b.close(); writeFileSync(sortie, JSON.stringify(resultats, null, 1));
let mauvais = 0;
for (const r of resultats.sort((x, y) => x.nom.localeCompare(y.nom) || x.largeur - y.largeur)) {
  const m = []; if (r.defile > 0) m.push(`défile de ${r.defile}px`); if (r.dehors?.length) m.push(`dehors: ${r.dehors.slice(0, 2).join(' | ')}`); if (r.h1visibles !== 1) m.push(`${r.h1visibles} h1`); if (r.ambre?.length > 1) m.push(`${r.ambre.length} boutons ambre: ${r.ambre.join(' / ')}`); if (r.cls > 0.001) m.push(`CLS ${r.cls} ${r.qui.join(', ')}`); if (r.images?.length) m.push(`images cassées: ${r.images}`); if (r.sansAlt) m.push(`${r.sansAlt} images sans alt`); if (r.petits?.length) m.push(`petites cibles: ${r.petits.slice(0, 3).join(' | ')}`); if (r.erreurs?.length) m.push(`erreurs: ${r.erreurs.join(' | ')}`); if (r.axe?.length) m.push(`axe: ${r.axe.join(' | ')}`);
  if (m.length) { mauvais++; console.log(`${r.nom} ${r.largeur}px ${r.texte}% — ${m.join(' ; ')}`); }
}
console.log(`${resultats.length} vues, ${mauvais} à regarder`);
