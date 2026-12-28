/* Baromatch — les écrans de qui garde sa place sans compte. Une table, un rond, et ce qu’on peut faire maintenant.
   Le même rond reste sur la table du premier écran au dernier : on lui écrit son prénom, il s’éclaire sous le doigt, il devient la
   sienne, il porte le code à la porte, le bar le tamponne. Autour de lui, peu de mots, et toujours la suite.
   Ici, rien n’est décidé et rien n’est demandé au serveur : invite-etats.mjs dit quel écran, invite.js fait. Tout ce qui s’écrit passe
   par textContent. Le rond est un dessin ; ce qu’il dit est redit en vrai texte (.invite__redit), pour qui écoute la page et pour
   qui l’agrandit. */

import { el, regler } from "./invite-dom.mjs";
import { codeEnDeux, dateDe, heureDe, jourDe, auBar, majuscule, motsEn } from "./invite-mots.mjs";
import { creerUnRond, qrDuCode, rondDUnAmi } from "./invite-rond.mjs";
import { effaceLe, HEURE, heureSure, MINUTE, retardPossible } from "./invite-etats.mjs";
import { tenir } from "./invite-geste.mjs";

const CARTE = "https://www.google.com/maps/search/?api=1&query=";
const CONTACT = "contact@baromatch.fr";
/** L’heure où le bar attend quelqu’un : celle que la table a dite, sinon dix minutes avant le match. */
const AVANT_LE_MATCH = 10 * MINUTE;
/** À partir de 17 h la lampe s’allume ; un match la garde allumée jusqu’à sa fin. */
const LE_SOIR = 17;
/** Une question qui vient de s’ouvrir n’écoute pas encore le doigt : le temps d’un second appui. */
const REPIT_MS = 500;

// ---------- De quoi parle la soirée ----------

/** Les noms qu’on dit, pour le bord du rond : trois clubs que tout le monde appelle par leurs lettres, les autres sans leur sigle. */
const SURNOMS = { "paris-saint-germain": "PSG", "olympique-de-marseille": "OM", "olympique-lyonnais": "OL" };
const SIGLES = /^(?:FC|AC|AS|RC|SC|OGC|LOSC|AJ|EA|Stade)\s+|\s+(?:FC|AC|SC|CF|AFC|OSC|HSC|SCO)$/g;
const court = (club, nom) => SURNOMS[club?.slug] ?? (nom ?? "").replace(SIGLES, "");
const nomDuMatch = (match) => match.title || [match.homeTeam, match.awayTeam].filter(Boolean).join(" – ");

const bordDe = (bar, match) => ({
  bar: bar.name,
  match: match.homeTeam && match.awayTeam ? `${court(match.homeClub, match.homeTeam)} – ${court(match.awayClub, match.awayTeam)}` : null,
  heure: match.sansHeure || !heureSure(match) ? null : heureDe(match.startAt),
  jour: Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", day: "numeric" }).format(Date.parse(match.startAt))),
});

/** L’heure qu’il est sur la table : le jour, le soir, et la lampe quand le match est là. */
function lumiereDe(ecran, maintenant) {
  const coup = Date.parse((ecran.place?.barMatch ?? ecran.invitation ?? {}).match?.startAt ?? NaN);
  if (["gardee", "entree"].includes(ecran.nom) && maintenant > coup - 90 * MINUTE && maintenant < coup + 3 * HEURE) return "lampe";
  const heure = Number(heureDe(maintenant).slice(0, 2));
  if (heure >= 7 && heure < LE_SOIR) return "jour";
  return Math.abs(coup - maintenant) < 90 * MINUTE ? "lampe" : "soir";
}

const lienVersLaCarte = (bar) => CARTE + encodeURIComponent([bar.name, bar.address].filter(Boolean).join(", "));

// ---------- La vue ----------

/**
 * Pose la page dans `racine`. `faire` : ce que chaque geste demande à invite.js.
 * `montrer(modele)` redessine ce qui a changé, et seulement cela. Un modèle :
 *   ecran (invite-etats.mjs, plus « complet »), page, langue, maintenant, mode (« tenir » | « bouton »), panneau, message, occupe,
 *   horsLigne, codeVu, enGrand, toutJusteGardee, brouillon { prenom, age, combien, email }, navigateur { nom, lien }, fragile (ce
 *   navigateur ne retient rien), pourLAppli (la fiche de l’appli, quand tout le monde peut l’installer)
 */
