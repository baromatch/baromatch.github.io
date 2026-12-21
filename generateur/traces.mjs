// Les tracés des insignes, allégés avant d’entrer dans une page (22 décembre 2026). Le dessin de l’appli écrit chaque lettre
// en coordonnées absolues, au centième : le « A » d’Arsenal et celui de l’Atlético ne partagent pas un caractère, et ces
// contours faisaient plus de la moitié du poids de « La semaine » (75 clubs). Ici, le même dessin en commandes relatives, au
// dixième d’unité (un insigne en fait 200 : à 30 px, un centième de pixel), et un contour déjà écrit dans la page se réécrit
// avec les mêmes caractères : compressé, il n’est envoyé qu’une fois. Une vraie semaine : 43,7 Kio de HTML compressé avant,
// 16,4 après. Rien d’autre du dessin ne change (ses couleurs, ses formes, l’ordre), et un tracé qui n’est pas écrit comme
// ceux des insignes (des commandes absolues M, L, Q, A et Z) reste tel quel : un second passage ne change donc rien.
// tests/traces.spec.mjs compare chaque club point par point, et l’image au pixel.
const TRACE = /(<path\b[^>]*? d=")(M[\dMLQAZ .-]+)(")/g;
// Deux contours sont le même quand leurs commandes sont les mêmes et que chaque point est au même endroit, à l’arrondi des
// centièmes de l’appli près.
const MEME_PLACE = 0.03;

const dixieme = (v) => Math.round(v * 10) / 10;
// « 0.5 » s’écrit « .5 », « -0 » s’écrit « 0 ».
const court = (v) => String(v || 0).replace(/^(-?)0\./, '$1.');
const nombre = (v) => court(dixieme(v));

// Les commandes d’un contour, à partir de son premier point : [['L', x, y], ['Q', a, b, x, y], ['A', …], ['Z']].
const lire = (texte) => {
  const jetons = texte.match(/[MLQAZ]|-?\d*\.?\d+/g);
  let i = 1;
  const suivant = () => Number(jetons[i++]);
  const [x0, y0] = [suivant(), suivant()];
  const point = () => [suivant() - x0, suivant() - y0];
  const commandes = [];
  let c = 'L';
  while (i < jetons.length) {
    if (/[MLQAZ]/.test(jetons[i])) c = jetons[i++];
    if (c === 'Z') commandes.push(['Z']);
    else if (c === 'Q') commandes.push(['Q', ...point(), ...point()]);
    else if (c === 'A') commandes.push(['A', suivant(), suivant(), suivant(), suivant(), suivant(), ...point()]);
    else commandes.push(['L', ...point()]);
  }
  return { x0, y0, commandes };
};

// Le contour en commandes relatives. Chaque point est arrondi à sa vraie place, puis l’écart se compte entre deux points
// arrondis : l’erreur ne s’ajoute jamais d’un point à l’autre.
const ecrire = (commandes) => {
  let [px, py, precedente, texte] = [0, 0, '', ''];
  const poser = (c, valeurs) => {
    let suite = precedente === c ? '' : c;
    for (const v of valeurs) {
      const n = nombre(v);
      suite += suite === c || n.startsWith('-') ? n : ` ${n}`;
    }
    precedente = c;
    texte += suite;
  };
  for (const [c, ...v] of commandes) {
    if (c === 'Z') { texte += 'z'; precedente = 'z'; continue; }
    const [x, y] = v.slice(-2).map(dixieme);
    const [dx, dy] = [dixieme(x - px), dixieme(y - py)];
    if (c === 'A') poser('a', [...v.slice(0, 5), dx, dy]);
    else if (c === 'Q') poser('q', [dixieme(v[0]) - px, dixieme(v[1]) - py, dx, dy]);
    else if (dx && dy) poser('l', [dx, dy]);
    else if (dx) poser('h', [dx]);
    else if (dy) poser('v', [dy]);
    [px, py] = [x, y];
  }
  return texte;
};

export const allegerLesTraces = (html) => {
  const connus = new Map();
  const contour = (commandes) => {
    const cle = commandes.map(([c]) => c).join('');
    const places = commandes.flatMap(([, ...v]) => v);
    const liste = connus.get(cle) ?? connus.set(cle, []).get(cle);
    const deja = liste.find((l) => l.places.every((v, i) => Math.abs(v - places[i]) <= MEME_PLACE));
    if (deja) return deja.texte;
    const texte = ecrire(commandes);
    liste.push({ places, texte });
    return texte;
  };
  return html.replace(TRACE, (_, avant, d, apres) => `${avant}${d.split(/(?=M)/).map((texte) => {
    const { x0, y0, commandes } = lire(texte);
    return `M${court(x0)} ${court(y0)}${contour(commandes)}`;
  }).join('')}${apres}`);
};
