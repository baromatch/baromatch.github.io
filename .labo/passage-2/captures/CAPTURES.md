# New captures of the app: one evening, one app

Real screens of today's app and of today's Console, fed by one register of bookings and arrivals. No number is written by
hand: the app counts. No pixel is retouched: a capture, a reduction, a compression.
`img/` and `presse/` here have the site's own tree and file names: copy them over the site's.

**Take the set whole.** Today's files show the app of 28 October. It has been redrawn since (the home screen answers, the
tab bar has names, the arrival is a big coaster), and testers' phones run the new one. Old and new side by side would
show two different apps, a worse contradiction than the one we fix.

## The evening (Tuesday 15 December, La Lucarne Lunaire, a room of 80, 35 places on Baromatch)

| Hour | What happens | Places taken / left online | Picture that says it |
|---|---|---|---|
| 17:00 | bookings open (kick-off minus 4 h) | 0 / 35 | |
| 18:42 | the fan opens the app: « Coup d'envoi dans 2 h 18 » | 28 / 7, « Presque complet » | `ce-soir`, `carte-recherche`, `bar` |
| 20:15 | Zephyr keeps 1 place, « tu arrives vers 20:30 », pass n° 0412 | 29 / 6 | `ta-soiree` |
| 20:37 | Zephyr scans the bar's QR: « Tu y es », coaster n° 08, kick-off in 23 min | 30 / 5 | `tu-y-es` |
| 20:54 | plume.r, 3 people: « C'est bon », 23 arrived, 7 still expected | 30 / 5 | `porte-c-est-bon` |
| 20:55 | the door: 23 arrived, 7 still expected, 32 places free, 18 without a booking | 30 / 5 | `porte-scanner` |
| 20:55 | the Console: 41 / 80 in the bar, 23, 7, 18, 5 / 35 online, last scan 20:54 by Inès | 30 / 5 | `console-ce-soir` |
| 21:00 | kick-off: the page's own animation says 41, 23, 18, 7 | 30 / 5 | (the page) |
| next morning | « Hier soir »: 29 came of the 30 places kept, 24 without a booking, 6 after kick-off | | `console-historique` |

- **32 places at the door, 5 on the Console**: two different counts, both right. The door says what is free in the room
  (80 − 41 inside − 7 expected = 32); the Console says what can still be booked online (35 − 30 = 5). The « 35 places »
  of the finding is the Console's « 5 / 35 »: the door never shows it, so it cannot be put there.
- **The 23 arrivals are the same 12 passes everywhere**: the Console's bars add up to 23, with 1 person at 20:35–20:40
  (Zephyr at 20:37; today's file has nobody then) and 7 at 20:50–20:55 (lune.m 4, plume.r 3: the door's two first rows).
- The date is one week after the album film's last coaster (« Orvèle – Alvène, 8 déc. »): this is the return match.
- It also agrees with the text of the 15 s film on the Press page: 1 person, « 20:30 est choisi », « juste le match »,
  20:37, 23 minutes, n° 08.

## The files

Same names, same sizes. In each folder and width one quality for all, set so that the total is not above today's.

| File | Sizes | Used today by |
|---|---|---|
| `img/bars/porte-scanner` | 300, 600 | Pour les bars |
| `img/bars/porte-c-est-bon` | 300, 600 | Accueil, Pour les bars |
| `img/bars/console-ce-soir` | 640 x 326, 1280 x 651 | Pour les bars |
| `img/bars/console-historique` | 640 x 346, 1280 x 693 | Pour les bars (lot L) |
| `img/appli/ce-soir` | 56, 300, 400, 600 | Accueil, À propos, Presse |
| `img/appli/ta-soiree` | 300, 400, 600 | Accueil, À propos, Presse |
| `img/appli/tu-y-es` | 300, 400, 600 | Accueil, À propos, Presse |
| `img/appli/bar`, `img/appli/carte-recherche` | 300, 400, 600 | Presse |
| `presse/ecran-*-demonstration.png` | 600 x 1394 | Presse (the five, made by `generateur/outils/ecrans-presse.mjs`) |

## To change on the pages with them

1. **Accueil, the door's frame** (`accueil-nuit.css`, `.appli--porte .telephone__ecran`): `aspect-ratio: 300 / 388`
   becomes **`300 / 450`**. At 388 the new picture cuts the pseudo in half; at 450 it ends just under
   « 23 arrivés ce soir · encore 7 attendus », the line that was hidden because it was wrong.
2. **Presse, under « Ce soir »**: « Le match de ce soir, et les bars qui le diffusent. » becomes
   **« Le match de ce soir, et un bar près de toi qui le diffuse. »** (the new screen answers with one bar).