export function creerLaVue({ racine, faire }) {
  const titre = el("h1", { class: "invite__titre", tabindex: "-1" });
  const sur = el("p", { class: "invite__sur" });
  const faits = el("ul", { class: "invite__faits", role: "list" });
  const table = el("div", { class: "invite__table" });
  const redit = el("div", { class: "invite__redit" });
  const sous = el("div", { class: "invite__sous" });
  const pied = el("footer", { class: "invite__pied" });
  const annonce = el("p", { class: "visuellement-cache", role: "status" });
  const noeud = el("div", { class: "invite", id: "invite" }, el("div", { class: "invite__bois", "aria-hidden": "true" }),
    el("div", { class: "invite__page" }, el("header", { class: "invite__tete" }, sur, titre, faits), table, redit, sous, annonce, pied));
  racine.append(noeud);
  // « C’est quoi, Baromatch ? » : la réponse est à côté du nom, avant même la question.
  const cest = el("p", { class: "invite__cest" });
  document.querySelector(".entete").append(cest);

  let rond = null;            // { cle, piece, amis, noeuds }
  let couleurs = null;        // les couleurs déjà arrivées, par match
  let dessin = {};            // ce qui est dessiné : une signature par partie
  let m = motsEn("fr");
  let modele = null;

  /** Redessine une partie quand ce qu’elle montre a changé ; le champ où l’on écrit garde sa place. */
  function partie(nom, ou, signature, dessiner) {
    const trace = JSON.stringify(signature);
    if (dessin[nom] === trace) return;
    dessin[nom] = trace;
    const actif = ou.contains(document.activeElement) ? document.activeElement.id : null;
    ou.replaceChildren(...[dessiner()].flat(2).filter(Boolean));
    if (actif) document.getElementById(actif)?.focus({ preventScroll: true });
  }

  // ---------- De petits morceaux ----------

  const lien = (texte, href, plus) => el("a", { href, texte, ...plus });
  const adresse = (bar) => (bar.address ? lien(bar.address, lienVersLaCarte(bar), { rel: "noopener", "aria-label": `${bar.address}. ${m.carte}` }) : null);
  const carte = (bar) => (bar.address ? el("li", { class: "doux" }, adresse(bar)) : null);
  const barEtAdresse = (bar) => el("li", { class: "doux" }, el("b", { texte: bar.name }), " ", adresse(bar));
  const ligne = (texte, classe) => (texte ? el("li", { class: classe, texte }) : null);
  const discret = (texte, faireQuoi, plus) => el("button", { type: "button", class: "invite__discret", texte, onclick: faireQuoi, ...plus });
  const ambre = (texte, faireQuoi, plus) => el("button", { type: "button", class: "invite__ambre", texte, onclick: faireQuoi, "aria-disabled": modele.occupe ? "true" : null, ...plus });
  const verre = (texte, faireQuoi, plus) => el("button", { type: "button", class: "invite__verre", texte, onclick: faireQuoi, ...plus });

  /** Ce qu’on fait après un refus : un bouton, ou un lien. */
  function suiteDuRefus(suite, bar) {
    if (!suite) return null;
    const texte = m.suites[suite];
    if (suite === "carte" && bar) return lien(texte, lienVersLaCarte(bar), { class: "invite__verre", rel: "noopener" });
    if (suite === "cesoir") return lien(texte, "/ce-soir/", { class: "invite__verre" });
    if (suite === "ecrire") return lien(texte, `mailto:${CONTACT}`, { class: "invite__verre" });
    if (suite === "prenom") return null;
    return verre(texte, () => faire.suite(suite));
  }
  const dire = (bar) => (modele.message ? el("div", { class: "invite__message", role: "alert" }, el("p", { texte: modele.message.dit }), suiteDuRefus(modele.message.suite, bar)) : null);

  // ---------- Le rond ----------

  function poserLeRond(bar, match, pris) {
    const bord = bordDe(bar, match);
    const cle = JSON.stringify([bord, modele.langue]);
    if (rond?.cle === cle) return rond.piece;
    const piece = creerUnRond(bord);
    piece.noeud.setAttribute("aria-hidden", "true");
    piece.noeud.dataset.etat = "nuit";
    const amis = Array.from({ length: Math.min(pris ?? 0, 2) }, (_, i) => { const ami = rondDUnAmi(bord.jour); ami.noeud.classList.add(`rond-i--ami${i + 1}`); return ami; });
    table.replaceChildren(...amis.map((ami) => ami.noeud), piece.noeud);
    rond = { cle, piece, amis };
    delete dessin.form;
    delete dessin.languette;
    delete dessin.reponse;
    delete dessin.milieu;
    const teintes = couleurs ??= faire.couleurs(match);
    teintes.then((lues) => { piece.peindre(lues); for (const ami of amis) ami.peindre(lues); }, () => { couleurs = null; });
    return piece;
  }

  const etat = (nom) => { rond.piece.noeud.dataset.etat = nom; };
  // On touche sa place comme on touche une photo : la place montre son QR, le QR prend toute la largeur.
  table.addEventListener("click", (e) => { if (["gardee", "code"].includes(e.target.closest(".rond-i:not(.rond-i--ami)")?.dataset.etat) && modele.page?.code) faire.voirLeCode(); });

  // ---------- Écrire son prénom dessus, et garder le doigt ----------

  function formulaire() {
    const { brouillon, mode } = modele;
    const prenom = el("input", {
      id: "invite-prenom", class: "invite__prenom", type: "text", name: "prenom", value: brouillon.prenom, readonly: Boolean(modele.ecran.pseudo), maxlength: 20, autocomplete: "given-name", autocapitalize: "words",
      autocorrect: "off", spellcheck: "false", enterkeyhint: "done", required: true, "aria-describedby": "invite-vu",
    });
    const age = el("input", { id: "invite-age", type: "checkbox", name: "age", checked: brouillon.age, required: true });
    const doigt = el("button", { id: "invite-doigt", type: "button", class: "invite__doigt", "aria-label": m.geste.bouton, "aria-describedby": "invite-promesse" }, el("span", { texte: m.geste.bouton }));
    const form = el("form", { class: "invite__form", novalidate: true },
      el("label", { class: "invite__label", for: "invite-prenom", texte: m.formulaire.prenom }), prenom,
      el("label", { class: "invite__age", for: "invite-age" }, age, el("span", { texte: m.formulaire.age })),
      mode === "tenir" ? doigt : enLigne() ? ambre(m.geste.bouton, () => form.garderAuBouton(), { id: "invite-garder" }) : null);

    const relire = () => {
      Object.assign(brouillon, { prenom: prenom.value, age: age.checked });
      const nom = prenom.value.trim();
      regler(noeud, { "--n": Math.max(7, nom.length) });
      rond.piece.remplir(el("span", { class: "rond__nom", texte: nom }));
      // Une seule chose allumée à la fois, la prochaine à faire : le prénom, puis la case, puis le rond.
      const prochain = !nom ? "prenom" : age.checked ? "garder" : "age";
      noeud.dataset.prochain = prochain;
      noeud.classList.toggle("est-pret", prochain === "garder");
    };
    const manque = () => (prenom.value.trim() ? (age.checked ? null : [age, m.formulaire.manqueAge]) : [prenom, m.formulaire.manquePrenom]);
    const reclamer = () => {
      const [champ, dit] = manque();
      faire.dire(dit);
      champ.focus();
    };
    const garder = () => faire.garder({ prenom: prenom.value.trim() });
    prenom.addEventListener("input", relire);
    // Le clavier prend la moitié de l’écran : le rond monte, et le prénom, la case et le geste restent sous les yeux.
    let monter = 0;
    prenom.addEventListener("focus", () => {
      noeud.classList.add("est-ecrit");
      monter = setTimeout(() => scrollTo({ top: scrollY + (enLigne() ? form : rond.piece.noeud).getBoundingClientRect().top - 10, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }), 280);
    });
    // La place faite sous le rond reste jusqu’à l’écran d’après : la retirer ici ferait sauter la page sous le doigt qui coche la case.
    prenom.addEventListener("blur", () => clearTimeout(monter));
    age.addEventListener("change", () => { relire(); faire.dire(null); });
    prenom.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); prenom.blur(); } });
    form.addEventListener("submit", (e) => e.preventDefault());
    form.garderAuBouton = () => { if (manque()) reclamer(); else { rond.piece.lumiere(1); garder(); } };

    if (mode === "tenir") {
      const ou = () => { const [r, d] = [rond.piece.noeud, doigt].map((n) => n.getBoundingClientRect()); return [(d.left + d.width / 2 - r.left) / r.width, (d.top + d.height / 2 - r.top) / r.height]; };
      let depuis = [0.5, 0.73];
      tenir(doigt, {
        pret: () => { depuis = ou(); return !manque(); },
        surLumiere: (part) => { regler(noeud, { "--part": part.toFixed(3) }); rond.piece.lumiere(part, ...depuis); noeud.classList.toggle("est-tenu", part > 0); },
        surFin: () => { noeud.classList.remove("est-tenu"); garder(); },
        surLache: (bref) => { noeud.classList.remove("est-tenu"); revenirAuNoir(); faire.lache(bref); },
        surManque: reclamer,
      });
    }
    requestAnimationFrame(relire);
    return form;
  }

  /** Texte agrandi, écran étroit : le formulaire s’écrit sous les mots, plus sur le rond (invite.css). */
  const enLigne = () => getComputedStyle(formes()).aspectRatio === "auto";

  /** Lâché : la lumière rentre dans le doigt, en trois dixièmes de seconde. */
  function revenirAuNoir() {
    const piece = rond.piece.noeud;
    piece.classList.add("revient");
    regler(noeud, { "--part": 0 });
    regler(piece, { "--part": 0 });
    setTimeout(() => piece.classList.remove("revient"), 320);
  }

  function ecranInvitation() {
    const { ecran, mode, message, navigateur, occupe, panneau } = modele;
    const { bar, match } = ecran.invitation;
    const complet = ecran.nom === "complet";
    const quand = m.invitation.quand(majuscule(jourDe(modele.langue, match.startAt, modele.maintenant)), heureSure(match) ? heureDe(match.startAt) : null);
    const chez = () => ligne(complet ? m.complet.seul(auBar(modele.langue, bar.name)) : m.invitation.chez, "invite__chez");
    partie("tete", faits, [ecran.nom, ecran.invitation, modele.langue, quand, navigateur, enLigne()], () => [
      enLigne() ? null : chez(),
      ligne(nomDuMatch(match), "fort"),
      ligne(`${quand} · ${bar.name}`),
      enLigne() ? null : carte(bar),
      ligne(m.invitation.sansRien, "invite__gratuit"),
      navigateur ? el("li", { class: "invite__ailleurs" }, el("span", { texte: `${m.ailleurs.conseil(navigateur.nom)} ` }),
        navigateur.lien ? lien(m.ailleurs.ouvrir, navigateur.lien) : el("span", { texte: m.ailleurs.menu })) : null,
    ]);
    poserLeRond(bar, match, ecran.invitation.taken);
    etat(occupe ? "attente" : "nuit");
    partie("form", formes(), [modele.langue, mode, ecran.nom, ecran.pseudo, enLigne()], formulaire);
    formes().toggleAttribute("inert", Boolean(occupe));
    partie("redit", redit, [], () => []);
    partie("languette", languettes(), [], () => []);
    // Au texte agrandi, la réponse vient juste sous le bouton, pas après le dessin.
    partie("reponse", poche("invite__reponse"), [enLigne() && !occupe, message], () => (enLigne() && !occupe ? dire(bar) : null));

    const limite = ecran.invitation.keptUntil && heureSure(match) ? m.invitation.attend(heureDe(ecran.invitation.keptUntil)) : null;
    // Il est connu ici sans avoir de place : « Effacer mes données » pose sa question sur cet écran aussi.
    partie("sous", sous, ["invitation", modele.langue, mode, occupe, message, panneau, complet && modele.brouillon.combien, limite, enLigne()], () => (panneau ? panneaux[panneau](null) : [
      complet ? combien(ecran.max) : null,
      mode === "bouton" && !occupe && !enLigne() ? ambre(m.geste.bouton, () => formes().firstElementChild.garderAuBouton(), { id: "invite-garder" }) : null,
      occupe ? el("p", { class: "invite__geste", role: "status", texte: m.geste.attente }) : enLigne() ? null : dire(bar),
      enLigne() ? el("ul", { class: "invite__faits invite__faits--bas", role: "list" }, chez(), carte(bar)) : null,
      el("p", { class: "invite__promesse", id: "invite-promesse" }, el("b", { texte: m.invitation.gratuit }), limite ? ` ${limite}` : ""),
      el("p", { class: "invite__petit", id: "invite-vu", texte: m.formulaire.vu }),
      ecran.ailleurs?.length ? aussi(ecran.ailleurs[0].barMatch) : null,
    ]));
    // Le nom de celui qui invite se lit sur la page, jamais dans l’onglet : lui, l’historique le garde et l’écran partagé le montre.
    return complet ? { titre: m.complet.titre } : { titre: m.invitation.titre(ecran.invitation.host?.pseudo), onglet: m.invitation.titre() };
  }

  /** Il a une autre place à venir, gardée depuis un autre lien : elle est à un appui. */
  const aussi = ({ bar, match }) => el("p", { class: "invite__aussi" }, el("span", { texte: m.invitation.ailleurs(jourDe(modele.langue, match.startAt, modele.maintenant), auBar(modele.langue, bar.name)) }),
    discret(m.suites.voir, () => faire.suite("voir"), { id: "invite-voir" }));

  /** Qui a gardé sa place dans un autre navigateur retrouve ici une invitation toute neuve : la réponse tient dans la page. */
  const perdue = () => el("details", { class: "invite__perdue" }, el("summary", { texte: m.invitation.perdue }), el("p", { texte: m.invitation.retrouver }),
    el("p", null, m.invitation.ecrire[0], lien(CONTACT, `mailto:${CONTACT}`), m.invitation.ecrire[1]));

  /** À combien on vient, quand on garde une place à soi : de un à quatre. */
  const combien = (max) => el("fieldset", { class: "invite__combien" }, el("legend", { texte: m.complet.combien }),
    ...Array.from({ length: max }, (_, i) => el("label", null, el("input", { type: "radio", name: "combien", value: i + 1, checked: modele.brouillon.combien === i + 1, onchange: () => { modele.brouillon.combien = i + 1; } }), el("span", { texte: i + 1 }))));

  const poche = (classe) => table.querySelector(`.${classe}`) ?? table.appendChild(el("div", { class: classe }));
  const formes = () => poche("invite__formes");
  const languettes = () => poche("invite__languettes");

  // ---------- La place est la sienne ----------

  /** L’heure du milieu : quand arriver. Celle de la table, ou celle qu’il a dite en prévenant ; jamais la limite, l’étiquette la dit. */
  function rendezVous(place) {
    const { match } = place.barMatch;
    if (place.lateUntil) return [m.gardee.retard, heureDe(place.lateUntil)];
    if (!heureSure(match)) return [m.gardee.jourDit, majuscule(jourDe(modele.langue, match.startAt, modele.maintenant))];
    const vers = Date.parse(place.arrivalTime ?? NaN) || Date.parse(match.startAt) - AVANT_LE_MATCH;
    return [vers < Date.parse(match.startAt) ? m.gardee.avant : m.gardee.vers, heureDe(vers)];
  }

  function milieuGarde(place) {
    const [quand, heure] = rendezVous(place);
    const etiquette = heureSure(place.barMatch.match) ? m.gardee.etiquetteJusqua(heureDe(place.keptUntil), place.partySize) : m.gardee.etiquetteSansHeure(place.partySize);
    return [
      el("p", { class: `rond__heure${heure.length > 6 ? " rond__heure--jour" : ""}` }, el("span", { texte: quand }), el("b", { texte: heure })),
      el("p", { class: "rond__etiquette" }, el("b", { texte: m.gardee.etiquette(place.partySize) }), el("span", { texte: etiquette })),
    ];
  }

  function languetteDuCode(code, grande) {
    return el("p", { class: `languette${grande ? " languette--grande" : ""}` }, el("b", { "aria-hidden": "true", texte: codeEnDeux(code) }),
      el("span", { class: "visuellement-cache", texte: `${m.porte.chiffres(code)}.` }), el("span", { "aria-hidden": grande ? null : "true", texte: (grande ? m.porte : m.gardee).languette }));
  }

  const autresDe = (tablee) => (tablee?.members ?? []).filter((membre) => !membre.you).map((membre) => membre.pseudo);

  function ecranGarde() {
    const { ecran: { place, moment }, page, panneau, langue, horsLigne, maintenant, navigateur, fragile } = modele;
    const { bar, match } = place.barMatch;
    // Il vient de garder sa place : la page le lui dit d’abord, même une heure avant le match ; son QR est à un appui.
    // Sans code encore lu, rien à montrer à la porte : la page dit ce qui suffit au comptoir.
    const alaPorte = Boolean(page.code) && (modele.codeVu || (moment !== "avant" && !modele.toutJusteGardee));
    const pseudo = page.user.username;
    const autres = autresDe(place.tablee);
    const hote = place.tablee?.role === "MEMBER" ? place.tablee.hostPseudo : null;
    const reste = Math.ceil((Date.parse(match.startAt) - maintenant) / MINUTE);
    const garde = heureSure(match) ? m.porte.gardee(heureDe(place.keptUntil)) : null;
    const compte = !heureSure(match) ? m.invitation.sansHeure : reste <= 0 ? m.porte.commence
      : reste <= 60 ? m.porte.dans(reste) : m.porte.coup(jourDe(langue, match.startAt, maintenant), heureDe(match.startAt));

    // À la porte, on sait où l’on est : le code monte, l’adresse et la table passent dessous.
    const voisins = autres.filter((nom) => nom !== hote);
    const table = hote ? m.gardee.table(hote, voisins.slice(0, 2), voisins.length - 2) : autres.length ? m.gardee.avec(autres.slice(0, 2), autres.length - 2) : null;
    const ou = () => [barEtAdresse(bar), ligne(table, "doux")];
    const nom = () => ligne(m.gardee.pourLeBar(pseudo));
    // Au texte agrandi, le QR d’abord : ce qui n’est pas lui passe dessous.
    const court = alaPorte && enLigne();
    partie("tete", faits, [place, moment, alaPorte, langue, horsLigne, pseudo, court], () => [
      alaPorte ? (moment === "depassee" ? ligne(m.porte.depassee(heureDe(place.keptUntil))) : court ? null : ligne(garde)) : ou(),
      court ? null : nom(), ligne(horsLigne && page.code ? m.porte.horsLigne : null, "invite__reseau"),
    ]);
    const piece = poserLeRond(bar, match, autres.length);
    // Le code pas encore lu (la réponse s’est perdue juste après le oui) : le rond montre la place, et la page relit.
    const qr = alaPorte ? qrDuCode(page.code, m.porte.qr) : null;
    etat(qr ? "code" : "gardee");
    piece.noeud.classList.toggle("en-grand", Boolean(qr) && modele.enGrand);
    partie("form", formes(), [], () => []);
    partie("reponse", poche("invite__reponse"), [], () => []);
    const milieu = JSON.stringify([place, alaPorte, page.code, langue]);
    if (dessin.milieu !== milieu) {
      dessin.milieu = milieu;
      piece.remplir(...(qr ? [qr] : milieuGarde(place)));
    }
    partie("languette", languettes(), [page.code, alaPorte, langue], () => (page.code ? languetteDuCode(page.code, alaPorte) : null));
    const [quand, heure] = rendezVous(place);
    partie("redit", redit, [place, langue, quand, heure, pseudo], () => [
      el("p", { texte: `${m.gardee.etiquette(place.partySize)}, ${heureSure(match) ? m.gardee.etiquetteJusqua(heureDe(place.keptUntil), place.partySize) : m.gardee.etiquetteSansHeure(place.partySize)}.` }),
      el("p", { texte: `${quand} ${heure}.` }),
    ]);

    const retard = retardPossible(place, maintenant);
    const inviter = place.tablee?.role === "HOST" && place.tablee.open > 0 && maintenant < Date.parse(match.startAt);
    const revenir = fragile ? m.gardee.oublie(place.passNumber) : m.gardee.revenir(navigateur?.nom, place.passNumber);
    partie("sous", sous, ["gardee", place, page.code, langue, panneau, modele.message, modele.occupe, alaPorte, retard, inviter, modele.pourLAppli, modele.lienAEnvoyer, revenir, court], () => {
      if (panneau) return panneaux[panneau](place);
      return [
        dire(bar),
        inviter ? verre(m.gardee.inviter, faire.inviter, { id: "invite-inviter" }) : null,
        modele.lienAEnvoyer ? el("p", { class: "invite__adresse", texte: modele.lienAEnvoyer }) : null,
        modele.pourLAppli ? verre(m.ailleurs.appli, faire.emporter, { id: "invite-appli", "aria-disabled": modele.occupe ? "true" : null }) : null,
        el("ul", { class: "invite__conseils", role: "list" },
          el("li", { class: "fort", texte: page.code ? m.gardee.capture : m.gardee.sansCode(place.passNumber) }),
          alaPorte && !fragile ? null : el("li", { texte: revenir })),
        el("div", { class: "invite__gestes" },
          alaPorte || !page.code ? null : discret(m.gardee.voirLeCode, faire.voirLeCode, { id: "invite-code" }),
          retard ? discret(m.retard.bouton, () => faire.panneau("retard"), { id: "invite-retard" }) : null,
          moment === "depassee" ? null : discret(m.rendre.bouton, () => faire.panneau("rendre"), { id: "invite-rendre" })),
        alaPorte ? el("ul", { class: "invite__faits invite__faits--bas", role: "list" }, court ? nom() : null, ligne(place.passNumber && !fragile ? m.gardee.numero(place.passNumber) : null), ...ou()) : null,
      ];
    });
    return { titre: alaPorte ? m.porte.titre : m.gardee.titre, sur: compte };
  }

  // ---------- Le bar l’a vu arriver ----------

  function ecranTampon() {
    const { ecran, langue, panneau } = modele;
    const { mat } = ecran;
    const dedans = ecran.nom === "entree";
    const { bar, match } = mat;
    const [au, arrivee] = [auBar(langue, bar.name), heureDe(mat.createdAt)];
    const fin = effaceLe(modele.page);
    const avec = (mat.band ?? []).filter((nom) => nom !== modele.page?.user.username);
    partie("tete", faits, [mat, dedans, langue, fin], () => [
      ligne(m.entree.ligne(arrivee, au)),
      ligne(match ? nomDuMatch(match) : null, "fort"),
      ligne(dedans ? null : majuscule(dateDe(langue, match?.startAt ?? mat.createdAt)), "doux"),
      ligne(avec.length ? m.gardee.avec(avec.slice(0, 3), avec.length - 3) : null, "doux"),
    ]);
    const piece = poserLeRond(bar, match ?? { startAt: mat.createdAt, sansHeure: true }, 0);
    partie("form", formes(), [], () => []);
    partie("languette", languettes(), [], () => []);
    if (dessin.milieu !== JSON.stringify(["tampon", mat])) {
      const vient = Boolean(dessin.milieu) && dedans;
      dessin.milieu = JSON.stringify(["tampon", mat]);
      const marque = piece.tamponner(m.entree.tampon, arrivee);
      if (vient) marque.classList.add("tombe");
    }
    etat("tampon");
    partie("redit", redit, [mat, langue], () => [el("p", { texte: m.entree.tamponDit(arrivee) })]);
    partie("sous", sous, ["tampon", dedans, langue, panneau, modele.message, modele.occupe, fin, modele.brouillon.email], () => {
      if (panneau) return panneaux[panneau](null);
      const garder = (dedans ? verre : ambre)(m.garder.bouton, () => faire.panneau("email"), { id: "invite-garder-sous-bock" });
      return [
        dire(bar),
        el("p", { class: "invite__promesse" }, dedans ? m.entree.aToi : "", fin && dedans ? el("br") : null, fin ? m.souvenir.efface(dateDe(langue, fin, { semaine: false })) : null),
        garder,
      ];
    });
    return { titre: dedans ? m.entree.titre : m.souvenir.titre };
  }

  // ---------- Ce qui s’est passé sans lui, et ce qui est parti ailleurs ----------

  function ecranFini() {
    const { ecran: { nom, place }, langue } = modele;
    const { bar, match } = place.barMatch;
    const jusqua = heureDe(place.releasedAt ?? place.keptUntil);
    const annulee = nom === "annulee";
    partie("tete", faits, [nom, place, langue], () => [
      ligne(annulee ? m.annulee.corps : m.rendue.corps),
      ligne(nomDuMatch(match), "fort"),
      annulee ? null : ligne(bar.name),
      annulee ? null : carte(bar),
    ]);
    const piece = poserLeRond(bar, match, 0);
    partie("form", formes(), [], () => []);
    partie("languette", languettes(), [], () => []);
    partie("redit", redit, [], () => []);
    dessin.milieu = nom;
    const [quand, heure] = annulee ? [m.annulee.milieu, null] : [m.rendue.milieu, jusqua];
    piece.remplir(el("p", { class: "rond__heure" }, el("span", { texte: quand }), heure ? el("b", { texte: heure }) : null));
    etat("eteinte");
    partie("sous", sous, [nom, langue, modele.panneau, modele.message, modele.occupe], () => (modele.panneau ? panneaux[modele.panneau](place) : [
      dire(bar),
      annulee ? lien(m.suites.cesoir, "/ce-soir/", { class: "invite__ambre" }) : lien(m.carte, lienVersLaCarte(bar), { class: "invite__ambre", rel: "noopener" }),
    ]));
    return { titre: annulee ? m.annulee.titre(bar.name) : m.rendue.titre };
  }

  function ecranParti() {
    const { ecran: { vers, soirees }, langue } = modele;
    const [dit, suite] = m.partie[vers];
    const soiree = soirees[0];
    partie("tete", faits, [vers, soirees, langue], () => [
      ligne(suite),
      ...soirees.map((s) => ligne([s.bar.name, s.match?.startAt ? dateDe(langue, s.match.startAt) : null, s.passNumber ? `n°\u00a0${s.passNumber}` : null].filter(Boolean).join(" · "), "doux")),
    ]);
    if (soiree?.match?.startAt) {
      const piece = poserLeRond(soiree.bar, soiree.match, 0);
      dessin.milieu = vers;
      if (soiree.arrivedAt) { piece.tamponner(m.entree.tampon, heureDe(soiree.arrivedAt)); etat("tampon"); } else { piece.remplir(); etat("gardee"); }
    } else { table.replaceChildren(); rond = null; }
    partie("form", formes(), [], () => []);
    partie("languette", languettes(), [], () => []);
    partie("redit", redit, [], () => []);
    partie("sous", sous, [vers, langue], () => (vers === "ferme" ? lien(m.suites.ecrire, `mailto:${CONTACT}`, { class: "invite__verre" }) : lien(m.suites.cesoir, "/ce-soir/", { class: "invite__verre" })));
    return { titre: dit };
  }

  /** Le lien n’a plus rien à montrer, mais ce navigateur retient encore quelqu’un : la page finit la phrase, et laisse tout effacer. */
  function ecranFin() {
    const { ecran, langue, panneau } = modele;
    const [dit, suite] = ecran.dit ? [ecran.dit, null] : m.fin[ecran.etat];
    table.replaceChildren();
    rond = null;
    partie("tete", faits, ["fin", ecran, langue], () => ligne(suite));
    partie("redit", redit, [], () => []);
    partie("sous", sous, ["fin", langue, panneau, modele.message, modele.occupe], () => (panneau ? panneaux[panneau](null)
      : [ecran.dit ? null : dire(null), lien(m.suites.cesoir, "/ce-soir/", { class: "invite__verre" })]));
    return { titre: dit };
  }

  // ---------- Les questions, posées à la place des boutons ----------

  const question = (texte, ...reste) => el("section", { class: "invite__question" }, el("h2", { id: "invite-question", tabindex: "-1", texte }), ...reste);
  const deuxBoutons = (oui, faireOui, non) => el("div", { class: "invite__deux" }, ambre(oui, faireOui, { id: "invite-oui", class: "invite__creme" }), verre(non, () => faire.panneau(null), { id: "invite-non" }));

  const panneaux = {
    retard: (place) => question(m.retard.titre, dire(null),
      el("div", { class: "invite__minutes" }, ...[10, 20, 30].map((n) => verre(m.retard.minutes(n), () => faire.retard(place, n)))),
      discret(m.annuler, () => faire.panneau(null), { id: "invite-non" })),
    rendre: (place) => {
      const chezUnAmi = place.tablee?.role === "MEMBER";
      const suivis = place.tablee?.role === "HOST" && autresDe(place.tablee).length > 0;
      const corps = chezUnAmi ? m.rendre.corpsTable : suivis ? m.rendre.corpsHote : m.rendre.corps;
      return question(m.rendre.titre, el("p", { texte: corps }), dire(null), deuxBoutons(m.rendre.oui, () => faire.rendre(place), m.rendre.non));
    },
    effacer: () => question(m.effacer.titre, el("p", { texte: modele.page?.places.some((p) => p.state === "HELD") ? m.effacer.corpsPlace : m.effacer.corps }), dire(null), deuxBoutons(m.effacer.oui, faire.effacer, m.effacer.non)),
    email: () => {
      const champ = el("input", { id: "invite-email", class: "invite__champ", type: "email", name: "email", inputmode: "email", autocomplete: "email", autocapitalize: "none", spellcheck: "false", required: true, value: modele.brouillon.email });
      const form = el("form", { novalidate: true, onsubmit: (e) => { e.preventDefault(); modele.brouillon.email = champ.value.trim(); if (champ.validity.valid && champ.value.trim()) faire.demanderLeCode(champ.value.trim()); else { faire.dire(m.garder.manqueEmail); champ.focus(); } } },
        el("label", { for: "invite-email", texte: m.garder.email }), champ, dire(null),
        el("button", { type: "submit", class: "invite__ambre", texte: m.garder.envoyer, "aria-disabled": modele.occupe ? "true" : null }));
      return question(m.garder.titre, el("p", { texte: m.garder.pourquoi }), form, discret(m.annuler, () => faire.panneau(null), { id: "invite-non" }));
    },
    code: () => {
      const champ = el("input", { id: "invite-chiffres", class: "invite__champ invite__champ--code", type: "text", name: "code", inputmode: "numeric", autocomplete: "one-time-code", maxlength: 9, required: true });
      const form = el("form", { novalidate: true, onsubmit: (e) => { e.preventDefault(); const code = champ.value.replace(/\D/g, ""); if (code.length === 6) faire.verifier(code); else { faire.dire(m.garder.manqueCode); champ.focus(); } } },
        el("label", { for: "invite-chiffres", texte: m.garder.code }), champ, dire(null),
        el("button", { type: "submit", class: "invite__ambre", texte: m.garder.valider, "aria-disabled": modele.occupe ? "true" : null }));
      return question(m.garder.titre, el("p", { texte: m.garder.parti(modele.brouillon.email) }), form,
        el("div", { class: "invite__gestes" }, discret(m.garder.renvoyer, () => faire.demanderLeCode(modele.brouillon.email)), discret(m.garder.changer, () => faire.panneau("email"))));
    },
  };

  // ---------- Le bas : ce qu’on garde de lui, comment l’effacer, la langue ----------

  function dessinerLePied() {
    const { page, langue, ecran, pourLAppli } = modele;
    const suivi = Boolean(page) && ecran.nom !== "partie";
    const nouveau = !suivi && ["invitation", "complet"].includes(ecran.nom);
    const fin = suivi ? effaceLe(page) : null;
    // Au texte agrandi, à côté du logo, elle repousserait l’invitation : elle descend tout en bas.
    const enBas = nouveau && enLigne();
    cest.textContent = nouveau && !enBas ? m.invitation.cest : "";
    partie("pied", pied, [langue, suivi, fin, nouveau, pourLAppli, enBas], () => [
      enBas ? el("p", { texte: `Baromatch. ${m.invitation.cest}` }) : null,
      nouveau ? perdue() : null,
      pourLAppli ? lien(m.ailleurs.gratuite, pourLAppli, { class: "invite__discret", id: "invite-store", rel: "noopener" }) : null,
      fin ? el("p", { texte: m.effacer.quand(dateDe(langue, fin, { semaine: false })) }) : null,
      el("div", { class: "invite__gestes" },
        suivi ? discret(m.effacer.bouton, () => faire.panneau("effacer"), { id: "invite-effacer" }) : null,
        suivi ? discret(m.effacer.copie, faire.copie, { id: "invite-copie" }) : null,
        lien(m.confidentialite, "/confidentialite.html#sans-compte", { class: "invite__discret", hreflang: "fr" }),
        lien(m.regles, "/cgu.html", { class: "invite__discret", hreflang: "fr" }),
        lien(m.mentions, "/mentions-legales.html", { class: "invite__discret", hreflang: "fr" }),
        discret(motsEn(langue === "fr" ? "en" : "fr").langue, () => faire.langue(langue === "fr" ? "en" : "fr"), { id: "invite-langue", lang: langue === "fr" ? "en" : "fr" })),
    ]);
  }

  /** Tout est effacé : la page le dit, et n’a plus rien d’autre à montrer. */
  function ecranEfface() {
    const [dit, suite] = m.effacer.fait;
    table.replaceChildren();
    rond = null;
    dessin = {};
    partie("tete", faits, [modele.langue], () => ligne(suite));
    partie("redit", redit, [], () => []);
    partie("sous", sous, ["efface", modele.langue], () => lien(m.suites.cesoir, "/ce-soir/", { class: "invite__verre" }));
    return { titre: dit };
  }

  const ECRANS = { invitation: ecranInvitation, complet: ecranInvitation, gardee: ecranGarde, entree: ecranTampon, souvenir: ecranTampon, rendue: ecranFini, annulee: ecranFini, partie: ecranParti, fin: ecranFin, efface: ecranEfface };

  return {
    noeud,
    montrer(suivant, { geste = false } = {}) {
      const avant = modele;
      modele = suivant;
      m = motsEn(modele.langue);
      noeud.lang = modele.langue;
      noeud.dataset.ecran = modele.ecran.nom;
      noeud.dataset.heure = lumiereDe(modele.ecran, modele.maintenant);
      if (modele.ecran.nom !== "invitation" && modele.ecran.nom !== "complet") { regler(noeud, { "--part": 0 }); noeud.classList.remove("est-ecrit"); }
      const { titre: texte, onglet = texte, sur: dessus = "" } = ECRANS[modele.ecran.nom]();
      // Le bar a dit non : la lumière rentre dans le doigt, et le prénom se relit sur le noir.
      if (avant?.occupe && !modele.occupe && rond && ["invitation", "complet"].includes(modele.ecran.nom)) revenirAuNoir();
      // Le code pend sous le rond : la table lui fait sa place (une classe, pour que même un vieux navigateur la fasse).
      const code = table.querySelector(".languette");
      table.classList.toggle("a-code", Boolean(code));
      table.classList.toggle("a-grand-code", Boolean(code?.classList.contains("languette--grande")));
      table.classList.toggle("a-grand-qr", Boolean(table.querySelector(".en-grand")));
      const change = titre.textContent !== texte;
      if (change) titre.textContent = texte;
      if (sur.textContent !== dessus) sur.textContent = dessus;
      sur.hidden = !dessus;
      document.title = `${onglet.replace(/\.$/, "")} — Baromatch`;
      dessinerLePied();
      // Après un geste, la page change sous le doigt : le titre prend le regard et la voix. Seule, elle le dit sans rien déplacer.
      if (modele.panneau && modele.panneau !== avant?.panneau) {
        // On appuie souvent deux fois : la question arrive sous le doigt, et le second appui ne doit pas y répondre.
        const neuve = sous.querySelector(".invite__question");
        neuve.classList.add("est-neuve");
        setTimeout(() => neuve.classList.remove("est-neuve"), REPIT_MS);
        sous.querySelector("#invite-email, #invite-chiffres, #invite-question")?.focus();
      }
      else if (geste && change) titre.focus();
      else if (change && avant) annonce.textContent = `${texte} ${faits.firstElementChild?.textContent ?? ""}`;
    },
  };
}
