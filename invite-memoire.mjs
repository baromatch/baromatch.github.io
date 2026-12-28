/* Baromatch — ce que ce navigateur retient d’un invité, et rien d’autre.
   Une clé tirée au hasard : le seul chemin pour revenir à sa place, puisqu’il n’y a ni compte ni adresse. La dernière réponse du
   serveur : à la porte, il n’y a souvent pas de réseau, et le code doit être là. Les liens déjà suivis : rouvrir le lien de son ami
   ramène à sa place. Tout tient sous un seul nom du stockage local, que « Effacer » vide d’un coup.
   Stockage fermé (navigation privée, données bloquées) : tout tient en mémoire le temps de la visite, et la page le dit. */

export const CLE_DU_STOCKAGE = "baromatch:invite";
const FORME_DE_LA_CLE = /^[A-Za-z0-9_-]{22,64}$/;

// depart : { vers, jusqua }, ce que cette page a lancé et qui peut fermer sa clé (« Le garder », « Ouvrir dans l’appli ») ;
// partie : { vers, le, soirees }, c’est arrivé.
const VIERGE = Object.freeze({ v: 1, cle: null, pseudo: null, page: null, lueA: null, ecart: 0, liens: {}, depart: null, partie: null });
/** Où une soirée peut partir : un compte, l’appli, un autre navigateur. */
const OU = ["compte", "appli", "navigateur"];

const objet = (valeur) => Boolean(valeur) && typeof valeur === "object" && !Array.isArray(valeur);

// Ce qui se relit d’un autre jour, d’un autre onglet ou d’une ancienne version de la page : chaque morceau est vérifié, un morceau
// illisible s’oublie, et la page repart sans lui.
function relire(brut) {
  let lu;
  try { lu = JSON.parse(brut); } catch { return null; }
  if (!objet(lu) || lu.v !== 1) return null;
  const cle = typeof lu.cle === "string" && FORME_DE_LA_CLE.test(lu.cle) ? lu.cle : null;
  const page = cle && objet(lu.page) && Array.isArray(lu.page.places) && Array.isArray(lu.page.mats) && objet(lu.page.user) ? lu.page : null;
  return {
    v: 1,
    cle,
    pseudo: cle && typeof lu.pseudo === "string" ? lu.pseudo : null,
    page,
    lueA: page && Number.isFinite(lu.lueA) ? lu.lueA : null,
    ecart: Number.isFinite(lu.ecart) ? lu.ecart : 0,
    liens: objet(lu.liens) ? lu.liens : {},
    depart: cle && objet(lu.depart) && OU.includes(lu.depart.vers) && Number.isFinite(lu.depart.jusqua) ? lu.depart : null,
    partie: objet(lu.partie) && OU.includes(lu.partie.vers) && Array.isArray(lu.partie.soirees) ? lu.partie : null,
  };
}

/** 32 octets du générateur sûr du navigateur, en base64url : 43 caractères. Sans lui, null : jamais une clé qui se devine. */
function tirerUneCle(generateur) {
  if (typeof generateur?.getRandomValues !== "function") return null;
  const octets = generateur.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...octets)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function creerLaMemoire(ouvrir = () => window.localStorage, generateur = globalThis.crypto) {
  let vive = { ...VIERGE };
  let fermee = false;

  function lire() {
    try {
      const brut = ouvrir().getItem(CLE_DU_STOCKAGE);
      vive = (brut && relire(brut)) || { ...VIERGE };
    } catch { fermee = true; }
    return vive;
  }

  function noter(plus) {
    vive = { ...lire(), ...plus };
    try {
      ouvrir().setItem(CLE_DU_STOCKAGE, JSON.stringify(vive));
      fermee = false;
    } catch { fermee = true; }
    return vive;
  }

  function oublier() {
    vive = { ...VIERGE };
    try { ouvrir().removeItem(CLE_DU_STOCKAGE); } catch { fermee = true; }
  }

  /** La clé n’ouvre plus rien, et on sait pourquoi : la soirée vit ailleurs. Elle part d’ici avec ce qui n’est plus vrai (les six chiffres). */
  const partir = (partie) => noter({ ...VIERGE, liens: lire().liens, partie });

  /** La clé, tirée et gardée AVANT la première demande : une réponse perdue sur un réseau faible ne perd rien. */
  function cle() {
    const connue = lire().cle;
    if (connue) return connue;
    const neuve = tirerUneCle(generateur);
    if (neuve) noter({ cle: neuve });
    return neuve;
  }

  /** Une clé de rechange, sans toucher à celle d’ici : la place d’un autre navigateur arrive, la sienne ne part qu’une fois l’autre venue. */
  const autreCle = () => tirerUneCle(generateur);

  /** Vrai quand ce navigateur ne retient rien : la place ne se retrouvera pas ici, il faut le dire au moment où elle est gardée. */
  function fragile() {
    try {
      const essai = `${CLE_DU_STOCKAGE}:essai`;
      ouvrir().setItem(essai, "1");
      ouvrir().removeItem(essai);
      fermee = false;
    } catch { fermee = true; }
    return fermee;
  }

  return { lire, noter, oublier, partir, cle, autreCle, fragile };
}
