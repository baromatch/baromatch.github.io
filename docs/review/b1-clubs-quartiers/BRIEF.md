# Le brief de la mission B1 : les pages des clubs et des quartiers

Recopié du brief de la mission, mot pour mot, sauf ce que ce dépôt public ne publie pas :
- les renvois au dépôt privé où vit l’appli (son nom, ses branches, ses chemins et ses documents, les identifiants de
  commit, le signe de section, deux mots de la liste du test) : chacun est remplacé par un mot entre crochets
  (`tests/documents-publics.spec.mjs` les refuse) ;
- les détails de fonctionnement de la première phrase (qui a lancé la mission, depuis quel compte, le réglage de la
  session, la valeur d’un point), retirés le 15 décembre sur décision du maestro adjoint.

Le brief entier reste dans la session de la mission, chez le maestro.

---

You are the chief of mission B1 « Site : pages des clubs et des quartiers » for Baromatch. Budget: 3 points; stop at 4.5.

**Deputy.**
- Repo `baromatch/baromatch.github.io` (the site, baromatch.fr), your branch `claude/b1-clubs-quartiers`, started from `main` at [le commit du 14 déc.] (14 Dec, the « Pages des matchs » robot's 15 h 53 update). Your PR is a draft to `main`. The robot « Pages des matchs » runs on each push to `main` that touches `generateur/**`: you never push to `main` and never run the robot; before you write « prête », merge `main` into your branch (never rebase, never force push) and rerun the checks.
- Your rules and skills live in the app's repo. First, attach [le dépôt privé] with `add_repo` (read access), clone it as the tool says, then call `register_repo_root` so its [instructions] and skills (`baromatch-site` and the others named below) load. Read there [les instructions], the golden rules of [les règles des missions], [la vision] and [le cahier des charges, sections 3 à 5]. [Le document « Devenir la référence »] is only on branch [une branche du maestro]: [la commande qui le lit]. Never push to that repo.
- First commit: this whole brief, verbatim, in [ce fichier] (the site's review folder); then keep [l’état de la mission, à côté] ([cahier des charges, sections 3 à 5]), its « Reprendre ici » line always true.
- The site's checks are its own (`.github/workflows/` and `tests/` of the site; Playwright with the preinstalled Chromium, never `playwright install`).
- B2 works on the same repo at the same time (branch `claude/b2-demande-au-bar`): it owns `generateur/gabarits.mjs`, `pour-les-bars.*` and its new page; if you need a change in one of its files, write it in your ETAT, never edit it.
- Never send a message to another session and never create one: the deputy and the main account's maestro read your PR, your ETAT and your final answer. What the owner must decide goes in plain French under « Pour le propriétaire » in the PR.

**Rules for every B mission (English, part of each brief).** Read first: [les instructions], the golden rules of [les règles des missions], [la vision], the named [sections] of [« Devenir la référence »], the named skills. [Fini] means: a draft PR whose first line is « prête #N — fusionnable : oui », its checks green (touched suites three times in a row), one cold critique (`critique`; `critique-confiance` if personal data or a bar's data is touched), and a five-line report in the PR and in the final answer. Never: merge, mark ready, push to `main` or the release, [mettre en ligne], publish outside GitHub, spend money, invent a number, name a competitor, show a crest or a broadcaster logo, push to drink, target minors. Any new personal data follows the RGPD rules of [les instructions] in the same PR. Stops: 150 % of the budget; « ARRÊT QUOTA » at 0.95 of the weekly quota (the session's `rate_limit_event`); three failing rounds on the same check. Commits end with « Vérifié : … » and the `Claude-Session:` line only (no model name, no `Co-Authored-By`). No new session: past 400,000 tokens, finish the step, write « Reprendre ici » in the ETAT, report.

**Your mission.**
- **B1 — Site: the club and neighbourhood pages** (3 points; repo `baromatch/baromatch.github.io`, branch `claude/b1-clubs-quartiers`, PR to `main`; skill `baromatch-site`; DEVENIR [sections] 1.5 and 3.1). Generate one page per club of the competitions the site already covers (« Où regarder [club] à Paris » : its next matches from the generator's data, the partner bars showing them when there are some, otherwise « Propose ton bar » and Préviens-moi), and one page per Paris arrondissement (its partner bars and the week's matches; when empty, an honest invitation). Only true data; a club is its two colours, never a crest; sitemap and `llms.txt` updated; Lighthouse kept. Owns new generator files, `generateur/pages.mjs`, `generateur/plan.mjs`, `sitemap.xml`; never edits `generateur/gabarits.mjs` (B2's) nor the form's backend.
