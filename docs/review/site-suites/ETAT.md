# « Le site, les suites » : where the mission stands

Chief of the website mission since Sun 29 Nov 2026, 03:20 Paris. Updated at every step (the session can stop at any
moment). Public repository: nothing private here, only `contact@baromatch.fr` as an address, no commit identifier.

## Reprendre ici

- **Now**: PR 1, branch `claude/site-suites` (from `main` of 29 Nov, 00:38). Nothing pushed yet but this file.
- **Next**: finish PR 1 (the two points left by the header-and-footer PR #59), then the cold audit, then one small PR
  per fix (second branch: `claude/site-suites-2`).
- **Machine**: `npm ci`, then `npm ci --ignore-scripts` in `generateur/images` (without it, the poster and image tests
  fail on `main` too). One full suite or one Lighthouse at a time (4 cores).

## The plan

| # | What | Branch | State |
|---|---|---|---|
| 1 | At 390 px, a line of text passes under the edge of the bottom bar and reads cut; on a match page, « English » alone on its line and the breadcrumb on two lines push the match down (the match must be the first thing seen) | `claude/site-suites` | in progress |
| 2 | Cold audit of the whole site, 390 px and 1440 px, against the « waouh » bar and the three visitors | (no branch: notes in this folder) | to do |
| 3 | The most valuable fixes from the audit, one draft PR each | `claude/site-suites-2`, then the next | to do |
| 4 | Propose the next site chantier (goal, branch, files) | — | to do |

## Owner decisions taken on evidence (the owner accepts the recommendations, 29 Nov, 02:50)

One line each: what is chosen, and why. Repeated in each PR's « Owner decisions » section.

- (none yet)

## Evidence

- (none yet)

## Cost

- Estimate for the record: ≈ 120 $. Own share so far: not measured yet.
