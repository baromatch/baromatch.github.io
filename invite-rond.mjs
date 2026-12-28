/* Baromatch — le rond : un sous-bock de carton, la place de quelqu’un du lien jusqu’au souvenir.
   Dans le noir et cousu de blanc, c’est une place à prendre ; crème, avec son étiquette ambre, c’est la sienne ; tamponné, il est
   entré. Son bord ne change jamais (le bar, le match, l’heure, aux couleurs des deux équipes) : c’est son milieu qui répond.
   Le carton est une photo du site ; tout ce qui est imprimé dessus se dessine ici, dans un cadre de 368 de côté. Rien n’est à lire
   dans le dessin : les mots de la page sont à côté, en vrai texte. */

import { el, svg, regler } from "./invite-dom.mjs";
import { matriceDuCode } from "./invite-qr.mjs";

const COTE = 368;
const C = COTE / 2;
const BORD = 184;
const PAPIER = 171;
const ENCRE = "#14151F";
/** Le carton brut du bord, quand l’appli ne connaît pas les couleurs d’une équipe : ni disque, ni couleur inventée. */
const BRUT = "#A89A78";

const n = (valeur) => Number(valeur.toFixed(2));
const point = (rayon, angle) => `${n(C + rayon * Math.sin(angle))} ${n(C - rayon * Math.cos(angle))}`;
/** Un arc de cercle, de l’angle a à l’angle b (en radians, depuis le haut, dans le sens des aiguilles d’une montre). */
const arc = (rayon, a, b) => `M${point(rayon, a)}A${rayon} ${rayon} 0 ${Math.abs(b - a) > Math.PI ? 1 : 0} ${b > a ? 1 : 0} ${point(rayon, b)}`;

let numero = 0;

// ---------- Les couleurs des deux équipes ----------

