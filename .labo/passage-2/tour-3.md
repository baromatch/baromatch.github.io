# Round 3: what stands between 8.5 and 9 (three cold jurors, round 2, 22 December, 00:50 UTC)

Round 2: the site 8.5 « stop and admire » / 8.5 « clear » (online 5.8 / 7.2). Best: a match 9.0. The jurors' full words, with the pictures they mean:
`(journal du jury)` (read the lines about your pages, not the whole).
Their pictures: `vues/juge3/planches/` and `vues/bandes2/*.jpg`.

## Rules for this round
- Common head: `la tête commune` on `claude/site-deuxieme-passage-21dec` (main clone ``). Merge it into your branch FIRST. Never write in the main clone, never push.
- Your deadline: **01:35 UTC by `date -u`**. What is not whole by then stays out: hand over what is finished, page by page, never half a change.
- The machine has 4 cores and nine of you on it: no whole suite. Run only the tests that read what you touch, `--workers=2`, once. GitHub runs everything after the merge, on Chromium 141 (older than the one here): no `:not(:has(…) *)`, no `scrollIntoView({block:'nearest'})` with a scroll-margin.
- Budgets hold (first load on a phone: home 180 KB, bars 260, generated pages at their line in `tests/budget-vitesse.spec.mjs`), no new library, nothing from another site, no inline style, Reduce Motion, 320 px, 200 % text.
- House rules unchanged: amber only for the visitor's own action or place; only true things; the forms' fields, recipients and legal words do not move; no drink; no crest.
- Do NOT put the supporters' picture (scene B) on a page: the owner has not seen it yet.
- Answer in eight lines at most: what is done (commit), what is not and why, one phone image and one laptop image per changed page in `vues/finis/`. Then stop every local run and server of yours.

