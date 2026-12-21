// A deterministic film of a visit on a phone: every film frame is asked for (HeadlessExperimental.beginFrame), so the film is smooth whatever the machine does.
// CSS animations and scroll timelines follow the film's clock; the page's timers and clocks are slowed by the same factor (K), so scripts stay in step.
// Usage: node film.mjs scenario.mjs out.mp4 [--w=390 --h=844 --dpr=2 --fps=30 --port=9341 --frames=dir --crf=20]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const [scenario, sortie, ...opts] = process.argv.slice(2);
const opt = (n, d) => { const o = opts.find((x) => x.startsWith(`--${n}=`)); return o ? o.slice(n.length + 3) : d; };
const W = +opt('w', 390), H = +opt('h', 844), DPR = +opt('dpr', 2), FPS = +opt('fps', 30), PORT = +opt('port', 9341), CRF = opt('crf', '20');
const PERIODE = +opt('periode', 130); // real milliseconds spent on each film frame
const K = PERIODE / (1000 / FPS);
const dossier = opt('frames', '');
if (dossier) mkdirSync(dossier, { recursive: true });
const SHELL = process.env.SHELL_CHROME || '/opt/pw-browsers/chromium_headless_shell';
const chrome = spawn(SHELL, [`--remote-debugging-port=${PORT}`, '--no-sandbox', '--headless', '--hide-scrollbars', '--mute-audio', '--force-color-profile=srgb', '--disable-background-networking', '--disable-component-update',
  '--enable-begin-frame-control', '--run-all-compositor-stages-before-draw', '--disable-new-content-rendering-timeout', '--disable-threaded-animation', '--disable-threaded-scrolling', '--disable-checker-imaging', '--disable-image-animation-resync',
  '--enable-surface-synchronization', '--autoplay-policy=no-user-gesture-required', `--user-data-dir=/tmp/labo/travail/profil-${PORT}`, 'about:blank'], { stdio: 'ignore' });
const dodo = (ms) => new Promise((r) => setTimeout(r, ms));
let version; for (let i = 0; i < 80 && !version; i++) { try { version = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); } catch { await dodo(100); } }
const ws = new WebSocket(version.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const attente = new Map(); const ecoutes = [];
ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.id && attente.has(d.id)) { const [ok, ko] = attente.get(d.id); attente.delete(d.id); if (d.error) ko(new Error(`${JSON.stringify(d.error)}`)); else ok(d.result); } else for (const f of ecoutes) f(d); });
const cdp = (method, params = {}, sessionId) => new Promise((ok, ko) => { const n = ++id; attente.set(n, [ok, ko]); ws.send(JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) })); });
const { targetId } = await cdp('Target.createTarget', { url: 'about:blank', width: W, height: H, enableBeginFrameControl: true });
const { sessionId: S } = await cdp('Target.attachToTarget', { targetId, flatten: true });
const c = (m, p) => cdp(m, p, S);
await c('Page.enable'); await c('Runtime.enable'); await c('Network.enable');
await c('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DPR, mobile: W < 700, screenWidth: W, screenHeight: H });
if (W < 700) { await c('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 }); await c('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' }); }
await c('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Paris' }); await c('Emulation.setLocaleOverride', { locale: 'fr-FR' });
await c('Network.setBlockedURLs', { urls: ['*formspree*', '*goatcounter*', '*googleapis*'] });
// The page's clocks run K times slower than the machine's: one film second is K real seconds.
const depart = Number(opt('depart', Date.now()));
await c('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const K = ${K}, r0 = Date.now(), D = Date, base = ${depart}, zero = ${Date.now()}; const vrai = () => D.now(); const film = () => base + (vrai() - zero) / K; const p0 = performance.now.bind(performance); const st = window.setTimeout, si = window.setInterval;
  const F = class extends D { constructor(...a) { if (a.length) super(...a); else super(film()); } static now() { return Math.round(film()); } }; window.Date = F;
  performance.now = () => p0() / K; window.setTimeout = (f, d = 0, ...a) => st(f, d * K, ...a); window.setInterval = (f, d = 0, ...a) => si(f, d * K, ...a); })();` });
const ff = spawn('/usr/bin/ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', CRF, '-movflags', '+faststart', sortie], { stdio: ['pipe', 'inherit', 'inherit'] });
let ticks = performance.now() + 1000, n = 0, derniere = null, prochain = Date.now(), enregistre = false;
const image = async () => {
  ticks += 1000 / FPS;
  const r = await c('HeadlessExperimental.beginFrame', { frameTimeTicks: ticks, interval: 1000 / FPS, screenshot: enregistre ? { format: 'jpeg', quality: 93 } : undefined });
  if (enregistre) { if (r.screenshotData) derniere = Buffer.from(r.screenshotData, 'base64'); if (derniere) { if (!ff.stdin.write(derniere)) await new Promise((ok) => ff.stdin.once('drain', ok)); if (dossier) writeFileSync(path.join(dossier, `${String(n).padStart(4, '0')}.jpg`), derniere); n++; } }
  prochain += PERIODE; const reste = prochain - Date.now(); if (reste > 0) await dodo(reste); else prochain = Date.now();
};
const images = async (s) => { for (let i = 0; i < Math.round(s * FPS); i++) await image(); };
const evaluer = async (expression) => { const r = await c('Runtime.evaluate', { expression, awaitPromise: false, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const api = {
  W, H, FPS, images, image, evaluer, cdp: c,
  filmer: (oui) => { enregistre = oui; },
  aller: async (url, { avant = 0.8 } = {}) => { let charge = false; const f = (d) => { if (d.sessionId === S && d.method === 'Page.loadEventFired') charge = true; }; ecoutes.push(f); await c('Page.navigate', { url }); for (let i = 0; i < 400 && !charge; i++) await image(); ecoutes.splice(ecoutes.indexOf(f), 1); await images(avant); },
  attendreLaPage: async (max = 6) => { let charge = false; const f = (d) => { if (d.sessionId === S && d.method === 'Page.loadEventFired') charge = true; }; ecoutes.push(f); for (let i = 0; i < max * FPS && !charge; i++) await image(); ecoutes.splice(ecoutes.indexOf(f), 1); },
  defiler: async (vers, duree) => { const de = await evaluer('window.scrollY'); const but = typeof vers === 'string' ? await evaluer(`(() => { const e = document.querySelector(${JSON.stringify(vers)}); return e ? e.getBoundingClientRect().top + scrollY : 0; })()`) : vers; const N = Math.round(duree * FPS); for (let i = 1; i <= N; i++) { await evaluer(`window.scrollTo({ top: ${de + (but - de) * ease(i / N)}, behavior: 'instant' })`); await image(); } },
  boite: (sel) => evaluer(`(() => { const r = document.querySelector(${JSON.stringify(sel)})?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2, l: r.width, h: r.height } : null; })()`),
  appuyer: async (x, y, s = 0.12) => { await c('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await c('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await images(s); await c('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); },
  ecrire: async (texte, parLettre = 0.09) => { for (const l of texte) { await c('Input.insertText', { text: l }); await images(parLettre); } },
};
try { await (await import(path.resolve(scenario))).default(api); } finally { ff.stdin.end(); await new Promise((r) => ff.on('close', r)); ws.close(); chrome.kill(); }
console.log(`${sortie}: ${n} images, ${(n / FPS).toFixed(1)} s`);