const clair = (hex) => {
  const [r, v, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.299 + v * 0.587 + b * 0.114 > 205;
};

/** Les bandes d’un drapeau, serrées dans la moitié du bord de son équipe. */
const duDrapeau = ({ direction, bands }, x0) => bands.map((couleur, i) => {
  const [x, y, width, height] = direction === "vertical"
    ? [x0 + (i * C) / bands.length, 0, C / bands.length + 0.5, COTE]
    : [x0, (i * COTE) / bands.length, C, COTE / bands.length + 0.5];
  return { tag: "rect", attrs: { x, y, width, height, fill: couleur } };
});

/**
 * Ce qu’il faut pour peindre le bord aux couleurs des deux équipes : leur maillot, ou leur drapeau. Les fichiers des couleurs ne se
 * chargent qu’ici, après les mots ; s’ils n’arrivent pas, le bord reste en carton brut.
 */
export async function couleursDuMatch(match) {
  const [{ badgeSpecFor }, { kitShapes }] = await Promise.all([import("/generateur/insignes/specs.mjs"), import("/generateur/insignes/patterns.mjs")]);
  const equipes = [match.homeClub, match.awayClub];
  const paysDe = (club) => (club?.kind === "NATIONAL" ? (club.countryCode ?? /^nt-([a-z]{2}(?:-[a-z]{3})?)$/.exec(club.slug ?? "")?.[1])?.toLowerCase() : null);
  const drapeaux = equipes.some(paysDe) ? await fetch("/generateur/insignes/drapeaux.json").then((reponse) => reponse.json()) : {};
  return equipes.map((club, i) => {
    const drapeau = drapeaux[paysDe(club)];
    if (drapeau) return { formes: duDrapeau(drapeau, i * C), fil: drapeau.bands.find((couleur) => !clair(couleur)) };
    const specs = club?.slug ? badgeSpecFor(club.slug) : null;
    if (!specs) return null;
    const { primary, secondary } = specs.colours;
    // Un maillot tout blanc se perdrait sur le carton : sa seconde couleur mène, comme sur son écharpe.
    const colours = specs.pattern === "solid" && clair(primary) ? { ...specs.colours, primary: secondary } : specs.colours;
    return {
      formes: kitShapes({ ...specs, cx: C, cy: C, r: BORD, tier: "large", colours, trim: false }),
      fil: [primary, secondary].find((couleur) => !clair(couleur)),
    };
  });
}

function moitie(cote, equipe, cle) {
  const [a, b] = cote === 0 ? [Math.PI, 2 * Math.PI] : [0, Math.PI];
  const decoupe = `${cle}-m${cote}`;
  const chemin = `${arc(BORD, a, b)}L${point(PAPIER, b)}${arc(PAPIER, b, a).replace("M", "L")}Z`;
  return [
    svg("clipPath", { id: decoupe }, svg("path", { d: chemin })),
    svg("g", { "clip-path": `url(#${decoupe})` },
      svg("rect", { width: COTE, height: COTE, fill: BRUT }),
      ...(equipe?.formes ?? []).map(({ tag, attrs }) => svg(tag, attrs))),
  ];
}
// La couture du papier, en haut et en bas, où les deux moitiés se rejoignent.
const couture = () => [0, Math.PI].map((angle) => svg("path", { d: `M${point(PAPIER, angle)}L${point(BORD, angle)}`, stroke: "#EBE1CB", "stroke-width": 7 }));

const bordDuMatch = (couleurs, cle) => svg("g", { class: "rond__equipes" }, ...moitie(0, couleurs?.[0], cle), ...moitie(1, couleurs?.[1], cle), ...couture());

// ---------- Ce qui est imprimé ----------

/** La tresse : deux fils aux couleurs des équipes, qui se croisent autour du papier ; autant de boucles que le jour du mois, et dix-huit. */
function tresse(jour, fils) {
  const boucles = 18 + jour;
  const pas = boucles * 8;
  return [0, 1].map((i) => {
    const points = Array.from({ length: pas + 1 }, (_, k) => {
      const angle = (k / pas) * 2 * Math.PI;
      return point(153.5 + 3.4 * Math.sin(boucles * angle + i * Math.PI), angle);
    });
    return svg("path", { d: `M${points.join("L")}`, fill: "none", stroke: fils[i], "stroke-width": 1.05, "stroke-linejoin": "round" });
  });
}

/** Les mots du bord, sur un arc : le bar, le match, l’heure ; trop longs, le match part avant que les lettres ne se serrent. */
function motsDuBord({ bar, match, heure }, cle) {
  const LONG = 330;                       // l’arc qu’on peut remplir, en unités du dessin
  const large = (texte, taille) => texte.length * taille * 0.53;
  const total = (avecLeMatch) => large(bar, 17.4) + (avecLeMatch ? large(`· ${match} ·`, 14.5) : large("·", 14.5)) + large(heure, 14.5);
  const avecLeMatch = Boolean(match) && total(true) <= LONG;
  const serre = Math.min(1, LONG / total(avecLeMatch));
  return svg("text", { "text-anchor": "middle", "letter-spacing": 0.2 },
    svg("textPath", { href: `#${cle}-haut`, startOffset: "50%" },
      svg("tspan", { "font-size": n(17.4 * serre), "font-weight": 800, texte: bar }),
      ...(avecLeMatch ? [svg("tspan", { "font-size": 14.5, "font-weight": 500, dx: 4, texte: `· ${match}` })] : []),
      ...(heure ? [svg("tspan", { "font-size": n(14.5 * serre), "font-weight": 650, dx: 4, texte: `· ${heure}` })] : [])));
}
const arcDuHaut = (cle) => svg("path", { id: `${cle}-haut`, d: arc(131, -1.5, 1.5) });

/** Le tampon de l’arrivée, encre brune, un peu de travers : un mot et une heure. */
const tampon = (mot, heure) => el("div", { class: "rond__tampon" }, el("b", { texte: mot }), el("span", { texte: heure }));

/** Les points blancs, le fil qui n’est pas encore serré : une place à prendre. */
const points = () => svg("circle", { class: "rond__points", cx: C, cy: C, r: 177.5, fill: "none", stroke: "#fff", "stroke-opacity": 0.72, "stroke-width": 2.2, "stroke-dasharray": "10.6 9.12", "stroke-linecap": "butt" });

/** Le fil ambre : il part du doigt, court des deux côtés, et se rejoint en haut. C’est la fin du geste, on la voit. */
const filAmbre = () => svg("g", { class: "rond__fil", fill: "none", stroke: "#FFB13D", "stroke-width": 5, "stroke-linecap": "round" },
  svg("path", { d: arc(181.5, Math.PI, 0.0001), pathLength: 1 }), svg("path", { d: arc(181.5, Math.PI, 2 * Math.PI - 0.0001), pathLength: 1 }));

/** Le bord coupé, ambre quand la place est la sienne : un croissant sous le carton, là où son épaisseur se voit. */
const croissant = (cle) => [
  svg("clipPath", { id: `${cle}-dessous` }, svg("path", { "clip-rule": "evenodd", d: `M-40 -40H${COTE + 40}V${COTE + 40}H-40ZM${C} 0A${BORD} ${BORD} 0 1 0 ${C} ${COTE}A${BORD} ${BORD} 0 1 0 ${C} 0Z` })),
  svg("circle", { class: "rond__sien", cx: C, cy: C + 7, r: BORD - 0.6, fill: "#FFB13D", "clip-path": `url(#${cle}-dessous)` }),
];

// ---------- Le rond ----------

/**
 * Un rond, et de quoi le faire vivre. `bord` : { bar, match, heure, jour }, ce qui ne change jamais. Au départ, il est dans le noir ;
 * son attribut data-etat dit où il en est (invite.css).
 */
export function creerUnRond(bord) {
  const cle = `rond${(numero += 1)}`;
  let fils = [BRUT, BRUT];

  const equipes = svg("g", null, bordDuMatch(null, cle));
  const tresses = svg("g", { opacity: 0.67 }, ...tresse(bord.jour, fils));
  const jour = svg("svg", { class: "rond__dessin", viewBox: `0 0 ${COTE} ${COTE}`, "aria-hidden": "true", focusable: "false" },
    svg("defs", null, arcDuHaut(cle)),
    equipes,
    svg("circle", { cx: C, cy: C, r: 166, fill: "none", stroke: "#F3EBD9", "stroke-opacity": 0.72, "stroke-width": 9 }),
    svg("circle", { cx: C, cy: C, r: 160.4, fill: "none", stroke: "#CDBF9E", "stroke-width": 1.8 }),
    svg("circle", { cx: C, cy: C, r: 171, fill: "none", stroke: ENCRE, "stroke-opacity": 0.28, "stroke-width": 0.9 }),
    tresses,
    svg("g", { fill: ENCRE }, motsDuBord(bord, cle)));

  const nuit = el("div", { class: "rond__nuit", "aria-hidden": "true" },
    svg("svg", { class: "rond__dessin", viewBox: `0 0 ${COTE} ${COTE}`, focusable: "false" },
      svg("g", { opacity: 0.16 }, ...tresse(bord.jour, ["#fff", "#fff"])),
      svg("circle", { cx: C, cy: C, r: 160.4, fill: "none", stroke: "#14151B", "stroke-opacity": 0.6, "stroke-width": 1.6 }),
      svg("g", { fill: "#EEF0F6" }, motsDuBord(bord, cle)),
      points()));
  const fil = svg("svg", { class: "rond__dessin rond__dessin--fil", viewBox: `0 0 ${COTE} ${COTE}`, "aria-hidden": "true", focusable: "false" }, ...croissant(cle), filAmbre());
  const milieu = el("div", { class: "rond__milieu" });
  const noeud = el("div", { class: "rond-i" }, el("div", { class: "rond__carton", "aria-hidden": "true" }), jour, milieu, nuit, fil);

  return {
    noeud,
    /** Les couleurs arrivent après les mots : le bord et la tresse se peignent, rien ne bouge. */
    peindre(couleurs) {
      if (!couleurs) return;
      equipes.replaceChildren(bordDuMatch(couleurs, cle));
      fils = couleurs.map((equipe) => equipe?.fil ?? BRUT);
      tresses.replaceChildren(...tresse(bord.jour, fils));
    },
    /** La lumière : la part du geste (0 à 1), et d’où elle vient, en part du rond. */
    lumiere(part, x = 0.5, y = 0.73) {
      regler(noeud, { "--part": part.toFixed(4), "--lx": `${(x * 100).toFixed(1)}%`, "--ly": `${(y * 100).toFixed(1)}%` });
    },
    remplir(...noeuds) { milieu.replaceChildren(...noeuds.flat().filter(Boolean)); },
    tamponner(mot, heure) {
      const marque = tampon(mot, heure);
      marque.setAttribute("aria-hidden", "true");
      milieu.replaceChildren(marque);
      return marque;
    },
  };
}

/** Le rond d’un ami, déjà posé sur la table : le même bord, sans un mot. */
export function rondDUnAmi(jour) {
  const cle = `rond${(numero += 1)}`;
  const equipes = svg("g", null, bordDuMatch(null, cle));
  const noeud = el("div", { class: "rond-i rond-i--ami", "aria-hidden": "true" }, el("div", { class: "rond__carton" }),
    svg("svg", { class: "rond__dessin", viewBox: `0 0 ${COTE} ${COTE}`, focusable: "false" }, equipes,
      svg("circle", { cx: C, cy: C, r: 160.4, fill: "none", stroke: "#CDBF9E", "stroke-width": 1.8 }),
      svg("g", { opacity: 0.5 }, ...tresse(jour, [BRUT, BRUT]))));
  return { noeud, peindre(couleurs) { if (couleurs) equipes.replaceChildren(bordDuMatch(couleurs, cle)); } };
}

/**
 * Le QR du code, en points et non en tracé : le mode sombre de certains téléphones repeint les tracés, et un QR repeint ne se lit
 * plus. Sa marge blanche de quatre modules est dans l’image.
 */
export function qrDuCode(code, etiquette) {
  const matrice = matriceDuCode(code);
  if (!matrice) return null;
  const MODULE = 12;
  const cote = (matrice.length + 8) * MODULE;
  const toile = el("canvas", { class: "rond__qr", width: cote, height: cote, role: "img", "aria-label": etiquette });
  const trait = toile.getContext("2d");
  trait.fillStyle = "#fff";
  trait.fillRect(0, 0, cote, cote);
  trait.fillStyle = "#0A0B10";
  matrice.forEach((ligne, l) => ligne.forEach((plein, c) => { if (plein) trait.fillRect((c + 4) * MODULE, (l + 4) * MODULE, MODULE, MODULE); }));
  return toile;
}
