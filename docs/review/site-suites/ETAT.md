# « Le site, les suites » : where the mission stands

Chief of the website mission since Sun 29 Nov 2026, 03:20 Paris. Updated at every step (the session can stop at any
moment). Public repository: nothing private here, only `contact@baromatch.fr` as an address, no commit identifier.

## Reprendre ici

**Paused by the maestro on Sun 29 Nov, about 03:33 Paris (quota pacing, not a problem with the work); restart on its
message.** Everything is pushed on `claude/site-suites`. Nothing is in a PR; nothing changed on the site yet (only this
folder).

**The owner's orders of 29 Nov, 03:30 Paris (through the maestro), binding at the restart:**
- Everything finished today. Small, finished PRs one after another; « prête #N — fusionnable : oui » to the maestro as
  soon as each is ready, never batched, with the before/after captures at 390 and 1440 px for the owner's go. Last
  « prête »: 21:00 Paris. After the last PR, keep working on the next most valuable item until 23:00, pushing after
  each step, this state exact.
- Every visible change passes the « waouh » bar: every page must make people want the app.
- Lessons: merge `main` right before « prête »; check a going-live with marks unique to the new version; never a sticky
  bar over a button. Write any new lesson here.
- 4 cores and 15 GB shared by all agents: one full suite or one Lighthouse at a time (or the kernel kills processes).
- Never paid credits: `isUsingOverage` true in `get_session` → stop at once, push, tell the maestro. At 95 % of the
  week: push, this state, tell the maestro, then short steps, pushing after each.
- Consequence for the plan: PR 1 splits in two small PRs, the match page first (the bigger win for the fan from
  Google), then the bottom bar's edge; one on `claude/site-suites`, the other on `claude/site-suites-2` (the only two
  branches allowed; a branch is reused after its PR is merged).

Done so far:
1. The mission folder: this state, the audit brief (« audit-consignes », with the rules given to the reviewers word for
   word) and the audit capture script (« capturer-audit »).
2. The audit captures of the live version (480 images, outside the repository, may be lost with the machine).
3. The three cold reviewers (bar owner, fan, journalist) were launched, then stopped by the pause before any report.
4. PR 1, point (a), the bottom bar's edge: diagnosis and five prototypes compared (below); no code yet.
5. PR 1, point (b), the match page: diagnosis and plan (below); no code yet.

Next, in this order:
1. On a new machine: `npm ci`, then `npm ci --ignore-scripts` in `generateur/images`.
2. Relaunch the audit in the background: serve a separate copy of `main` (a detached worktree outside the repository,
   `http-server` on port 4190), take the captures with « capturer-audit » into a folder outside the repository, then
   the three reviewers with the brief (default model, maximum effort), reports outside the repository.
3. Meanwhile, build PR 1 on this branch (plan below), with its tests failing before and passing after.

## PR 1, point (a): the line cut by the bottom bar's edge

- **Why it reads cut**: the bar keeps a 3 px band of paper above its line (`box-shadow: 0 -3px 0 var(--fond, …)` in the
  last keyframe of `bandeau-du-bas`, `styles.css`). The band has the page's own colour, so a text line crossing the edge
  looks sliced by nothing, 3 px above the visible line. The band stays: `tests/cadre.spec.mjs` (« les bords de
  l’en-tête, tels qu’ils sont peints ») measures the line at 3:1 against what touches it, which the band guarantees.
- **Prototypes** (390 px, device scale 2: « Pour les bars », a match page, the night sections of À propos and Presse,
  the CGU at night, the night footer):
  - today: the line sliced in mid-air;
  - a paper fade above the band (22 px, the page colour): the cleanest on day text, but a light band over every night
    area of a day page (the footer, À propos, Presse, the room of « Pour les bars »): what #59 already rejected;
  - no band, a soft shadow: the text goes under the visible line, but the line loses its 3:1 over dark areas;
  - a light blur strip (18 px, blur 5 px): the text goes out of focus but still reads sliced;
  - **a heavy blur « haze »** (22 to 24 px above the band, `backdrop-filter: blur(20px to 32px)`, masked from transparent
    to opaque): the text fades into whatever colour lies under it, day or night, no light band anywhere; on a big bold
    heading it leaves a soft grey haze for a moment.
