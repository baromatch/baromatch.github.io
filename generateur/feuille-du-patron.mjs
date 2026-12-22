// La feuille à laisser au patron d’un bar (/matchs/affiche/pour-le-patron/) : la troisième entrée du moteur des
// affiches (affiche.mjs, affiche.css), pour le jour où un patron dit « plus tard » à qui vient lui parler de Baromatch
// (le fondateur, ou un fan). Une feuille à imprimer et à laisser au comptoir.
// - L’écran (affiche-table.css), comme sa sœur, l’affiche de la semaine : la table sous la lampe, le titre, un bouton
//   ambre (« Imprimer la feuille »), le choix du papier ; et, sur le bois, la page qui sort de l’imprimante, à ses vraies
//   proportions : en A4, deux feuilles et la coupe en pointillé ; en A5, une feuille. À l’ordinateur, ce sont les règles de
//   l’impression elles-mêmes (affiche.css), pas une image. Puis le programme : « Comment faire », et ce qui aide celui qui
//   la laisse, chaque phrase déjà dite par la page où elle mène.
// - La feuille : « Les soirs de match, ton bar sur Baromatch. », quatre lignes que la page des bars
//   (pour-les-bars.html) et « Comment on choisit les bars » disent déjà (feuille-du-patron.json : aucune promesse de
//   plus), la ligne « Où on en est » de l’état de l’appli (marque.json), puis le pied : l’appel, l’adresse de contact,
//   « Laissée par : » et sa ligne vide à remplir au stylo (un dessin, qu’un lecteur d’écran ne lit pas : rien n’est
//   tapé, rien n’est envoyé), la date et le verre de la marque ; à droite, un QR code vers le formulaire de la page des
//   bars, sans paramètre de suivi, son adresse écrite en clair dessous.
// - Le papier, sans fixer sa taille (@page size bloquerait le choix dans la fenêtre d’impression) : A4, deux feuilles
//   l’une au-dessus de l’autre, à couper au milieu (la seconde est une copie, qu’un lecteur d’écran ne lit pas : elle ne
//   dit rien de plus), ou A5, une feuille.
// - Une page utilitaire, comme l’affiche d’un bar : noindex, hors du plan du site. Sans l’encodeur des QR codes, ou
//   sans la phrase « Où on en est » de l’état de l’appli, aucune feuille (affiche.mjs ne fait alors aucun lien vers
//   elle) ; le journal dit pourquoi.
// Un seul script, celui du bouton (imprimer.js) ; aucun formulaire, aucun champ de texte, rien sur l’alcool.
import {
  avecLaFeuille, CHEMIN_DE_L_AFFICHE, CHEMIN_DE_LA_FEUILLE_DU_PATRON, choixDuPapier, feuilleDuPatronEcrite, hautDeLaTable, modeDEmploi, ouEnEstDuPatron,
  TEXTES_DE_LA_FEUILLE_DU_PATRON as T, TEXTES_DES_AFFICHES, VERRE,
} from './affiche.mjs';
import { fil } from './gabarits.mjs';
import { jourEnLettres } from './heure.mjs';
import { adresseDe, filDAriane, pageWeb } from './jsonld.mjs';
import { svgDuQr } from './qr.mjs';
import { chapitre, feuille as programme, sommaire } from './scene.mjs';
import { echapper as e } from './texte.mjs';

// L’adresse du QR code : le formulaire de la page des bars, telle quelle (aucun paramètre de suivi).
export const ADRESSE_DU_QR_DU_PATRON = `${adresseDe('/pour-les-bars.html')}#proposer`;

const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');

// La feuille. copie : la seconde de l’A4 : cachée aux lecteurs d’écran, sans titre de section, et son verre a son propre
// identifiant.
const laFeuille = ({ copie, marque, maintenant, svg }) => {
  const f = T.feuille;
  const titre = copie ? `<p class="affiche-titre">${e(f.titre)}</p>` : `<h3 class="affiche-titre">${e(f.titre)}</h3>`;
  const verre = copie ? VERRE.replaceAll('affiche-bol', 'affiche-bol-copie') : VERRE;
  return `  <div class="affiche affiche--patron${copie ? ' affiche--copie" aria-hidden="true' : ''}">
  <div class="affiche-tete">
    <p class="affiche-patron__surtitre">${e(f.surtitre)}</p>
    ${titre}
  </div>
  <ul class="affiche-patron__lignes">
${f.lignes.map((ligne) => `    <li>${e(ligne)}</li>`).join('\n')}
  </ul>
  <p class="affiche-patron__etat"><strong>${e(f.ouEnEst.titre)}</strong> ${e(ouEnEstDuPatron(marque))}</p>
  <div class="affiche-pied">
    <div class="affiche-pied__texte">
      <p class="affiche-appel">${e(f.appel)}</p>
      <p class="affiche-appel__suite">${e(remplir(f.contact, { contact: marque.contact }))}</p>
      <p class="affiche-laissee" aria-hidden="true">${e(f.stylo)}<span class="affiche-laissee__trait"></span></p>
      <p class="affiche-prepare">${verre}<span>${e(remplir(f.prepare, { jour: jourEnLettres(maintenant) }))}</span></p>
    </div>
    <figure class="affiche-qr">
      ${svg}
      <figcaption class="affiche-qr__adresse">${e(f.adresse)}</figcaption>
    </figure>
  </div>
  </div>`;
};

