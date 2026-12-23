// Le partage d’une page : l’affiche que son lien montre dans une conversation (1200 × 630, à côté du lien dans WhatsApp,
// iMessage, X ou un moteur) et le bloc « Partager » de la page.
// Ce fichier dit les mots de l’affiche (sa carte) et comment la page l’annonce ; affiche-partagee.mjs les met en page,
// carton.mjs dessine l’encre des sous-bocks ; un match a la sienne, celle de sa page (affiche-encres.mjs).
// generateur/images/rendu.mjs, que seule l’Action installe, les imprime sur une photo de carton : sans lui, chaque page garde
// l’image générale du site.
// Une affiche par sorte de page : un match ; « Ce soir » ; un club et une compétition dans l’index ; la semaine ; une
// ville ; un arrondissement de Paris ; un bar ; l’affiche de la semaine à imprimer ; l’agenda. Les autres pages gardent l’image
// générale.
// Les chiffres sont les vrais : le nombre de vrais bars publiés qui diffusent le match, jamais « 0 bar ». Sans vrai bar,
// l’affiche ne promet rien : le match, son jour et son heure ; la ville, sans « Où regarder le match ». Ni écusson, ni
// logo de club ou de compétition, ni score : des mots, et les insignes Baromatch des clubs. Un texte que les polices ne
// savent pas dessiner (un nom en grec ou en cyrillique) ne fait pas d’affiche : la page garde l’image générale.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { lignesDuJour } from './affiche-encres.mjs';
import { BLANC, dessinDeLaCarte } from './affiche-partagee.mjs';
import { couleursDuTour } from './carton.mjs';
import { DOSSIER_GENERATEUR } from './contenu.mjs';
import { heureOuJour } from './deux-encres.mjs';
import { empreinte } from './etat.mjs';
import { dateDuBadge, heureDeParis, jourEnLettres, quandEnLettres } from './heure.mjs';
import { clubDuDisque, saisonDe } from './insigne.mjs';
import { adresseDe } from './jsonld.mjs';
import { ajuster, lesPolices, raccourcir } from './polices.mjs';
import { accorder, capitale, echapper as e, enumerer, insecables } from './texte.mjs';