- **Leaning**: the haze (no special case for night areas, works wherever the bar is fixed). Kept as the alternative: the
  paper fade, switched to night over the footer and the one `.nuit` section of a page by named view timelines
  (`timeline-scope`), more code and unproven in Safari 26.
- **To build**: the strip only in the bar's fixed state (a custom property flipped by the keyframes, read by
  `.menu__liste::before { display: var(…, none) }`, placed at `bottom: calc(100% + 4px)`); count the strip as covering
  in the owner's « nothing hidden » condition: `scroll-padding-bottom` grows by the strip's height, and the helper
  `bandeauDuBas()` of `tests/bandeau-du-bas.spec.mjs` takes the strip into the bar's top. A new test that fails before
  and passes after: a text line straddling the edge, just above the band, is no longer drawn sharp. Captures 390 and
  412 px before and after, day and night.

## PR 1, point (b): the match first on a match page

- **Today**: `<p class="regarder-langue">` (« English ») is written right after `<main>` by `avecLesLangues`
  (`generateur/anglais.mjs`), alone on its line, right-aligned; then `<nav class="regarder-fil">` (Accueil › Les
  matchs de la semaine › the match) on two lines at 390 px; then the match header. At 390 × 844 the title starts about
  365 px down. On a match page the trail repeats the header (the logo is « Accueil », « La semaine » is in the menu).
- **Plan**: one quiet line: the trail on the left, the current page visually hidden but still read (the title right
  below names it; the GOV.UK practice), « English » on the right, in the order the eye reads (trail, then language
  link: `avecLesLangues` wraps the nav and the link in one row); lighter underlines, like « Préviens-moi » in the
  header. Expected: the title about 280 px down, the discs and the title as the first thing seen.
- **Tests to update**: the literal markup of the language link in `tests/anglais.spec.mjs`; the 44 px targets in
  `tests/pages-generees.spec.mjs` keep their thresholds. **New test**: at 390 × 844 on a match page, the trail and the
  language link share one line and the title starts in the upper third of the screen (fails today).
- **Regeneration**: check whether the public match lists are reachable from the machine (`npm run generer`); if not,
  the checks run on the saved capture (`npm run generer:capture`) and the robot rewrites the published pages at its
  first pass after the merge (as for #59: the maestro runs the Action at the merge).

## Seen, for the audit fixes

- The Arsenal disc shows « ISL » (the three-letter code comes from the app's badge generator): to check against the
  badge data of the site.

## The plan

| # | What | Branch | State |
|---|---|---|---|
| 1 | The two points left by #59: the line cut by the bottom bar's edge at 390 px; the match first on a match page | `claude/site-suites` | diagnosed, prototyped, to build |
| 2 | Cold audit of the whole site, 390 px and 1440 px, against the « waouh » bar and the three visitors | (notes in this folder) | captures taken; reviewers to relaunch |
| 3 | The most valuable fixes from the audit, one draft PR each | `claude/site-suites-2`, then the next | to do |
| 4 | Propose the next site chantier (goal, branch, files) | — | to do |

## Owner decisions taken on evidence (the owner accepts the recommendations, 29 Nov, 02:50)

One line each: what is chosen, and why. Repeated in each PR's « Owner decisions » section.

- (none taken yet: the two leanings above are decided when PR 1 is built and measured)

## Evidence

- The three new files of this folder pass `tests/documents-publics.spec.mjs` (3 passed).

## Cost

- Estimate for the record: ≈ 120 $. Own share: not measured yet (the session's first turn had not ended at the pause).
