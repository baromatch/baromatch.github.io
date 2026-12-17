// Le site servi comme GitHub Pages, compression comprise, pour les mesures de Lighthouse (tests/outils/lighthouse.mjs) :
// les fichiers tels quels, 404.html pour une adresse inconnue, max-age comme GitHub Pages, et le texte (HTML, CSS, JS,
// JSON, SVG, XML, texte) envoyé en gzip quand le navigateur l’accepte, par le zlib de Node (aucune dépendance de plus).
// Seulement sur 127.0.0.1. Usage : node tests/outils/serveur-compresse.mjs <dossier> <port> <cacheSecondes>
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const [dossier, port, cache = '600'] = process.argv.slice(2);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8', '.ics': 'text/calendar; charset=utf-8', '.webp': 'image/webp', '.avif': 'image/avif',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm',
};
const TEXTE = /^(text\/|application\/(json|xml)|image\/svg\+xml)/;
const racine = path.resolve(dossier);
const lire = async (chemin) => {
  let fichier = path.join(racine, chemin);
  if (!fichier.startsWith(racine)) return null;
  try { if ((await stat(fichier)).isDirectory()) fichier = path.join(fichier, 'index.html'); return { fichier, corps: await readFile(fichier) }; } catch { return null; }
};
createServer(async (requete, reponse) => {
  const chemin = decodeURIComponent(new URL(requete.url, 'http://local').pathname);
  const trouve = await lire(chemin);
  const { fichier, corps } = trouve ?? { ...(await lire('/404.html')), statut: 404 };
  if (!corps) { reponse.writeHead(404); reponse.end(); return; }
  const type = TYPES[path.extname(fichier)] ?? 'application/octet-stream';
  const entetes = { 'content-type': type, 'cache-control': Number(cache) < 0 ? 'no-cache' : `max-age=${cache}` };
  let envoi = corps;
  if (TEXTE.test(type) && /\bgzip\b/.test(requete.headers['accept-encoding'] ?? '')) { envoi = gzipSync(corps); entetes['content-encoding'] = 'gzip'; entetes.vary = 'Accept-Encoding'; }
  reponse.writeHead(trouve ? 200 : 404, entetes);
  reponse.end(requete.method === 'HEAD' ? undefined : envoi);
}).listen(Number(port), '127.0.0.1');