3. The weights printed beside a download, if any: read them from the files again.
4. Every other caption stays true.

## The alt texts (exact, ready to paste)

**index.html**
- ce-soir: `L’écran Ce soir de l’appli&nbsp;: Alvène – Orvèle à 21:00, coup d’envoi dans 2&nbsp;h&nbsp;18, et un bar tout près, La Lucarne Lunaire, à 6&nbsp;minutes à pied, encore 7&nbsp;places.`
- ta-soiree: `L’écran Ta soirée de l’appli&nbsp;: ta place gardée pour Alvène – Orvèle à 21:00, le bar, une personne, et ton pass, un QR code et son code à 6&nbsp;chiffres.`
- tu-y-es: unchanged, still true.
- porte-c-est-bon: `Le Mode bar, à la porte&nbsp;: «&nbsp;C’est bon&nbsp;», 3&nbsp;personnes, un pseudo inventé, puis 23&nbsp;arrivés ce soir, encore 7&nbsp;attendus.`

**pour-les-bars.html**
- porte-scanner: `Le Mode bar, à la porte&nbsp;: «&nbsp;Vise le pass du client&nbsp;», et les compteurs du soir&nbsp;: 23&nbsp;arrivés, 7&nbsp;encore attendus, 32&nbsp;places libres.`
- porte-c-est-bon: `Après le scan&nbsp;: «&nbsp;C’est bon&nbsp;», 3&nbsp;personnes, un pseudo inventé, puis 23&nbsp;arrivés ce soir, encore 7&nbsp;attendus.`
- console-ce-soir: `La Console, «&nbsp;Ce soir à La Lucarne Lunaire&nbsp;», un bar inventé, à 20:55&nbsp;: 41&nbsp;personnes dans le bar sur 80, 23&nbsp;arrivées avec Baromatch, 7&nbsp;encore attendues, 18&nbsp;sans réservation.`
- console-historique: `L’Historique du même bar, le lendemain&nbsp;: combien de personnes sont venues avec Baromatch, les places gardées, les personnes sans réservation, et les heures d’arrivée.`

**a-propos.html** and **presse.html**
- ce-soir: `L’écran Ce soir de l’appli&nbsp;: Alvène – Orvèle à 21:00, en Coupe des Faubourgs, coup d’envoi dans 2&nbsp;h&nbsp;18, puis La Lucarne Lunaire, à 6&nbsp;min à pied, encore 7&nbsp;places, et la question «&nbsp;Tu viens à combien&nbsp;?&nbsp;».`
- ta-soiree: `Ta soirée dans l’appli, place gardée&nbsp;: Alvène – Orvèle à 21:00, à La Lucarne Lunaire, pour 1&nbsp;personne, le bouton «&nbsp;Scanner le QR du bar&nbsp;», puis le QR code du pass et son code à 6&nbsp;chiffres.`
- tu-y-es: `Tu y es&nbsp;: arrivée validée à 20:37 à La Lucarne Lunaire, coup d’envoi dans 23&nbsp;minutes. Le sous-bock n°08 de la soirée, tamponné, est collé dans l’album.`

**presse.html** only
- carte-recherche: `La recherche de l’appli, avec «&nbsp;11e&nbsp;»&nbsp;: l’arrondissement et ses 9&nbsp;bars, puis La Lucarne Lunaire rue des Crampons, à 6&nbsp;min à pied, 7&nbsp;places, Le Onze Étoilé, 12&nbsp;places, Le Kop des Brumes, 10&nbsp;places, et des adresses.`
- bar: `La page d’un bar dans l’appli&nbsp;: La Lucarne Lunaire, 14 rue des Crampons, à 6&nbsp;min à pied, pour Alvène – Orvèle à 21:00. Encore 7&nbsp;places, presque complet, grand écran, son du match, les deux camps, debout, l’offre du soir, et le bouton «&nbsp;Garder ma place&nbsp;».`

## Optional pictures, under new names (`en-plus/`)

No page asks for them; the same evening, the same rules.

- `ta-place-300|400|600` (20:15): « Ce soir » just after the hold: « Ta place t’attend. », the ticket, « Pars vers 20:19 · Gardée jusqu’à 21:30 ».
  alt: `L’écran Ce soir de l’appli, une fois la place gardée&nbsp;: «&nbsp;Ta place t’attend.&nbsp;», Alvène – Orvèle à 21:00, coup d’envoi dans 45&nbsp;min, La Lucarne Lunaire, gardée jusqu’à 21:30.`