export { HAUTEUR, LARGEUR } from './affiche-partagee.mjs';
export { ajuster, BLANC, dessinDeLaCarte, lesPolices, raccourcir };
// Le poids que ne dépasse aucune affiche : un aperçu se charge vite, même sur un téléphone en 4G.
export const POIDS_MAX = 110 * 1024;
export const NOM_DU_FICHIER = 'partage.jpg';
export const NUIT = '#0A0B10';
export const TEXTES = JSON.parse(readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', 'partage.json'), 'utf8'));
// Les clubs que le site suit (contenu/suivre.json) : leurs matchs passent devant quand une affiche ne les montre pas tous.
const SUIVIS = new Set(Object.keys(JSON.parse(readFileSync(path.join(DOSSIER_GENERATEUR, 'contenu', 'suivre.json'), 'utf8')).clubs).filter((cle) => !cle.startsWith('_')));

// ---------- Les mots, dessinables ou non ----------

const lesMots = (carte) => {
  const { titre, texte } = lesPolices();
  const enTitre = [...carte.titre, carte.affiche, ...(carte.milieu ?? []), ...(carte.jour ?? []), carte.bars?.nombre, ...(carte.bars?.suites ?? []), ...(carte.cartons ?? []).flatMap((c) => [c.mots, c.grand, c.domicile?.court, c.exterieur?.court])];
  const enTexte = [carte.surtitre, carte.annonce, carte.ligne, carte.fort, carte.reste, ...(carte.programme ?? []).flatMap((p) => [p.heure, p.nom]), ...(carte.cartons ?? []).flatMap((c) => [c.haut, c.bas])];
  return [...enTitre.map((t) => [titre, t]), ...enTexte.map((t) => [texte, t])].filter(([, t]) => t);
};
// Une carte que les polices de l’affiche dessinent en entier, chaque mot avec la sienne. Un nom écrit dans une écriture
// qu’elles n’ont pas y manquerait : la page prend alors l’image générale du site.
export const carteDessinable = (carte) => lesMots(carte).every(([police, texte]) => police.dessine(texte));
const matchDessinable = (m) => [m.domicile.court, m.exterieur.court].every((nom) => lesPolices().titre.dessine(nom) && lesPolices().texte.dessine(nom));

// ---------- Ce que dit l’affiche ----------

const nomCourt = (m) => `${m.domicile.court} – ${m.exterieur.court}`;
const remplir = (texte, valeurs) => texte.replace(/\{(\w+)\}/g, (_, cle) => valeurs[cle] ?? '');
const enPhrase = (lignes) => lignes.join(' ');
const minuscule = (texte) => texte.charAt(0).toLocaleLowerCase('fr-FR') + texte.slice(1);
const phrase = (...morceaux) => `${morceaux.filter(Boolean).join('. ')}.`;

// Les vrais bars d’une liste de soirées (un bar compte une fois), et leurs villes, la plus fournie d’abord.
const barsEtVilles = (soirees) => {
  const bars = new Map(soirees.map((s) => [s.bar.id ?? s.bar.slug, s.bar]));
  const villes = new Map();
  for (const bar of bars.values()) villes.set(bar.ville.nom, (villes.get(bar.ville.nom) ?? 0) + 1);
  return { nombre: bars.size, villes: [...villes.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')).map(([nom]) => nom) };
};
// « 2 bars », et ce qui le suit, du plus long au plus court : « le diffusent à Lyon et Paris », « à Lyon et Paris », « le
// diffusent » ; au-delà de deux villes, leur nombre seul ; aucun bar, rien.
const lesBars = (soirees, textes) => {
  const { nombre, villes } = barsEtVilles(soirees);
  if (!nombre) return null;
  const verbe = nombre > 1 ? textes.match.diffusent : textes.match.diffuse;
  const ou = `à ${enumerer(villes)}`;
  return { nombre: accorder(nombre, 'bar'), suites: villes.length <= 2 ? [`${verbe} ${ou}`, ou, verbe] : [verbe] };
};
const quiDiffuse = (soirees, textes) => { const bars = lesBars(soirees, textes); return bars ? `${bars.nombre} ${bars.suites[0]}` : ''; };

// « Du vendredi 23 au jeudi 29 octobre », « Du vendredi 30 octobre au jeudi 5 novembre » : premier et dernier, deux jours
// (« 2026-10-23 ») ; modele : « Du {debut} au {fin} ».
export const datesEnLettres = (premier, dernier, modele) => {
  const [debut, fin] = [premier, dernier].map((jour) => jourEnLettres(Date.parse(`${jour}T12:00:00Z`)));
  return remplir(modele, { debut: premier.slice(0, 7) === dernier.slice(0, 7) ? debut.split(' ').slice(0, 2).join(' ') : debut, fin });
};

// Les matchs qu’une affiche montre quand il y en a plus que de sous-bocks : d’abord ceux qu’un vrai bar diffuse, puis ceux
// des clubs que le site suit (deux avant un), puis les premiers coups d’envoi. Montrés ensuite dans l’ordre de l’heure. Un
// match dont un nom ne se dessine pas laisse sa place au suivant.
export const SOUS_BOCKS_MAX = 3;
const suivis = (m) => [m.domicile.cle, m.exterieur.cle].filter((cle) => SUIVIS.has(cle)).length;
const dansLOrdre = (a, b) => a.debut - b.debut || suivis(b) - suivis(a) || a.slug.localeCompare(b.slug);
const choisir = (matchs) => matchs.filter(matchDessinable)
  .sort((a, b) => Number(b.soirees.length > 0) - Number(a.soirees.length > 0) || suivis(b) - suivis(a) || dansLOrdre(a, b))
  .slice(0, SOUS_BOCKS_MAX).sort(dansLOrdre);

// Le sous-bock d’un match : ses deux clubs (ce qui dessine leurs insignes), son heure en grand, son jour sur le bord. Une
// heure pas encore confirmée ne s’imprime pas : la date prend sa place (« 31 oct. », « Samedi » sur le bord) ; un match
// reporté ou annulé le dit à la place de l’heure. bord : un autre mot sur le bord ; noms : les deux noms, sous l’heure.
const leClub = ({ slug, cle, nom, court }) => ({ ...(slug ? { slug } : {}), cle, nom, court });
const carton = (match, { textes, maintenant, bord, noms = false }) => {
  const [jour] = jourEnLettres(match.debut).split(' ');
  const date = dateDuBadge(match.debut).replace(/^\S+ /, '');
  return {
    sorte: 'match', domicile: leClub(match.domicile), exterieur: leClub(match.exterieur), saison: saisonDe(maintenant),
    grand: match.statut ? textes.carton[match.statut] : match.heureConfirmee ? heureDeParis(match.debut) : date,
    haut: bord ?? capitale(match.statut || match.heureConfirmee ? jourEnLettres(match.debut) : jour),
    bas: textes.carton.marque,
    ...(noms ? { noms: true } : {}),
  };
};
// La plaque qui a autant de sous-bocks.
const plaqueDe = (cartons) => [null, 'un', 'deux', 'trois'][cartons.length];
// Les deux lueurs de la salle, aux couleurs des clubs : à gauche, celui qui reçoit au premier sous-bock ; en haut à droite,
// l’autre club du sous-bock le plus proche (le même, ou le deuxième). Aucune pour des clubs sans disque.
const lueurs = (matchs) => {
  const [premier, voisin = premier] = matchs;
  if (!premier || ![premier.domicile, premier.exterieur].some(clubDuDisque)) return {};
  return { lumieres: [couleursDuTour(premier.domicile, premier.exterieur)[0], couleursDuTour(voisin.domicile, voisin.exterieur)[1]] };
};
const cartonDeMarque = (textes, mots) => ({ sorte: 'mots', mots, haut: textes.carton.marque, bas: textes.carton.adresse });

const SORTES = {
  // Ses deux clubs, dans leurs couleurs ; son heure et son jour ; les vrais bars. Reporté ou annulé, il le dit à la place de
  // l’heure, et n’annonce aucun bar.
  match: ({ match, soirees }, textes, textesDuSite) => {
    const statut = match.statut ? textesDuSite.match?.[match.statut] ?? textes.carton[match.statut] : '';
    const bars = statut ? null : lesBars(soirees, textes);
    return {
      plaque: 'feuille', domicile: leClub(match.domicile), exterieur: leClub(match.exterieur), titre: [match.domicile.court, match.exterieur.court],
      milieu: statut ? statut.split(' ') : heureOuJour(match), jour: statut ? [capitale(jourEnLettres(match.debut))] : lignesDuJour(match),
      ...(bars ? { bars } : {}),
      alt: phrase(`${nomCourt(match)}, ${match.competition}, ${quandEnLettres(match.debut, match.heureConfirmee)}`, statut || (bars && quiDiffuse(soirees, textes))),
    };
  },
  // Le jour écrit en entier (jamais « ce soir » ni « demain » : l’affiche reste juste toute la journée, et n’est refaite que
  // si son texte change), jusqu’à trois matchs, le nombre des autres, et le vrai nombre de vrais bars.
  'ce-soir': ({ jour, matchs, maintenant = jour }, textes, textesDuSite) => {
    const t = textes.ceSoir;
    const joues = matchs.filter((m) => !m.statut);
    const duJour = joues.length ? joues : matchs;
    const montres = choisir(duJour);
    const reste = duJour.length - montres.length;
    // Une heure pas encore confirmée, un match reporté : la ligne le dit après les noms.
    const sansHeure = (m) => (m.statut ? textesDuSite.match?.[m.statut] ?? '' : 'heure à confirmer');
    const programme = montres.map((m) => (m.statut || !m.heureConfirmee ? { nom: `${nomCourt(m)} · ${minuscule(sansHeure(m))}` } : { heure: heureDeParis(m.debut), nom: nomCourt(m) }));
    const { nombre } = barsEtVilles(joues.flatMap((m) => m.soirees));
    const fort = !nombre ? '' : duJour.length === 1 ? quiDiffuse(joues[0].soirees, textes) : remplir(t.bars, { bars: accorder(nombre, 'bar') });
    const [nomDuJour, ...date] = jourEnLettres(jour).split(' ');
    const cartons = montres.map((m) => carton(m, { textes, maintenant, bord: m.competition, noms: true }));
    const autres = !reste ? '' : reste === 1 ? t.resteUn : remplir(t.reste, { n: reste });
    const dits = [...programme.map((p) => [p.heure, p.nom].filter(Boolean).join(' ')), autres].filter(Boolean).join(', ');
    return {
      plaque: plaqueDe(cartons) ?? 'un', titre: [capitale(nomDuJour), date.join(' ')],
      ...(duJour.length ? { programme, reste: autres } : { ligne: t.rien }), fort,
      cartons: cartons.length ? cartons : [cartonDeMarque(textes, textes.carton.marque)], ...lueurs(montres),
      alt: duJour.length ? phrase(`${nombre ? t.alt : t.altSansBar}, ${jourEnLettres(jour)} : ${dits}`, fort) : phrase(capitale(jourEnLettres(jour)), t.rien),
      ...(duJour.length && !montres.length ? { dessinable: false } : {}),
    };
  },
  // Son insigne, aussi grand que le sous-bock ; son prochain match, quand son heure est confirmée.
  club: ({ club, prochain, maintenant }, textes) => {
    const quand = prochain ? quandEnLettres(prochain.debut) : '';
    return {
      plaque: 'un', libre: true, titre: [club.nom],
      ...(prochain ? { annonce: textes.club.prochain, affiche: nomCourt(prochain), ligne: capitale(quand) } : {}),
      cartons: [{ sorte: 'club', club: { ...(club.slug ? { slug: club.slug } : {}), cle: club.cle, nom: club.nomComplet ?? club.nom }, saison: saisonDe(maintenant) }],
      ...lueurs([{ domicile: club, exterieur: club }]),
      alt: prochain ? phrase(club.nom, `${textes.club.prochain} : ${nomCourt(prochain)}, ${quand}`) : phrase(club.nom),
    };
  },
  // Le nom de la compétition, et le sous-bock de son prochain match (à la même heure, celui d’un club que le site suit).
  competition: ({ nom, matchs, maintenant }, textes) => {
    const [prochain] = matchs.filter((m) => !m.statut && matchDessinable(m)).sort(dansLOrdre);
    if (!prochain) return { titre: [nom], alt: phrase(nom), dessinable: false };
    return {
      plaque: 'un', libre: true, titre: [nom], annonce: textes.competition.prochains, cartons: [carton(prochain, { textes, maintenant, noms: true })], ...lueurs([prochain]),
      alt: phrase(nom, `${textes.competition.prochains}, d’abord ${nomCourt(prochain)}, ${quandEnLettres(prochain.debut, prochain.heureConfirmee)}`),
    };
  },
  // Trois matchs de la semaine, ses vraies dates.
  semaine: ({ dates, matchs, maintenant }, textes) => {
    const montres = choisir(matchs.filter((m) => !m.statut));
    const cartons = montres.map((m) => carton(m, { textes, maintenant, bord: dateDuBadge(m.debut), noms: true }));
    return {
      plaque: plaqueDe(cartons) ?? 'un', titre: textes.semaine.titre, ligne: dates, cartons: cartons.length ? cartons : [cartonDeMarque(textes, textes.carton.marque)], ...lueurs(montres),
      alt: phrase(`${enPhrase(textes.semaine.titre)}, ${minuscule(dates)}`, montres.map((m) => `${nomCourt(m)}, ${quandEnLettres(m.debut, m.heureConfirmee)}`).join(' ; ')),
    };
  },
  // Ton club dans ton agenda : le prochain match de Ligue 1 sur un sous-bock, comme une page de calendrier (sa date en grand).
  agenda: ({ prochain, maintenant }, textes) => {
    const t = textes.agenda;
    const match = prochain && matchDessinable(prochain) ? prochain : null;
    return {
      plaque: 'un', titre: t.titre, ligne: t.ligne, cartons: [match ? carton({ ...match, heureConfirmee: false }, { textes, maintenant, noms: true }) : cartonDeMarque(textes, textes.carton.marque)], ...lueurs(match ? [match] : []),
      alt: phrase(enPhrase(t.titre), match && remplir(t.prochain, { match: nomCourt(match), jour: jourEnLettres(match.debut) })),
    };
  },
  // L’affiche de la semaine, celle qu’on envoie à un bar : ce qu’elle est, ses vraies dates, gratuite. Jamais
  // « sur Baromatch » ni une place promise : elle va aussi dans des bars qui n’y sont pas.
  affiche: ({ dates, matchs, maintenant }, textes) => {
    const t = textes.affiche;
    const montres = choisir(matchs.filter((m) => !m.statut));
    const cartons = montres.map((m) => carton(m, { textes, maintenant, bord: dateDuBadge(m.debut), noms: true }));
    return {
      plaque: plaqueDe(cartons) ?? 'un', surtitre: t.surtitre, titre: t.titre, ligne: dates, fort: t.fort, cartons: cartons.length ? cartons : [cartonDeMarque(textes, textes.carton.marque)],
      alt: phrase(`${enPhrase(t.titre)}, ${minuscule(dates)}`, t.fort),
    };
  },
  // Paris : la ville découpée dans le carton. Une autre ville : son nom, imprimé, finit la phrase des lettres. Sans vrai bar :
  // « Les soirs de match », et rien d’autre.
  ville: ({ ville }, textes) => {
    const t = textes.ville;
    const nombre = ville.bars.length;
    const prochaine = ville.soirees[0];
    const titre = nombre ? t.avecBars : t.sansBar;
    const fort = nombre ? remplir(t.bars, { bars: accorder(nombre, 'bar') }) : '';
    const ligne = prochaine ? remplir(t.prochaine, { match: nomCourt(prochaine.match), quand: jourEnLettres(prochaine.match.debut) }) : '';
    const alt = phrase(`${enPhrase(titre)} à ${ville.nom}`, fort, ligne);
    return ville.cle === 'paris'
      ? { plaque: 'paris', surtitre: enPhrase(titre), titre: [ville.nom], ligne, fort, alt }
      : { plaque: 'un', titre, ligne, fort, cartons: [cartonDeMarque(textes, ville.nom)], alt };
  },
  // Son morceau de Paris sous la lampe. numero : 11 ; nom : « 11e ».
  arrondissement: ({ numero, nom, ville, bars }, textes) => {
    const t = textes.arrondissement;
    const surtitre = bars.length ? t.avecBars : t.sansBar;
    const fort = bars.length ? remplir(t.bars, { bars: accorder(bars.length, 'bar') }) : '';
    return { plaque: 'paris', ici: numero, surtitre, titre: [ville.nom, nom], fort, alt: phrase(`${surtitre}, ${ville.nom} ${nom}`, fort) };
  },
  // Le sous-bock du bar, son nom imprimé ; à gauche, le match qu’il annonce, ou qu’il diffuse le match.
  bar: ({ bar, prochaine }, textes) => {
    const t = textes.bar;
    const match = prochaine?.match;
    const quand = match ? quandEnLettres(match.debut, match.heureConfirmee) : '';
    const cartons = [{ sorte: 'mots', mots: bar.nom, haut: bar.quartier, bas: textes.carton.marque }];
    return match
      ? { plaque: 'un', libre: true, equipes: true, surtitre: t.prochain, titre: [match.domicile.court, match.exterieur.court], ligne: capitale(quand), cartons, ...lueurs([match]), alt: phrase(`${bar.nom}, ${bar.quartier}`, `${t.prochain} : ${nomCourt(match)}, ${quand}`) }
      : { plaque: 'un', titre: t.sansSoiree, cartons, alt: phrase(`${bar.nom}, ${bar.quartier}`, enPhrase(t.sansSoiree)) };
  },
};

// La carte d’une page : la plaque, les mots des lettres et ceux du carton, et sa description pour qui ne voit pas l’affiche
// (alt, l’og:image:alt de la page). Un champ vide n’y est pas. Chaque texte avec la typographie française (insecables) :
// l’espace insécable a la largeur d’une espace dans la police.
const typographier = (valeur) => {
  if (typeof valeur === 'string') return insecables(valeur);
  if (Array.isArray(valeur)) return valeur.map(typographier);
  return valeur && typeof valeur === 'object' ? Object.fromEntries(Object.entries(valeur).map(([cle, v]) => [cle, typographier(v)])) : valeur;
};
export const lignesDeLaCarte = (partage, textes = TEXTES, textesDuSite = {}) => {
  const carte = SORTES[partage.sorte](partage, textes, textesDuSite);
  return { sorte: partage.sorte, ...Object.fromEntries(Object.entries(typographier(carte)).filter(([, v]) => v !== '' && v !== undefined)) };
};

// Le logo dans sa tuile, ses identifiants renommés pour ce fichier, à la place et à la taille voulues (la story : story.mjs).
export const tuileDeLaCarte = (tuile, x, y, cote) => tuile
  .replace(/\btu-/g, 'pg-')
  .replace('<svg viewBox="0 0 1024 1024" aria-hidden="true" focusable="false">', `<svg x="${x}" y="${y}" width="${cote}" height="${cote}" viewBox="0 0 1024 1024">`);

// ---------- Ce que la page en dit ----------

export const cheminDeLImage = (cheminDeLaPage) => `${cheminDeLaPage}${NOM_DU_FICHIER}`;
// Le seul script d’une page générée (hors données structurées) : un fichier du site, permis par sa politique de sécurité.
// Ce que fait /partage.js (sa raison est écrite ici, pas dans le fichier que chaque visiteur télécharge) :
// - le bloc « Partager » des pages des matchs, des villes et des bars a toujours deux rangées, de la même taille avant et après le script,
//   à toute taille de texte : chaque rangée garde ses deux possibles, l’un caché mais à sa place (regarder.css). Rien ne bouge quand il
//   arrive après le premier affichage. La première : le bouton « Partager » du téléphone (navigator.share) quand il existe, sinon
//   « Envoyer sur WhatsApp » (sans script aussi) ; fermé sans partager, il ne dit rien ; refusé par le navigateur, WhatsApp prend sa
//   place. La seconde : « Copier le lien » quand le navigateur sait copier, sinon l’adresse de la page en lien (sans script aussi) ; une
//   copie refusée (permission, page en arrière-plan) ramène le lien, et la réponse est lue par les lecteurs d’écran ;
// - un match à venir part avec sa question (data-message) : « On le regarde où ? Lens – PSG, dimanche 3 janvier à 20:45. » L’adresse
//   partagée est l’adresse canonique de la page, telle quelle, sans aucun paramètre ; rien n’est envoyé ailleurs, rien n’est gardé ;
// - « Imprimer l’affiche de ce match » (la page d’un match) : l’affiche seule, sur une feuille (deux-encres.css) ;
// - il écoute le toucher sans rien en faire : sur iPhone, « :active » ne répond sous le doigt qu’à cette condition, et la pièce de Paris
//   (paris.css) se soulève dès qu’on la touche, pas seulement quand on la lâche.
export const SCRIPT_DU_PARTAGE = '<script src="/partage.js" defer></script>';
export const adresseDeLImage = (cheminDeLaPage) => `${adresseDe(cheminDeLaPage)}${NOM_DU_FICHIER}`;
// L’empreinte d’une image : celle de son dessin (un SVG, ou les calques d’une affiche) et du rendu (sa signature : la
// bibliothèque, les polices, les plaques), que l’état garde (construire.mjs).
export const empreinteDuDessin = (dessin, signature = '') => empreinte(`${typeof dessin === 'string' ? dessin : JSON.stringify(dessin)}\n${signature}`);
// La longueur de la version dans l’adresse de l’image (« partage.jpg?v=… »).
export const LONGUEUR_DE_LA_VERSION = 10;
// L’affiche d’une page, telle que sa tête l’annonce (og:image, twitter:image) : son adresse avec sa version, le début de son
// empreinte. WhatsApp ou Facebook gardent l’aperçu d’une adresse : une affiche qui change change d’adresse, et l’aperçu se
// refait ; une affiche inchangée garde la sienne. signature : celle du rendu des images. dessin : ce qui s’imprime.
export const imageDeLaCarte = (cheminDeLaPage, carte, { signature = '' } = {}) => {
  const dessin = dessinDeLaCarte(carte);
  const marque = empreinteDuDessin(dessin, signature);
  return { adresse: `${adresseDeLImage(cheminDeLaPage)}?v=${marque.slice(0, LONGUEUR_DE_LA_VERSION)}`, alt: carte.alt, empreinte: marque, dessin };
};
// Ce qu’une page ajoute à elle-même pour son affiche : sa carte, et son image quand le rendu des images est là (images : sa
// signature). Une carte que les polices ne dessinent pas en entier : ni carte, ni image, l’image générale du site.
export const afficheDeLaPage = (chemin, partage, { images = false, textes = {} } = {}) => {
  const { dessinable = true, ...carte } = partage ? lignesDeLaCarte(partage, undefined, textes) : { dessinable: false };
  if (!dessinable || !carteDessinable(carte)) return { carte: null, image: null };
  return { carte, image: images ? imageDeLaCarte(chemin, carte, { signature: images.signature }) : null };
};

// Le bloc « Partager », sous la tête de la page, sur deux places. Sans JavaScript : « Envoyer sur WhatsApp » (le titre et
// l’adresse de la page, rien d’autre), puis l’adresse elle-même, en lien. Avec partage.js : le bouton « Partager » du
// téléphone quand il existe, sinon WhatsApp ; puis « Copier le lien » quand le navigateur sait copier, sinon l’adresse ;
// la réponse de la copie est lue (aria-live). message : ce qu’on envoie avec l’adresse, à la place du titre de la page (un match
// à venir : « On le regarde où ? Lens – PSG, dimanche 3 janvier à 20:45. »). Chaque place garde ses deux possibles, l’un caché mais à sa place
// (regarder.css) : partage.js choisit sans que rien ne bouge. L’adresse partagée est l’adresse canonique, telle
// quelle : aucun paramètre de suivi.
const surWhatsApp = ({ titre, chemin, message = '' }) => `https://wa.me/?text=${encodeURIComponent(`${message || titre} ${adresseDe(chemin)}`)}`;
// Le même envoi, d’un seul lien, à côté du bouton du premier écran : la page part au groupe sans qu’on la fasse défiler.
export const lienPourEnvoyer = (partage, textes = TEXTES) => `<a class="scene__envoyer" href="${e(surWhatsApp(partage))}" rel="noopener">${e(textes.bouton.whatsapp)}</a>`;
export const blocPartager = ({ titre, chemin, message = '' }, textes = TEXTES) => {
  const adresse = adresseDe(chemin);
  const whatsapp = surWhatsApp({ titre, chemin, message });
  const t = textes.bouton;
  return `<div class="partage" role="group" aria-label="${e(t.titre)}" data-titre="${e(titre)}"${message ? ` data-message="${e(message)}"` : ''} data-adresse="${e(adresse)}" data-copie="${e(t.copie)}" data-echec="${e(t.echec)}">
  <span class="partage__place">
    <button class="partage__bouton partage__natif" type="button" hidden>${e(t.partager)}</button>
    <a class="partage__bouton partage__whatsapp" href="${e(whatsapp)}" rel="noopener">${e(t.whatsapp)}</a>
  </span>
  <span class="partage__place">
    <button class="partage__bouton partage__copier" type="button" hidden>${e(t.copier)}</button>
    <a class="partage__lien" href="${e(adresse)}">${e(adresse.replace(/^https:\/\//, ''))}</a>
  </span>
  <p class="partage__statut" role="status" aria-live="polite"></p>
</div>`;
};