## Home
1. **City to bar, 20:37 → 21:00** (all three jurors): the lit map and the bar are both half transparent, « 13e » is printed over the coaster. Never both: the map goes down to night over the first 45 % of the passage (the visitor's amber piece last), night holds 10 %, the bar comes up over the last 45 %.
2. **19:30 on a phone** (two jurors): the sheet « La ville s'allume. » lies on the lit city and 300 px under it are empty. Sheet at the bottom, 16 px above the menu; the whole city lights up above it at full width, its twenty pieces visible.
3. **The hold, 20:15** (all three): (a) while held, lower the city by about 110 px so the amber bar stands whole in the middle of the space above the button, not under the top strip; the sheet slides 40 px down while it fades (160 ms) instead of fading through itself; (b) on release, the ask at the peak: pill « Place gardée, pour l'exemple », one line « La vraie se garde dans l'appli. », then the amber button « Me prévenir » (56 px high, the width of the column) to `#attente`, instead of the thin underlined link and the grey line; the lit pass visible as whole as the screen allows. The open-app state of that button goes through `generateur/contenu/appli.json` (« Télécharger l'appli »).
4. **The posters' order** (all three): 2 January, 3 January, then four of 26 December, above « La semaine : 11 matchs ». Two shelves, each with its heading (17 px bold): « La Ligue 1 revient samedi 2 janvier » over its two posters (each keeps its own day), then the day of the others, « Samedi 26 décembre » (one heading per day when there are several days); no small date under a poster whose heading already says it; remove the separate line about Ligue 1. Side by side with 40 px between them on a laptop, one after the other on a phone. The first phone screen keeps the French posters.
5. **Arrival**: the flying coaster crosses « Me prévenir » and the menu at 400 ms: let it come in below the header; the brand's coaster stays 0.4 s longer, so its line can be read.

## Match and shared sheets
1. **The unlit Paris** on a match, French and English (all three: « the dullest block of the site »): no black box. The pieces lie on the shared wood, running to both edges of the window (or the full width of the sheet's table if that is cleaner), tops raised to about #7D7366 (3:1 at least), the same condensed figures as on the Paris page (« 18ᵉ », not « 18e »), about 360 px high on a phone and 440 on a laptop. Each piece leads to its district and lifts under the finger, as on Paris, if the weight allows (say what it costs). Drop « Plan de Paris, par arrondissement. ». Keep « Il s'allume quand un bar annonce ce match. » and add the home's own words as a link: « Tu tiens un bar ? Allume le tien. »
2. **The date in reading order** (all three): « 3 / dimanche janvier » reads « 3 dimanche janvier »; in English « 2 Saturday January ». Everywhere it is set (the big one on a match, the rows on a club, Paris, a district, a competition on a phone): the weekday first, small, above; then the number with the month at its right: « dimanche / 3 janvier », « Saturday / 2 January ». One shared function and one CSS rule; the row must not grow by more than 8 px. Tell the clubs and cities builders if a page of theirs needs something.
3. **One useful answer for tonight** (one juror, gain 4): next to « Pas encore de bar pour ce match. » in the first screen, an underlined link in the same line or just under it, « Comment en trouver un ? », to `/trouver-un-bar-qui-diffuse-le-match.html`; then drop its copy « En attendant… » in the sheet, page by page (Ce soir, match, club, competition, Paris, district, through the shared function if there is one). The amber button must stay whole at 320 × 640, 375 × 667 and 390 × 664: if it does not fit there, the link gives way there.
4. « Le rappel » speaks of Android only: say what an iPhone owner gets, if the app already does it (read the page's own source text); otherwise leave it and tell me.

## Cities
1. **A district's list** (one juror, gain 4): the 11e shows Inter – Lazio then five English matches, while Paris shows the PSG and the Paris FC. Same choice as the Paris page: tonight's match first if there is one, then the next five of the PSG and the Paris FC. Title « Ce soir, puis le PSG et le Paris FC » (or « Les prochains matchs du PSG et du Paris FC » with nothing tonight).
2. **One countdown for the whole site** (all three): on a district the split-flap tiles give way to the same coaster as on a match (`dans / 19 h / 27`), about 100 px on a phone and 130 on a laptop, leaning on the lower right corner of the piece; « Inter – Lazio » and its date come back to the left margin. The time must be right from the first image (no « 21 00 » that turns into « 19 h 27 » a second later: write the hour of kick-off on the coaster until the script has run, as the match page does).
3. « Les matchs de ce soir » when there is only one tonight: « Le match de ce soir » (Paris, districts; the shared text if there is one, then the week and « Ce soir » use it too).

## Clubs and competitions
1. **Ligue 1's countdown**: the same coaster, on the top right corner of the poster in the middle of the discs, instead of the grey line « Coup d'envoi dans 11 j 15 h ».
2. **The wall on a phone**: with five posters the two largest are the last two (Toulouse, Troyes) and the first three are small. The first two large, then three small.
3. **The counts say until when**: « 36 matchs d'ici le 31 janvier, à l'heure de Paris. », « 6 matchs d'ici le 31 janvier. » (the last day in the data, computed). Drop « La Ligue 1 est le championnat de France. »
4. « Copier l'adresse » of a calendar reads as a street: « Copier le lien de l'agenda ».

## Ce soir, La semaine
1. **Ce soir, laptop** (all three): 250 px of blank paper under « Marseille ». Balance the two pages (for instance « Tu tiens un bar ? » under the cities), at 1280, 1440 and 1920.
2. The four cities have no sign that they open: the same chevrons as on the unknown-address page.
3. **The table of the week, laptop**: the wood stops on a ruler-straight line against flat black on both sides of the sheet, above and below. Fade it into the night over about 160 px at the top and at the bottom (a mask, no new image); same thing for the kit's table on « Pour les bars » if one shared rule can do both (tell the bars builder).
4. « aujourd'hui » is set in narrower letters than the other days: same letters.

## Pour les bars
1. **The sign in the first screen** (one juror, gain 4: this is the signature gesture for an owner): one field under the model, « Le nom de ton bar », 52 px high; each letter typed writes itself on the sign, centred, shrinking to fit; empty, the sign says « Ton bar ». « Proposer mon bar » then opens the form with the name already filled. Nothing is sent or kept before the form is sent (the field sits outside the form, or shares its rules; same limit of 80 characters as the form's field). The script is 76 bytes under its ceiling: reuse the function that already writes the form's sign, and take the bytes from comments and repeats. Amber button, poster link and price stay in the first screen at 390 × 844; at 390 × 664 the button does. French and English. If it cannot be whole by the deadline, leave it out.
2. **La porte, on a phone** (gain 4): the door screen is 162 px wide with 5 px labels. Under 600 px, stack it: the phone about 300 px wide, then the text at full width.
3. **Two ways in, said as such**: the home says the fan scans the bar's QR, this page says first that the door scans the pass. Say both plainly: « Deux façons d'entrer : le fan scanne le QR de ton bar, ou tu vises son pass. », then the line about the nickname and the e-mail.
4. The legend draws « reste de ta salle » as an empty ring, the plan as a solid beige disc: same sign.
5. « Proposer mon bar » is amber in the first screen and cream in the band that follows: amber in the band too, once the first one has left the screen (one amber at a time).

## English
1. **/en/**: the list starts on Saturday 26 December, not a word on tonight, 21:00. First row « Tonight »: the evening's matches of the French « Ce soir » (Inter v Lazio, 9:00 pm), linked to their page (in French, `hreflang="fr"`, said so) when there is no English one.
2. **Breadcrumb on a match, phone**: « Arsenal v… » beside « Français ». The last step gives way when it does not fit (the poster already says it); never a cut name.
3. **The promise in the future** while no bar is published: « The Baromatch app will find you a bar in Paris showing your match, and hold your seat. », and back to the present when bars exist or the app is open. I do the French.

## Presse
1. Laptop: the title, the text and the buttons start 60 px left of the logo; every other page lines up with it. Line up (the title gets a little smaller).
2. « Ni paris, ni alcool à gagner » reads « not Paris »: « Ni paris sportifs, ni alcool à gagner ».
3. The amber sample on the table measures #EDA863 (phone) and #D0830F (laptop) next to a true #FFB13D button, and the logo's liquid on the box is pale pink: bring the samples and the logo back to their true colours in the picture (a retouch of the image, same weight).

## Shop
1. Laptop: same alignment as Presse: title, text and button on the logo's line; the string still goes through the letters.
2. One sleeve navy, the other black, on both garments: the same navy, the shade coming from the light only.

## 3D
1. **Scene B, the supporters** (all three keep it « without hesitation »; it will be my first question to the owner): (a) the coaster of the match, Alvène – Orvèle, on the amber seat: the object of the whole site ends its journey there; (b) the chair alone in its colour: coral shirts, orange hair and pennants cooled towards red; (c) the cream figures get a colour, and no arm crosses the screen on the phone; (d) the screen shows green-and-coral players against blue-and-yellow ones, in one real moment of play, not two rows of pawns; (e) laptop: the group far enough to the right to leave 600 px of a 1440 window free on the left, something warm there (the lit counter, a lamp), garlands 24 px lower; (f) phone: no scarf cut by the edge over a head. Same names and sizes in `fin/`, plus the picture seen from the street, redone the same way.
2. **Scene A** (the one on the page): the same players' colours on its screen, nothing else.
3. If time is left: on the map of Paris, the bank of the Seine between the 4e, the 5e and the 6e is chewed (notches, a joint that stops before the water); clean it in the pictures that show it, same weight, same places.

## I do
The big titles in the cream of « Ici. »; the promise in the future, in French; the testers' page (« les bars de l'appli sont à Paris » is not true yet); the merges, the runs on GitHub.