- `ce-soir-maintiens-300|400|600` (18:42): « 1 » is chosen, the button says « Maintiens · pour 1 »: the gesture the home teaches.
  alt: `L’écran Ce soir de l’appli&nbsp;: Alvène – Orvèle à 21:00, La Lucarne Lunaire, encore 7&nbsp;places, et le bouton «&nbsp;Maintiens · pour 1&nbsp;».`
- `console-telephone-300|600` (20:55): the Console on the owner's phone, readable at phone size (the wide one is not).
  alt: `La Console sur un téléphone, «&nbsp;Ce soir à La Lucarne Lunaire&nbsp;», un bar inventé, à 20:55&nbsp;: 41&nbsp;personnes dans le bar sur 80, 23&nbsp;arrivées avec Baromatch, 7&nbsp;encore attendues.`

`maitres/` holds every picture at full size (phones 1236 x 2673), for a film, a poster or the 3D kit.
`planche-avant-apres.png` is the contact sheet, in the order of the evening.

## To take them again

`outils/soiree-du-site.patch` only adds data: the evening's register (`apps/mobile/src/preview/lab-site.ts`), its hooks in the web lab, the
invented clubs for the Console, and the Console's spec. No screen, no rule and no text of the app is touched. It is for a copy, never merged.

```
# 1. A copy of the app's repository (never the repository itself), with the patch
git -C /home/user/soir-de-match archive HEAD | tar -x -C <copy>       # checked: applies on 36b22f1d
cd <copy> && git init -q && git apply <captures>/outils/soiree-du-site.patch
pnpm install --frozen-lockfile --filter "@irl/mobile..." --filter "@irl/web-admin..."
pnpm --filter @irl/shared build

# 2. The phone's nine screens. Each expected word is checked first: one missing word stops the picture.
cd apps/mobile && node <captures>/outils/captures-du-site.mjs --out <photos> --port 5461      # [--only bar,ce-soir]

# 3. The Console's three
SITE_SHOTS_DIR=<photos> PW_PORT=5461 PLAYWRIGHT_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium \
  pnpm --filter @irl/web-admin exec playwright test tests/soiree-du-site.spec.ts --workers=1

# 4. The site's files (reduction and compression only), then the press kit's PNG by the site's own tool
node <captures>/outils/fichiers-du-site.cjs <copy> <photos> <out> <site>/img
cd <site> && node generateur/outils/ecrans-presse.mjs                 # after the WebP files are in img/appli/

# 5. The contact sheet: today's images on one side, the new ones on the other
node <captures>/outils/planche.mjs <site before the change> <captures> <captures>/planche-avant-apres.png
```

## What stays contradictory, and why

1. **The door never says « 35 places »**: with these data the app computes 32 « places libres ». Nothing is forced.
2. **« Vise le pass » and « C’est bon » both say 23 and 7.** The scanner is one minute after plume.r's scan (she is first in its list). So « Scanner un
   pass » on the bars page does not move the counter. Before her scan the door says 20 arrived and 10 expected: true, but not the Console's numbers.
3. **At 18:42 the glass is a third full and the words say « Presque complet ».** The app's own rule: the glass shows the room (28 of 80), the words the
   places on the app (7 of 35, a fifth). Only the app can change it.
4. **The door's « places libres » and the Console's « places encore en ligne »** are two counts (32 and 5). Each label is right; no page explains it.
5. **The 15 s film** (`baromatch-film.*`) shows the app of 28 October; the Press page says so. Same bar, same hours, same coaster number.
6. **The 3D press kit's phone** (`travail/3d/web/kit-large`, `kit-haut`) shows the old « Ta soirée ». Render it again with `maitres/ta-soiree.png`.
7. **Pictures no page uses keep the old app and other evenings**: `img/appli/tablee`, `liste-attente`, `en-retard`, `img/bars/appli-place-liberee`,
   `appli-en-retard`, `console-programme-reglages`. Do not put them beside the new ones: delete them, or have them taken again.
8. **`img/accueil/ta-soiree-300|600`** is an edited picture (a button repainted), used by no page: delete it.
9. « Tu y es » still carries the Instagram sign on « Partager en story »: it is the app's own button, as in today's picture.

## One choice to know about

The two Console pictures keep today's sizes, but start just right of the menu: today's crop cuts the menu in the middle of a word (« …re »).
If a page crops them on a phone, use `object-position: 0 0`.

## Checked

- Each phone screen's words were compared with the timeline by the script before the picture; the Console's by its spec.
- The pass's QR code reads « 686453 » in the 600 px file, the code written beside it.
- On a copy of the site (commit 77296530) with these files, these alt texts, the caption and the door's frame: `presse.spec.mjs` and
  `images-marque.spec.mjs`, 41 passed, including the one that compares each PNG with its WebP. The page weights are being checked (see below if done).
