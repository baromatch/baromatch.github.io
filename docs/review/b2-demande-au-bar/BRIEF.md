# B2 — the brief, without what is internal to the app

This repository is public, and GitHub Pages serves every file in it: no file may say anything internal to the app
(where its code lives, its branches, its documents, its server's internals; `tests/documents-publics.spec.mjs` refuses
them). The brief this mission received asked for its whole text in this folder; that text names all of these, so it
stays in the session's launch message, which the maestros hold, and this file keeps its substance, every such
reference removed.
Nothing else is changed: the wording below is the brief's own.

**Launch.** Tue 15 Dec 2026, about 05 h 40 (Paris), by the deputy maestro of the owner's other account, from the main
account's plan for that account (reviewed and corrected for B2 by the Monday maestro, 14 Dec, 15 h 13). Default model,
effort max. Budget: 2.5 points (1 point ≈ 30 $ of the session's cost); stop at 3.75.

**Deputy.**
- Repo `baromatch/baromatch.github.io` (the site, baromatch.fr), branch `claude/b2-demande-au-bar`, started from `main`
  on 14 Dec (the « Pages des matchs » robot's 15 h 53 update). The PR is a draft to `main`. The robot « Pages des
  matchs » runs on each push to `main` that touches the generator: never push to `main` and never run the robot; before
  writing « prête », merge `main` into the branch (never rebase, never force push) and rerun the checks.
- The rules and skills are the app's own: attach them read-only, load the instructions and skills (`baromatch-site`
  and the others named below), read the rules, the golden rules of the missions, the vision, the
  hand-over spec between sessions, the plan « Devenir la référence » (its sections 2.1 to 2.3), and the server contract
  of the main account (version 1 of 14 Dec; its PR is open, not merged, its server not live yet). Never push there.
- First commit: this brief, in this folder; then keep the mission's state in this folder, its « Reprendre ici » line
  always true.
- The site's checks are its own (its workflows and `tests/`; Playwright with the preinstalled Chromium, never
  `playwright install`). The tests never call the real server: they bring their own fake answers.
- B1 works on the same repo at the same time (branch `claude/b1-clubs-quartiers`): it owns new generator files,
  `generateur/pages.mjs`, `generateur/plan.mjs` and `sitemap.xml`; a change needed in one of its files is written in
  the mission's state, never edited.
- Never send a message to another session and never create one: the deputy and the main account's maestro read the
  PR, the mission's state and the final answer. What the owner must decide goes in plain French under « Pour le
  propriétaire » in the PR.

**Rules for every B mission.** Read first the app's rules, the golden rules of the missions, the vision, the named
sections of « Devenir la référence », the named skills. The mission is finished with: a draft PR whose first line is « prête #N —
fusionnable : oui », its checks green (touched suites three times in a row), one cold critique (`critique`;
`critique-confiance` if personal data or a bar's data is touched), and a five-line report in the PR and in the final
answer. Never: merge, mark ready, push to `main` or the release, put anything live, publish outside GitHub, spend
money, invent a number, name a competitor, show a crest or a broadcaster logo, push to drink, target minors. Any new
personal data follows the app's privacy rules in the same PR. Stops: 150 % of the budget; « ARRÊT QUOTA » at 0.95 of
the weekly quota; three failing rounds on the same check. Commits end with « Vérifié : … » and the `Claude-Session:`
line only (no model name, no `Co-Authored-By`). No new session: past 400,000 tokens, finish the step, write « Reprendre
ici » in the mission's state, report.

**The mission.** B2 — Site: « Ajoute ton bar » and the band's request page (2.5 points; plan « Devenir la référence »,
sections 2.1 to 2.3).
- (a) On every match page: « Ton bar diffuse ce match ? Ajoute-le gratuitement », to « Pour les bars ».
- (b) The page a fan sends to his bar (« Une bande veut venir chez toi pour [match] »): Baromatch in twenty seconds,
  then the way to take the request. It is `https://baromatch.fr/d/<code>`, as the main account's server contract
  defines it (the page reads `GET /api/public/bar-requests/:code`, then the bar signs up or uses the existing contact
  form); the contract wins over this brief. Until that server is live, the page still answers well (an unknown or
  unreachable code leads to « Pour les bars » and the existing form); the site stores nothing and tracks no one.
- (c) « Pour les bars » shows the free kit as it exists today.
- No demand numbers until the main account's server totals exist. Owns `generateur/gabarits.mjs`, `pour-les-bars.*`
  and the new page; never edits B1's files.
