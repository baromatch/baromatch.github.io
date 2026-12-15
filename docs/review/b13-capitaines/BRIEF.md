# B13 (2) — the brief, without what is internal to the app

This repository is public, and GitHub Pages serves every file in it: no file may say anything internal to the app
(where its code lives, its branches, its documents, its sessions; `tests/documents-publics.spec.mjs` refuses them). The
brief came as a message from the maestro's deputy; this file keeps its substance, every such reference removed, as
B13's brief does: the mission, its rules and its budget in points. Nothing else is changed: the wording below is the
brief's own.

**Launch.** Tue 15 Dec 2026, about 13 h 30 (Paris). This is « B13 (2) », the second site PR of mission B13, in
`baromatch/baromatch.github.io`. Branch `claude/b13-capitaines`, made from the tip of `claude/b13-confidentialite-demandes`
(#68). Push only there. Never merge, never take the PR out of draft, never push to `main`, never publish anything
outside GitHub, never write to a real person, never dispatch a workflow.

**Read first**, on the branch: B13's brief, in the review folder `b13-confidentialite-demandes` (the mission's rules:
budget, stops, checks, what a public brief may say), and its mission state beside it, above all « La suite préparée ». The agents (`redacteur`,
`critique-confiance`), the skill `baromatch-site` and the project rules live with the app.

**First commit**: this brief, in its public version, and the mission state beside it. Then a draft PR to `main`, first line
« prête #N — fusionnable : non (en cours) ». It shows #68's lines until #68 is merged: say so in its first paragraph.
The main maestro merges #68 first, then this PR.

**B13's four questions**, decided by the deputy under the owner's carte blanche (15 Dec, 09:30):
1. Keep the correction « puis est effacé une à deux heures plus tard si tu ne l'as pas donné » (already in #68).
2. The bar sign-up part is completed in the PR of the bar sign-up form, before sign-up opens; not in this one.
3. Add « ou son quartier » now, in this PR, since it is the page's next change: « Combien de temps » says « le nom du
   bar et sa rue ou son quartier », as the section and the server say. Pin it in
   `tests/confidentialite-demandes.spec.mjs`.
4. Keep the sign-up line under its own title (already in #68).

**The work**, as « La suite préparée » says:

(h) In `confidentialite.html`, a part « Les capitaines et les associations que nous contactons », modelled on « Les bars
que nous contactons »: what we keep (the captain applications sent by e-mail to contact@baromatch.fr, and the private
list of captains: the club and a first name or a pseudonym; the answers of supporters' associations), where it comes
from, why, the legal basis, the durations, how to refuse, the rights, contact@baromatch.fr. The durations, decided: a
captain, while he is one, then 3 months at most; an applicant not chosen, 3 months after our answer; an association, 3
months after the last message; after a refusal, only the association's name and the date, so as never to write to it
again; always sooner on request. A stable anchor. No line about the WhatsApp channel (like the X account, it is only a
link: Baromatch keeps nothing of its followers).

(i) The long version of the captains' call as a French page of the site, online together with (h). Its text was decided
under the owner's delegation (B4's follow-up). Here it is word for word; only its privacy link changes, to (h)'s anchor:

---
Capitaine Baromatch : organise les soirs de match de ton club à Paris

Baromatch est une appli gratuite pour les fans de foot : tu choisis ton match, tu trouves un bar qui le diffuse, tu
gardes ta place, et la soirée reste dans ton album, en sous-bock. L’appli est en test sur iPhone et Android, et arrive
bientôt sur les stores, d’abord à Paris. Il n’y a pas encore de bar sur Baromatch : on cherche les premiers.

On cherche un capitaine par club : le fan qui organise les soirées de match de son groupe.

Ce que fait un capitaine
Aujourd’hui, tu nous dis où ton groupe regarde les matchs à Paris. Si ton bar habituel les diffuse, tu peux lui envoyer
le message qu’on te donne. Tu partages le programme du lundi avec ton groupe, si tu veux. Et tu nous dis ce qui manque.
Quand l’appli ouvre, tu choisis le bar, tu gardes les places de ta bande en un geste, et tu leur envoies le lien.

Ce qu’on ne te demande jamais
Pas d’objectif, pas d’obligation, pas d’argent. Tu arrêtes quand tu veux.

Ce que tu y gagnes
Un échange direct avec le fondateur de Baromatch.

Qui peut être capitaine
Tu as 18 ans ou plus. Tu vis à Paris ou pas loin. Tu suis un club, français ou étranger.

Comment te proposer
Écris à contact@baromatch.fr, avec l’objet « Capitaine – ton club ». Dis-nous seulement :
- ton prénom ou ton pseudo ;
- ton club ;
- « J’ai 18 ans ou plus » ;
- « Je vis à Paris ou pas loin ».
Rien d’autre : ni adresse, ni numéro, ni photo. On te répond.

Tes données
Ton message sert seulement à te répondre et à organiser les capitaines, et tu peux demander qu’on l’efface quand tu
veux, en écrivant à contact@baromatch.fr. On le garde tant que tu es capitaine, puis 3 mois au plus ; si tu n’es pas
retenu, 3 mois après notre réponse. Ensuite, on l’efface. Tout est expliqué dans la page Confidentialité :
https://baromatch.fr/confidentialite.html
---

Follow the site's French page conventions (the head, the footer between the `pied:debut` and `pied:fin` marks,
`sitemap.xml`, the list of pages of the shared tests), tutoiement, no « ! », nothing that pushes to drink, no promise
beyond this text. `redacteur` only fits the words to the page (the substance is decided); the « Capitaine – ton club »
subject stays as written. If anything in this text is false on today's site, stop and write it in « Pour le maestro »
rather than changing a decided promise.

**Then:**
- tests that pin (h)'s sentences and the page: its title, the four things to send, « 18 ans ou plus », the durations,
  the link to (h)'s anchor, no alcohol word, no « ! »;
- captures at 390 px and 1440 px, and with text at 200 %;
- one cold critique, `critique-confiance`, on the diff against #68's head (give it the code, the brief and the rules,
  not the author's conclusions); its fixes, tests first;
- the touched suites and the shared tests, three times in a row;
- the date: « Mise à jour le » and `confidentialite.html`'s lastmod set to today, as B13's ETAT step 1 does, and in
  « Pour le maestro » the date lines to move if the merge falls on another day.

**The PR**: under « Pour le propriétaire », the one gesture, « Avant le lundi 4 janvier, dis oui à la fusion de cette PR
(la partie Confidentialité des capitaines et la page de l'appel) », then the four decisions above, each followed by
« Décidé par le maestro adjoint, par délégation du propriétaire (15 déc.) ». Under « Pour le maestro »: the page's
address and (h)'s anchor, one line each (B4's message to the associations needs them for « [lien de l'appel aux
capitaines] »). First line, at the very end only: « prête #N — fusionnable : oui ». Then the five-line report.

**Settings**: chief on the default model at high effort. Budget 1 point, stop at 1.5. « ARRÊT QUOTA » at 0.95 of the
week. Past 400,000 tokens, finish the step, write « Reprendre ici » and report. Keep command outputs short: counts and
summaries.