// Avant de la laisser : ce qui aide celui qui la laisse, chaque ligne avec la page qui le dit.
const LIENS_D_AVANT = [
  ['formulaire', '/pour-les-bars.html#proposer'], ['questions', '/pour-les-bars.html#titre-questions'], ['choisir', '/comment-on-choisit-les-bars.html'], ['affiche', CHEMIN_DE_L_AFFICHE],
];
const avantDeLaLaisser = () => chapitre({
  id: 'titre-avant', titre: T.avant.titre, intro: T.avant.chapeau, corps: sommaire(LIENS_D_AVANT.map(([cle, adresse]) => [adresse, T.avant[cle].texte, T.avant[cle].petit])),
});

// Rend { pages, avertissements } : la page (ou aucune), et ce que le journal doit dire.
export const fabriquerLaFeuilleDuPatron = ({ donnees, contenu, cadre, avecPresse = false, qr }) => {
  const { marque, textes } = contenu;
  if (!feuilleDuPatronEcrite({ qr, marque })) {
    // Sans l’encodeur, le journal le dit déjà pour toutes les affiches (construire.mjs).
    const cle = marque.appli?.ouverte ? 'ouverte' : 'fermee';
    return {
      pages: [],
      avertissements: qr ? [`feuille du patron : sa ligne « Où on en est » pour l’appli ${marque.appli?.ouverte ? 'ouverte' : 'pas encore ouverte'} est vide (generateur/contenu/feuille-du-patron.json, « ${cle} ») ; la feuille n’est pas écrite.`] : [],
    };
  }
  const chemin = CHEMIN_DE_LA_FEUILLE_DU_PATRON;
  const etapes = [
    { nom: textes.fil.accueil, chemin: '/' }, { nom: textes.fil.semaine, chemin: '/matchs/' },
    { nom: TEXTES_DES_AFFICHES.ouverte.fil, chemin: CHEMIN_DE_L_AFFICHE }, { nom: T.fil, chemin },
  ];
  const svg = svgDuQr(qr.matrice(ADRESSE_DU_QR_DU_PATRON), { etiquette: T.feuille.qr });
  const feuille = { marque, maintenant: donnees.maintenant, svg };
  const { legende, a4, a5 } = T.format;
  const papier = choixDuPapier({ nom: 'patron-papier', prefixe: 'patron', legende, papiers: { a4, a5 } });
  // La page qui sort de l’imprimante (.affiche-page) : la feuille et sa copie. Imprimée, elle n’ajoute rien : c’est le papier.
  const corps = `<section class="regarder-section affiche-zone" aria-labelledby="titre-feuille">
${hautDeLaTable({ titre: T.titre, mot: T.mot, imprimer: T.imprimer, papier })}
  <h2 id="titre-feuille" class="visuellement-cache">${e(T.titreFeuille)}</h2>
  <div class="affiche-page">
${laFeuille({ ...feuille, copie: false })}
${laFeuille({ ...feuille, copie: true })}
  </div>
</section>
${programme({ fil: fil(etapes), pages: [modeDEmploi(T.chapeau, T.etapes, [T.marges]), avantDeLaLaisser()] })}`;
  // Une page utilitaire, à imprimer : jamais dans l’index ni dans le plan du site.
  return {
    pages: [avecLaFeuille({
      type: 'affiche-patron', cle: 'pour-le-patron', date: null, chemin, indexable: false, titre: T.titrePage, description: T.description, barsNommes: [],
      jsonld: [pageWeb({ chemin, titre: T.titrePage, description: T.description }), filDAriane(etapes)],
      corps,
    }, { cadre, marque, avecPresse, sorte: 'patron' })],
    avertissements: [],
  };
};
