/* Baromatch — ouvrir sa place sans réseau, devant la porte d’un bar : le gardien des pages /t/ (un « service worker »).
   invite.js ne l’installe qu’une fois une place gardée, et le retire quand tout est effacé. Il garde une copie des fichiers de la page,
   jamais une donnée de la soirée : le code et la place sont dans le stockage de la page (invite-memoire.mjs), et une demande au
   serveur de Baromatch passe à côté de lui sans qu’il la touche.
   Le réseau d’abord, toujours : une page corrigée en ligne arrive tout de suite. Sans réponse au bout de deux secondes et demie, la
   copie ; et, pendant une demi-minute, la copie sans attendre, pour que toute la page s’ouvre d’un coup. */

const COPIE = "baromatch-invite";
const PATIENCE_MS = 2500;
const SANS_ATTENDRE_MS = 30000;
/** Toute adresse /t/… est la même page : 404.html, que GitHub Pages sert avec un statut 404. Elle se garde sous son propre nom. */
const PAGE = "/404.html";
/** Ce qu’il faut pour ouvrir la page sans rien d’autre (tests/invite-hors-ligne.spec.mjs compare avec ce qu’elle charge vraiment). */
const FICHIERS = [
  PAGE, "/styles.css", "/carton.css", "/perdu.css", "/invite.css", "/tablee.js", "/demande.js", "/invite.js", "/invite-dom.mjs", "/invite-etats.mjs", "/invite-geste.mjs",
  "/invite-memoire.mjs", "/invite-mots.mjs", "/invite-navigateur.mjs", "/invite-qr.mjs", "/invite-rond.mjs", "/invite-serveur.mjs", "/invite-vue.mjs",
  "/generateur/insignes/specs.mjs", "/generateur/insignes/patterns.mjs", "/generateur/insignes/svg.mjs", "/fonts/bricolage-grotesque.woff2",
  "/img/carton/carton.avif", "/img/carton/carton.webp", "/img/carton/table-tel.avif", "/img/carton/table-tel.webp", "/img/carton/encre.webp", "/favicon.svg",
];

let jusqua = 0;   // d’ici là, on ne redemande pas un réseau qui vient de se taire

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const copie = await caches.open(COPIE);
    await Promise.all(FICHIERS.map(async (fichier) => {
      const reponse = await fetch(fichier, { cache: "reload" });
      if (!reponse.ok) throw new Error(fichier);
      await copie.put(fichier, reponse);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => { e.waitUntil(self.clients.claim()); });

self.addEventListener("fetch", (e) => {
  const { request: demande } = e;
  const adresse = new URL(demande.url);
  // Tout ce qui n’est pas un fichier de ce site : pas ici, pas même regardé.
  if (demande.method !== "GET" || adresse.origin !== self.location.origin) return;
  const page = demande.mode === "navigate";
  const nom = page ? PAGE : adresse.pathname;
  if (FICHIERS.includes(nom)) e.respondWith(servir(demande, nom, page));
});

async function servir(demande, nom, page) {
  const copie = await caches.open(COPIE);
  const gardee = await copie.match(nom);
  const reseau = fetch(demande).then(async (reponse) => {
    // La page répond 404 et c’est la bonne ; un fichier, lui, doit exister.
    const bonne = page ? reponse.status === 404 && /html/.test(reponse.headers.get("Content-Type") ?? "") : reponse.ok;
    if (bonne) await copie.put(nom, new Response(await reponse.clone().blob(), { headers: { "Content-Type": reponse.headers.get("Content-Type") ?? "" } }));
    if (!bonne && gardee) return gardee.clone();
    return reponse;
  });
  if (!gardee) return reseau;
  if (Date.now() < jusqua) { reseau.catch(() => {}); return gardee; }
  const patience = new Promise((suite) => { setTimeout(suite, PATIENCE_MS); });
  const reponse = await Promise.race([reseau.catch(() => null), patience]);
  if (reponse) return reponse;
  reseau.catch(() => {});
  jusqua = Date.now() + SANS_ATTENDRE_MS;
  return gardee;
}
