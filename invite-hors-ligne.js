/* Baromatch — ouvrir sa place sans réseau, devant la porte d’un bar : le gardien des pages /t/ (un « service worker »).
   invite.js ne l’installe qu’une fois une place gardée, et le retire quand tout est effacé. Il garde une copie des fichiers de la page,
   jamais une donnée de la soirée : le code et la place sont dans le stockage de la page (invite-memoire.mjs), et une demande au
   serveur de Baromatch passe à côté de lui sans qu’il la touche.
   Le réseau d’abord, toujours : une page corrigée en ligne arrive tout de suite. Sans réponse au bout de deux secondes et demie, la
   copie ; et, pendant une demi-minute, la copie sans attendre, pour que toute la page s’ouvre d’un coup.
   Une copie est entière ou n’est pas : elle se refait à côté de l’ancienne, d’un seul tenant, et ne la remplace qu’une fois finie. Un
   réseau coupé au milieu ne laisse jamais des fichiers d’hier avec ceux d’aujourd’hui. */

/** Écrite en dernier : la marque d’une copie finie. */
const FINIE = "finie";
/** Au plus une copie par heure, quand la page s’ouvre en ligne. */
const FRAICHE_MS = 60 * 60_000;
/** Le temps que la page finisse de se charger, avant de lui prendre du réseau. */
const APRES_LA_PAGE_MS = 4000;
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

/**
 * Chaque copie a son nom : ce début, par lequel invite.js les efface toutes ; la liste de ses fichiers, en un nombre ; l’heure où elle a
 * commencé. Un gardien ne lit et ne remplace que les copies de sa liste : quand la page gagne un fichier, l’ancien gardien, encore là
 * quelques secondes, ne défait pas la copie du nouveau.
 */
const COPIES = `baromatch-invite-${[...FICHIERS.join()].reduce((somme, lettre) => (somme * 31 + lettre.charCodeAt(0)) % 999_983, 7)}-`;
const heureDe = (nom) => Number(nom.slice(COPIES.length));
const lesMiennes = async () => (await caches.keys()).filter((nom) => nom.startsWith(COPIES)).sort((a, b) => heureDe(b) - heureDe(a));

let jusqua = 0;       // d’ici là, on ne redemande pas un réseau qui vient de se taire
let derniere = null;  // la dernière copie finie : { nom, boite }
let enCours = null;   // la copie qui se refait : une seule à la fois

self.addEventListener("install", (e) => { e.waitUntil(copier().then(() => self.skipWaiting())); });
/** Le nouveau gardien prend la main, sa copie est finie : celles d’une autre liste ne servent plus à personne. */
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    await self.clients.claim();
    await enlever((await caches.keys()).filter((nom) => nom.startsWith("baromatch-invite") && !nom.startsWith(COPIES)));
  })());
});

self.addEventListener("fetch", (e) => {
  const { request: demande } = e;
  const adresse = new URL(demande.url);
  // Tout ce qui n’est pas un fichier de ce site : pas ici, pas même regardé.
  if (demande.method !== "GET" || adresse.origin !== self.location.origin) return;
  const page = demande.mode === "navigate";
  const nom = page ? PAGE : adresse.pathname;
  if (!FICHIERS.includes(nom)) return;
  e.respondWith(servir(demande, nom, page));
  if (page) e.waitUntil(rafraichir());
});

const enlever = (noms) => Promise.all(noms.map((nom) => caches.delete(nom)));

/** Tous les fichiers, puis la marque, puis seulement les copies d’avant s’en vont. Un seul qui manque, et rien n’a changé. */
async function copier() {
  const nom = `${COPIES}${Date.now()}`;
  const boite = await caches.open(nom);
  try {
    const lus = await Promise.all(FICHIERS.map(async (fichier) => {
      const reponse = await fetch(fichier, { cache: "no-cache" });
      if (!reponse.ok) throw new Error(fichier);
      return [fichier, new Response(await reponse.blob(), { headers: { "Content-Type": reponse.headers.get("Content-Type") ?? "" } })];
    }));
    for (const [fichier, reponse] of lus) await boite.put(fichier, reponse);
    await boite.put(FINIE, new Response());
  } catch (erreur) {
    await caches.delete(nom);
    throw erreur;
  }
  derniere = { nom, boite };
  await enlever((await lesMiennes()).filter((une) => heureDe(une) < heureDe(nom)));
}

async function lire() {
  if (derniere) return derniere;
  for (const nom of await lesMiennes()) {
    const boite = await caches.open(nom);
    if (await boite.match(FINIE)) return (derniere = { nom, boite });
  }
  return null;
}

/** Une page qui s’ouvre deux fois de suite, un double appui : une seule copie se refait. */
const rafraichir = () => (enCours ??= refaire().finally(() => { enCours = null; }));

async function refaire() {
  const avant = await lire();
  if (avant && Date.now() - heureDe(avant.nom) < FRAICHE_MS) return;
  await new Promise((suite) => { setTimeout(suite, APRES_LA_PAGE_MS); });
  // « Effacer » est passé entre-temps : plus de copie, et rien à remettre dans ce navigateur.
  if (avant && !(await caches.has(avant.nom))) return;
  // Le réseau s’est tu, ou un fichier manque : l’ancienne copie reste, entière.
  await copier().catch(() => {});
}

async function servir(demande, nom, page) {
  const gardee = await (await lire())?.boite.match(nom);
  const reseau = fetch(demande).then((reponse) => {
    // La page répond 404 et c’est la bonne ; un fichier, lui, doit exister.
    const bonne = page ? reponse.status === 404 && /html/.test(reponse.headers.get("Content-Type") ?? "") : reponse.ok;
    return !bonne && gardee ? gardee.clone() : reponse;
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
