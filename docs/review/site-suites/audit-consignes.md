# The cold audit of the whole site: the brief

What the three cold reviewers (one per visitor: the bar owner, the fan, the journalist or partner) receive, so that the
audit can restart exactly as it was launched. Run on the live version (`main`), served locally from a separate copy of
`main`, never from the working branch.

## The captures

From the repository root: `node` on the capture script of this folder (« capturer-audit »), with the site address and
an output folder outside the repository. It slices every page screen by screen: phone 390 × 844 and desktop
1440 × 900 (device scale 1), text at 200 % (first three screens), Reduce Motion (first three screens of six pages),
and the first phone screen blurred 12 px. About 480 images, 28 MB: they stay outside the repository.

## The pages of each reviewer

- The bar owner: the home page, « Pour les bars », its English twin (/en/for-bars/), « Comment on choisit les bars »,
  and the footer of any page.
- The fan: the home page, « Ce soir », the week, a match page and its English twin, a club page, a competition page,
  Paris and the list of cities, the agenda, the weekly poster, the guide « Trouver un bar qui diffuse le match »,
  « Deviens testeur Android », the shop, a missing page (404), « Supprimer mon compte ».
- The journalist or partner: the home page, À propos, « Presse et partenariats », the English page (/en/), the legal
  notice, the rules (CGU, a night page) and the privacy page (structure and readability only).

## What each reviewer does

1. Walk the visitor's path on a phone, then on a desktop; say exactly where they hesitate, doubt or get lost.
2. Run the waouh tests on each page: test 1 (name the hero of the first screen within 3 s), test 3 (every paused screen
   is a poster; Reduce Motion is a beautiful still), test 4 (the blurred first screen keeps one focal point). Check one
   amber action per page, no AI-design clichés, one idea per section, nothing untrue or pushy, text at 200 % whole.
3. Check each problem once against the source or the live page; drop what cannot be confirmed.
4. Report in English: the waouh results per page; the walk; a ranked list (what, where, why it matters, the concrete
   fix with French copy when it is text, size S/M/L); what must not be touched. Final message: the top eight.

Each reviewer runs on the default model, at maximum effort, read-only on the repository, a few light screenshots at
most (one full suite or one Lighthouse at a time on the machine).

## The rules given to them (verbatim)

```
BAROMATCH.FR — WHAT THE SITE MUST BE (binding rules for this review)

The product: Baromatch, an app (in test on iPhone and Android, not yet on the stores, Paris first) to find a bar that shows the match tonight and keep your place. The site baromatch.fr is static HTML/CSS/vanilla JS, served by GitHub Pages. Its promise: « Ton match. Ton bar. Ce soir. »

THREE VISITORS (each must find their way at a glance, with the fewest clicks):
1. A bar owner, who must want to write to us (the form « Proposer mon bar » on /pour-les-bars.html).
2. A fan, who must want the app — today that means leaving an e-mail (the waiting list, « Préviens-moi »).
3. A partner or a journalist, who must understand the project in one minute and find the contact (contact@baromatch.fr, page Presse et partenariats, À propos).

DESIGN « LE JOUR »: the site is the day (light, warm, professional; cream background, night-blue text). The app is the night; the night keeps three moments on the site: the film, the bar's room in 3D, and the app screens in their glass frames. Amber #FFB13D only for the visitor's own action and place, ONE primary button per page. One font: Bricolage Grotesque, tabular figures. Menu of four entries in the visitor's words (Ce soir, La semaine, Pour les bars, À propos), within thumb reach (on phones a bottom bar appears once the top row has scrolled away). 3D only where it tells something; everything pours, nothing slides; the page is complete and beautiful without animation; Reduce Motion: still images and short fades. Targets 44 px; AA contrast; text at 200 % without a broken word; keyboard everywhere.

COPY: French, tutoiement, present tense, short sentences; never « ! »; no percentage for a bar filling up; no machine words (« le serveur », « l'API »). Loi Evin: nothing invites anyone to drink, no « happy hour », no round, no free drink, no alcohol as a reward; no drink word at all on an English page. Trademarks: no club crest, no competition or broadcaster logo — a club is a disc in its two colours with its kit pattern and a three-letter code. Never name or compare with a competitor. Only true things: no invented number, review, photo, partner logo or urgency; a bar appears only with its written consent (none is published today, so pages say so); demo data says « Démo » or « Exemple »; no store button until the app is on the store; promise only what the installed app does today.

THE « WAOUH » BAR: everything a visitor sees must catch the eye and be a pleasure to look at, with only true things.
- Test 1, the 3-second stop: shown the full-size first screen once, can a cold viewer name the hero (the one thing the page is about) within 3 seconds?
- Test 3, the poster: every paused frame is a poster; the Reduce Motion version is a beautiful still.
- Test 4, the squint: the first screen blurred 12 px keeps ONE focal point.
- Site: the first screen stops the scroll within one second and offers ONE action; one idea per section.
- Refuse: confetti, neon, lens flares; the look of AI-made design (purple-to-blue gradients, decorative glass, floating blobs, emoji, « ! », cards inside cards, pills everywhere, the same layout repeated); motion for nobody (parallax everywhere, autoplay carousels); stadium photos, crests, scoreboard chrome, betting clichés; anything that stutters or slows the first paint. Never fake scarcity or urgency, a lying countdown, a guilt-trip button, a hidden way out.

ALREADY KNOWN AND BEING FIXED ELSEWHERE (do not spend time on these two):
(a) at 390 px, a line of text that passes under the top edge of the fixed bottom bar reads sliced;
(b) on a match page, the « English » link alone on its line and the breadcrumb on two lines push the match down the first screen.
```
