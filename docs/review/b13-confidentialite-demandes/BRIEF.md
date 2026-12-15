# B13 — the brief, without what is internal to the app

This repository is public, and GitHub Pages serves every file in it: no file may say anything internal to the app
(where its code lives, its branches, its documents, its server's internals; `tests/documents-publics.spec.mjs` refuses
them). The brief asked for its whole text, word for word, in this folder, « as B2's »; that text names all of these, so
it stays in the session's launch message, which the maestros hold, and this file keeps its substance, every such
reference removed, as B2's does. Unlike B2's branch, no commit of this branch ever held the whole text.
Nothing else is changed: the wording below is the brief's own.

**Launch.** Tue 15 Dec 2026, about 10 h 55 (Paris), by the deputy maestro of the owner's other account, from the main
account's second wave for that account: B10 to B17 together, then B18, B24 and B19 once two server PRs of the main
account are merged (both were merged that morning). That morning the owner asked to launch at once every B mission
still waiting, and gave the deputy carte blanche to decide in his place what this account's missions ask him.

**Deputy lines (setup).**
- Start: the live `main` head of `baromatch/baromatch.github.io` at launch. Draft PR to `main`, opened with the first
  commit. Before « prête », merge `main` into the branch if it moved (never a rebase, never a force push). The site's
  open PRs #66 (B1) and #67 (B2) own their files.
- First commit: this brief, in this folder (the site's review folder, as B2's); then keep the mission's state here
  (log, cost, « Reprendre ici »).
- Setting: the chief runs on the default model at max effort, as the wave asks; each post (`constructeur`, `critique`,
  `verificateur`, …) runs as its agent file says.
- The app's open PRs that the rules do not name, and the wave's other missions launched with this one (B10 to B19 and
  B24): never touch their files either. List every open PR's files at the start and again before « prête » (the app's,
  and the site's too when the site is touched); a need on a file another PR owns goes in the mission's state.
- Send no message to any other session and create no session. What the owner must decide goes in plain French in the
  PR under « Pour le propriétaire », one recommendation per question: the deputy decides in his place (carte blanche)
  and answers.
- The server's retention steps 26 and 27 are merged: their « Policy line to add » is in the app's release. B2's
  sentence: the deputy is deciding B2's Confidentialité question under the owner's carte blanche and will say in a
  message whether its words change and which PR carries them; until then, build on B2's mission state as it stands.

**Rules for every B mission.** Read first: the app's rules, the golden rules of the missions, the vision, the named
sections of « Devenir la référence », the named skills. The mission is finished with: a draft PR whose first line is
« prête #N — fusionnable : oui », its checks green (touched suites three times in a row), one cold critique (`critique`;
`critique-confiance` if personal data or a bar's data is touched), and a five-line report in the PR and in the final
answer. Never: merge, mark ready, push to `main` or the release, put anything live, publish outside GitHub, spend
money, invent a number, name a competitor, show a crest or a broadcaster logo, push to drink, target minors. Any new
personal data follows the app's privacy rules in the same PR. Stops: 150 % of the budget; « ARRÊT QUOTA » at 0.95 of
the weekly quota; three failing rounds on the same check. Commits end with « Vérifié : … » and the `Claude-Session:`
line only (no model name, no `Co-Authored-By`). No new session: past 400,000 tokens, finish the step, write « Reprendre
ici » in the mission's state, report.

**Rules for every wave-2 mission.** The rules above hold word for word, and on top of them: **base**: the app's
release, unless the mission's bullet names the site's repo (this one does); start from the base as it is, merge it into
the branch, never rebase nor force push. **Files**: edit only what the bullet owns; never a file another open PR owns or
touches; list them before the first commit, and write a need there in the mission's state. **Checks before
« prête »**: a test red before and green after for every behaviour change; the site, the touched specs three times; a
changed journey, the `verifier` skill's captures. **Law**: any new personal data with its export, erasure, retention and
privacy documents in the same PR; nothing personal in a log, an error or a push; Loi Evin on every offer; no crest.
**Owner**: nothing to ask unless the bullet says so; a question met goes in the report with its recommendation.
**Never** turn a switch or a flag on, dispatch a workflow, run the app's build or update tools, or touch a real
database.

**The mission.** B13 — Site: the privacy lines of a band's request and of a bar's sign-up (1 point; repo
`baromatch/baromatch.github.io`, branch `claude/b13-confidentialite-demandes`, PR to `main`; `redacteur`,
`critique-confiance`; skill `baromatch-site`; « Devenir la référence », sections 2.1 and 2.4). The owner's yes (14 Dec,
decision 2 of the server's band-request work): online before the app sends a band's request. In `confidentialite.html`
(« Combien de temps », the app's part, « Les demandes des bars »): the « Policy line to add » of the retention steps 26
and 27 (the app's retention runbook) and B2's sentence on what a `/d/` link shows (B2's mission state, on its branch,
« Pour le propriétaire »), pinned by a new spec. The date, `sitemap.xml`'s lastmod and the date assertions
(`confidentialite-verite`, `liste-attente-villes`, `tablee-vote`) move to the merge day in a last commit, once #66 (B1
owns `sitemap.xml`) and #67 (B2 touches `tablee-vote`) are merged; else stop and say so.
