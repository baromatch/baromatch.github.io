# baromatch.fr: the search work of the second pass

A proposal: nothing was changed in any repository. Spec lines are those of commit `77296530` (21 December, evening): search for the quoted text if they have moved. Lengths were counted by script; a non-breaking space counts for one.

**Take the lines of your lot.** E match · F Ce soir, La semaine · G clubs, competitions, agenda · H Paris, arrondissements, cities · J English · K home · A À propos · B Presse · C Boutique · D testers, guide, « comment on choisit », captains · Lead: footer, `clubs.json`, the shared sentence.

**What Google may open today: 31 addresses.** Home, guide, agenda, 8 clubs, 7 competitions, the poster, Pour les bars (French and English), Boutique, À propos, Presse, « comment on choisit », testers, captains, 4 legal pages. So the gain today is on the home, the clubs, the competitions, the agenda and the guide. The other pages are closed (noindex): their title is read only in a shared link, and what Google will read is their text « with a bar ».

| Opens | When |
|---|---|
| Ce soir, La semaine, Les villes, the city of the bar; in Paris, /en/ too | 1 published bar |
| An arrondissement | 2 bars in it |
| A match | 2 bars show it (its English page: 2 bars in Paris) |
| /en/premier-league/, /en/champions-league/ | a Paris bar shows one of its matches |
| The 108 other clubs | never, by decision |

## 1. Where each branch stands (21 December, 21:57, when the work was paused)

Checked by building the pages in memory from each worktree, and by reading the pages written by hand. Everything in sections 2 to 6 is decided on my side; the column « Left » is what is still to be built.

| Branch | Already there | Left |
|---|---|---|
| b3/clubs (G) `bc819afe` | h1 « Le prochain match du PSG » and « Les matchs de la Ligue 1 »; the next match is the first still to come; two lines of the club’s own (next match at home, next match away); the agenda leads to its 18 clubs; 56.6 % at most between two open pages | **the club’s full name** (point 1); titles and descriptions of clubs, competitions and agenda; « (Champions League) » once on that page; the Paris link on Lens, Monaco, Nice, Rennes and the competitions; the second case of the 60 % spec (point 2) |
| b3/pages (E) `df344422` | h1 « Lens / PSG »; the full names in the text | the hidden end of the h1 (point 4); the Paris link; `about` |
| b3/soir (F) `2d817dfe` | the h1 in lines | title and h1 of Ce soir without « où » when no bar shows a match tonight (point 5); title of La semaine with a bar; its ItemList |
| b3/villes (H) `014006ec` | an arrondissement leads to Ce soir | each city leads to its club; « Paris 11e » in the trail |
| b3/petites (D) `858027d7` | the h1 in lines; the guide says « Voir les matchs de ce soir » | the guide’s description and its Paris link; « Comment on choisit » leads to the guide |
| b3/apropos (A) `b61d9c42` | the h1 in three lines | the description |
| b3/boutique (C) `f92993cd` | the h1 in lines | the BreadcrumbList |
| b3/presse (B) `bc8719dd` | everything | nothing |
| b3/accueil (K) `08502c73` | nothing yet | title, description, « de foot », `alternateName`, the drawing out of the h1, the links to the 8 clubs and to the guide |
| English (J) | not started | all its lines below |
| Lead |  | 19 names in `clubs.json`; « de foot » in the shared sentence; the captains’ link in the footer (to decide) |

### Why: seven findings

|  | Lot | What I saw | What to do |
|---|---|---|---|
| 1 | G | The new club page no longer writes the full name of the club: « Paris Saint-Germain » 0 times, against once on today’s page. Somebody who types it finds nothing. | Write it once, visible, on the page of each club: « Paris Saint-Germain », « Olympique de Marseille », « LOSC Lille », « RC Lens », « AS Monaco »… |
| 2 | G | House rule: two open pages share less than 60 % of their five-word runs. With the real matches of 21 December the lead branch breaks it (Monaco/Nice 60.8 %), and the spec stays green: it only measures the October lists. b3/clubs is back under it (56.6 %). | Give `suivre.spec.mjs:160-187` the matches of 21 December as a second case (Monaco and Nice meet in their next match: the hardest pair). Every sentence that all clubs share raises the figure. The Paris link and the full name are safe: about 55 % (simulated on the text). |
| 3 | all | With a title in lines (`<h1><span>…`), the readers `/<h1[^>]*>([^<]*)/` of the specs return an empty text. Four of them check « no « où », no « bar » without a bar »: they would pass on nothing. | One shared reader that removes the tags and fails on an empty title (lines in section 6). |
| 4 | E | In b3/pages the h1 of a match with bars hides « : où regarder le match » (`visuellement-cache`). Google’s spam policy names text that people cannot see; it allows text meant for screen readers. For the very words people type, it is a grey area. | Show them, small, in the same h1 (`<small>`, as the captains’ title does). Only « – » and « : » may be hidden. |
| 5 | F | « Ce soir » says « Où regarder le match ce soir » as soon as any bar is published, even if none shows a match tonight, while its description says « Pas encore de bar pour le voir ». Google can open it in that state. | « où » in the title and the h1 only when a bar shows a match tonight. |
| 6 | J | Without any bar, the English pages say « where to watch it in Paris » and « Premier League in Paris bars ». The French pages refuse that. | The same rule in English: texts in sections 2 and 3. |
| 7 | Lead, K | The word « foot » is nowhere on the home, Ce soir, the clubs, the competitions and Paris: not in a title, a description, an h1 or the text. | One word in the shared sentence (`textes.json`, key `quoi`, and the same sentence of the home): « À Paris, l’appli Baromatch te trouve un bar qui passe ton match **de foot** et t’y garde une place. » No spec reads this sentence. Check the first screen at 375 x 667. |

## 2. Titles and descriptions

In the JSON files write plain spaces: the generator puts the non-breaking ones. In the pages written by hand, the title and the description keep plain spaces, as today; the visible text uses `&nbsp;`. og:title and og:description always repeat the title and the description.

### Titles

| Family | Today | Proposed | Why |
|---|---|---|---|
| **Home** (K), open | « Baromatch — Trouve un bar qui diffuse ton match, à Paris » (56) | « Voir le match de foot au bar, à Paris : l’appli Baromatch » (57) | The words typed come first; « l’appli » says it is not a list of bars. « voir », because « Où regarder le match à Paris » belongs to the Paris page. The owner should see it before it goes live. Brand first, if he prefers: « Baromatch — Voir le match de foot dans un bar à Paris » (53) |
| **Ce soir** (F), no bar tonight | « Les matchs de ce soir, lundi 21 décembre — Baromatch » (52); bars published, none tonight: « Où regarder le match ce soir, vendredi 23 octobre » (49) | both: « Matchs de foot ce soir, lundi 21 décembre — Baromatch » (53) | True, and « foot ». Point 5 of section 1 |
| Ce soir, a bar tonight | « Où regarder le match ce soir à Paris, lundi 21 décembre » (55) | keep |  |
| **La semaine** (F), no bar | « Les matchs de la semaine — Baromatch » (36) | keep |  |
| La semaine, a bar | « Les matchs de la semaine et où les voir — Baromatch » (51) | « Les matchs de foot de la semaine et où les voir — Baromatch » (59) | « foot » |
| **Match** (E), no bar | « Lens – PSG, dimanche 3 janvier — Baromatch » (42) | keep | The hour is in the description and in the picture |
| Match, bars in Paris | « Regarder PSG – OL dans un bar à Paris — Baromatch » (49) | keep |  |
| **Club** (G), 8 open | « Prochain match du PSG : date et heure (heure de Paris) » (54) | « Prochain match du PSG : date, heure et calendrier » (49) | Shorter; the page shows a calendar. The 8: 49 to 52 |
| Club, the 108 others (closed) | « Matchs d’Arsenal : quand les regarder — Baromatch » (49) | « Prochain match d’Arsenal : date, heure et calendrier » (52) | One pattern, that of the h1. Too long: « Prochain match de l’Athletic Bilbao — Baromatch » |
| Club, no match to come | « Matchs de Monaco : quand les regarder — Baromatch » (49) | keep |  |
| Club, a Paris bar | « Où regarder les matchs du PSG à Paris — Baromatch » (49) | « Regarder les matchs du PSG dans un bar à Paris — Baromatch » (58) | « bar PSG Paris » |
| **Competition** (G), 7 open | « Ligue 1 : les prochains matchs et l’heure — Baromatch » (53) | « Ligue 1 : programme des prochains matchs — Baromatch » (52) | « programme Ligue 1 ». The 7: 50 to 57 |
| Competition, this week-end | « Premier League ce week-end : les matchs et l’heure » (50) | « Premier League ce week-end : programme et horaires » (50) | Same for « cette semaine : programme et horaires » (57 at most) |
| Competition, a Paris bar | « Où regarder la Ligue 1 dans un bar — Baromatch » (46) | « Regarder la Ligue 1 dans un bar à Paris — Baromatch » (51); « Regarder la Ligue des champions dans un bar à Paris » (51) | « Champions League bar Paris ». A bar elsewhere only: keep today’s |
| **Paris** (H) | « Où regarder le match à Paris — Baromatch » (40); with a bar « Bars foot à Paris : où regarder le match — Baromatch » (52) | keep | Already right for « bar foot Paris » |
| **Arrondissement** (H) | « Où regarder le match dans le 11e — Baromatch » (44); with 2 bars « Bars foot Paris 11e : où regarder le match — Baromatch » (54) | keep | Already right for « bar foot 11e » |
| **Other cities** (H) | « Où regarder le match à Lyon — Baromatch » (39) | keep | Marseille 44, Lille 40 |
| **Agenda** (G), open | « Calendrier de ton club de Ligue 1, sur iPhone et Android » (56) | « Calendrier Ligue 1 : ton club sur iPhone et Google Agenda » (57) | « calendrier Ligue 1 », « Google Agenda » |
| **English home** (J) | « Where to watch football in Paris — Baromatch » (44) | keep |  |
| **English match** (J), no bar | « RC Lens v Paris Saint-Germain: where to watch it in Paris » (57) | « RC Lens v PSG: kick-off time in Paris — Baromatch » (49) | True without a bar |
| English match, a Paris bar | same | « RC Lens v PSG: where to watch it in Paris — Baromatch » (53) | Only « PSG » is shortened, by a closed list in `en.json`: never the French short names (Naples, Séville, Francfort) |
| **English competitions** (J), no bar | « Premier League in Paris bars — Baromatch » (40); « Champions League nights in Paris — Baromatch » (44) | « Premier League kick-off times in Paris — Baromatch » (50); « Champions League kick-off times in Paris — Baromatch » (52) | True without a bar |
| English competitions, a Paris bar | same | « Where to watch the Premier League in Paris — Baromatch » (54); « Where to watch the Champions League in Paris — Baromatch » (56) | The words typed |
| **À propos** (A), open | « À propos de Baromatch : pourquoi l’appli existe » (47) | keep |  |
| **Presse** (B), open | « Presse et partenariats : le kit de Baromatch » (44) | keep |  |
| **Boutique** (C), open | « La boutique Baromatch — pièces pour les soirs de match » (54) | keep |  |
| **Testers** (D), open | « Deviens testeur Android de Baromatch » (36) | keep |  |
| **Guide** (D), open | « Comment trouver un bar qui diffuse le match — Baromatch » (55) | keep | The best title of the site for its question |
| **Comment on choisit** (D), open | « Comment Baromatch choisit les bars et les matchs » (48) | keep |  |
| **Captains** (D), open | « Deviens capitaine Baromatch de ton club, à Paris » (48) | keep |  |
| Not asked, open: poster, Pour les bars |  | keep |  |

### Descriptions

| Family | Today | Proposed |
|---|---|---|
| **Home** (K) | « Ton match passe où ce soir ? Baromatch, l’appli gratuite qui te trouve un bar qui le passe, à Paris. En test sur iPhone et Android. » (131) | « Ton match passe où ce soir ? Baromatch, l’appli foot gratuite qui te trouve un bar qui le diffuse, à Paris. En test sur iPhone et Android. » (138). Keep the end « à Paris. En test sur iPhone et Android. »: `appli.json` rewrites it on opening day |
| **Club** (G), open | « 6 matchs du PSG au programme, à l’heure de Paris, avec la compétition et le coup d’envoi. Le prochain : Lens – PSG, dimanche 3 janvier à 20:45. » (143) | « Le prochain match du PSG : Lens – PSG, dimanche 3 janvier à 20:45. Puis ses 5 matchs suivants, à l’heure de Paris, et son agenda pour ton téléphone. » (148). The answer comes first |
| Club, too long for 155 |  | « Le prochain match de Lille : Lille – Strasbourg, dimanche 3 janvier à 17:15. Puis ses 5 matchs suivants et son agenda, à l’heure de Paris. » (138) |
| Club without an agenda (not Ligue 1) | « 9 matchs d’Arsenal au programme, à l’heure de Paris, avec la compétition et le coup d’envoi. Le prochain : Crystal Palace – Arsenal. » (132) | « Le prochain match d’Arsenal : Crystal Palace – Arsenal, dimanche 27 décembre à 20:00. Puis ses 8 matchs suivants, à l’heure de Paris. » (133). One match after it: « Puis son match suivant » |
| **Competition** (G), open | « 36 matchs de la Ligue 1 au programme, à l’heure de Paris, avec les clubs, le jour et le coup d’envoi de chacun. » (111) | « Le prochain match de la Ligue 1 : Brest – OM, samedi 2 janvier à 17:00. Puis les 35 suivants, jour par jour, avec l’heure du coup d’envoi à Paris. » (146). Too long: « …jour par jour, à l’heure de Paris. » |
| **Agenda** (G), open | « Le calendrier des matchs de ton club de Ligue 1 dans l’agenda de ton iPhone ou de ton Android, à l’heure de Paris : il suit chaque changement d’horaire. » (152) | « PSG, OM, OL, un autre club ou toute la Ligue 1 : les matchs dans le calendrier de ton iPhone ou dans Google Agenda. Un horaire change, ton agenda suit. » (151). It counts on the new « Toute la Ligue 1 » calendar of b3/clubs; without it: « PSG, OM, OL ou un autre club de Ligue 1 : ses matchs dans le calendrier de ton iPhone ou dans Google Agenda. Un horaire change, ton agenda suit. » (144) |
| **Guide** (D), open | « Savoir quand se joue le match, trouver les bars qui le diffusent, vérifier avant de partir et arriver à l’heure : le guide pas à pas, sans rien inventer. » (153) | « Où voir le match de foot dans un bar ? Savoir l’heure, trouver un bar qui le diffuse, vérifier avant de partir : le guide en quatre étapes. » (139). Three places in the file; then « Mise à jour le », `dateModified` and the sitemap’s date change together |
| **À propos** (A), open | « Pourquoi Baromatch existe, ce que fait l’appli, où elle en est, Paris d’abord, les règles qu’on s’impose et qui la publie. » (122) | « Baromatch, l’appli gratuite pour voir le match de foot dans un bar à Paris : pourquoi elle existe, où elle en est, ses règles, et qui la publie. » (144). Three places in the file |
| **English match** (J) | « RC Lens v Paris Saint-Germain, Sun 3 Jan, 8:45 pm (Paris time). No Paris bar has listed it on Baromatch yet: kick-off in Paris time, and what’s next. » (149) | « RC Lens v PSG (Ligue 1), Sun 3 Jan, 8:45 pm (Paris time). No Paris bar has listed it on Baromatch yet: kick-off in Paris time, and what’s next. » (143) |

In all of these, « the next match » is the first whose kick-off is later than now (`prochainDe` in b3/clubs), never `joues[0]`: at 21:30 on 21 December the Premier League page would say « Le prochain : Chelsea – Aston Villa, à 21:00 ».

**Keep, word for word:**

- Ce soir: « Lundi 21 décembre : 2 matchs ce soir, à l’heure de Paris, puis les prochains matchs et les villes. Pas encore de bar pour les voir sur Baromatch. » (145)
- La semaine: « 13 matchs d’ici dimanche 27 décembre, à l’heure de Paris. Baromatch cherche ses premiers bars à Paris. » (102)
- Match: « Lens – PSG (Ligue 1), dimanche 3 janvier à 20:45 : ajoute-le à ton agenda, et les prochains matchs des deux clubs. Pas encore de bar sur Baromatch. » (147)
- Paris: « Le PSG, le Classique, les soirs de Ligue des champions : à Paris, le match se regarde aussi dans les bars, d’Oberkampf à la porte de Saint-Cloud. » (145)
- Arrondissement: « Paris 11e : les prochains matchs, à l’heure de Paris, et les bars de l’arrondissement qui les diffusent, dès qu’ils sont sur Baromatch. » (135)
- Lyon (Marseille 146, Lille 150): « À Lyon, le stade est à Décines et le match se regarde en ville : Presqu’île, pentes de la Croix-Rousse, Guillotière. Le guide des soirs de Gones. » (145)
- English home: « Premier League, European and PSG matches coming up, with kick-off in Paris time. No Paris bar is listed on Baromatch yet. » (121)
- English Premier League: « The Premier League matches in Baromatch’s calendar for the next two weeks, with kick-off in Paris time, one hour ahead of the UK. » (129)
- English Champions League: « The Champions League matches in Baromatch’s calendar for the next two weeks, with kick-off in Paris time. No Paris bar is listed for them yet. » (142)
- Presse: « Le kit de Baromatch, l’appli gratuite pour trouver un bar qui diffuse ton match à Paris : logos, écrans, affiche du film, texte à copier et contact. » (148)
- Boutique: « T-shirt, sweat, casquette, écharpe, tote bag et sous-bocks Baromatch pour les soirs de match. Choisis tes pièces dès maintenant, sans rien payer. » (145)
- Testers: « Teste Baromatch sur Android avant son ouverture : qui peut s’inscrire, ce que font les testeurs pendant au moins 14 jours, le formulaire. Rien n’est payé. » (154)
- Comment on choisit: « D’où viennent les matchs, qui met à jour les places, quand un bar apparaît sur le site, et ce que Baromatch refuse de montrer. » (126)
- Captains: « On cherche un capitaine par club à Paris : le fan qui organise les soirs de match de son groupe. Ce qu’il fait, qui peut l’être, comment te proposer. » (149)

## 3. The h1

One per page, one `<span>` per line, a real space between two spans (`titreEnLignes` does it: without it « prochain matchdu PSG »). A line break is shown by « / ».

| Family | Today | Proposed |
|---|---|---|
| Home (K) | « Ton match passe où ce soir ? Ici. » (33) | keep. The drawing of the coaster leaves the `<h1>`: its words (« Baromatch », « baromatch.fr ») are inside the title today, and it may become a link |
| Ce soir (F) | « Les matchs de ce soir » (21); a bar published, none tonight: « Où regarder le match ce soir » (28) | « Les matchs / de ce soir » in both cases. A bar tonight: « Où regarder / le match ce soir », keep |
| La semaine (F) | « Les matchs de la semaine » (24); with a bar « …et où les voir » (39) | keep: « Les matchs / de la semaine », then « et où les voir » smaller, visible |
| Match (E) | « Lens – PSG » (10); with a bar « PSG – OL : où regarder le match » (31) | keep: « Lens / PSG », then « : où regarder le match » smaller, visible |
| Club (G) | « Prochain match du PSG : date et heure (heure de Paris) » (54) | **« Le prochain match / du PSG »** (24). No match to come: « Les matchs / de Monaco ». A Paris bar: « Où regarder / les matchs du PSG / à Paris », keep |
| Competition (G) | « Ligue 1 : les prochains matchs et l’heure » (41) | **« Les matchs / de la Ligue 1 »** (24), always the same: the title says « ce week-end ». A Paris bar: « Où regarder / la Ligue 1 / à Paris » |
| Paris, arrondissement, city (H) | « Où regarder le match à Paris » (28), « …dans le 11e » (32), « …à Lyon » (27) | keep: « Où regarder / le match à Paris », « Où regarder le match / dans le 11e » |
| Agenda (G) | « Ton club dans ton agenda » (24) | keep: « Ton club / dans ton agenda » |
| English home (J) | « Where to watch football in Paris » (32) | keep: « Where to watch / football in Paris » |
| English match (J) | « RC Lens v Paris Saint-Germain: where to watch it in Paris » (57) | no bar: « RC Lens / v PSG »; a Paris bar: then « : where to watch it in Paris » smaller, visible |
| English competitions (J) | « Premier League in Paris bars » (28), « Champions League nights in Paris » (32) | no bar: « Premier League, / in Paris time » (29), « Champions League, / in Paris time » (31); a Paris bar: keep. Breadcrumb: « Premier League », not « Premier League in Paris bars » |
| À propos (A) | « Savoir où voir le match avant de sortir, et s’il reste une place. » (65) | keep, in three lines as in b3/apropos |
| Presse (B), Boutique (C) | « Tout pour parler de Baromatch » (29), « Porte le match. » (15) | keep |
| Testers, guide, comment on choisit (D) | « Deviens testeur Android » (23), « Comment trouver un bar qui diffuse le match » (43), « Comment on choisit les bars et les matchs » (41) | keep, in lines as in b3/petites |
| Captains (D) | « Capitaine Baromatch : organise les soirs de match de ton club à Paris » (69) | keep the words; « Capitaine / Baromatch », then the rest smaller and visible, as in b3/petites |

**« du, de, de l’, d’ ».** Read through `deDuNom` for the 116 clubs. Right: du PSG, de l’OM, de l’OL, de Lille, de Lens, de Monaco, de Nice, de Rennes, d’Arsenal, du Barça, du Havre, du Mans, de l’Inter, de l’AC Milan. Odd, on closed pages only: « de Torino FC », « d’Udinese Calcio », « du FC Union Berlin », « de Bologna FC 1909 »: the names below repair three of these four.

**Names a French fan says (Lead, `clubs.json`).** The file promises the names « tels qu’on les dit en France », but the open pages of the Bundesliga, Serie A, LaLiga and the Champions League show « 1. Mainz 05 », « 1. Köln », « Bologna 1909 », « Athens ». Tried with 19 names: Mayence, Cologne, Union Berlin, Hambourg, Elversberg, Paderborn, Bologne, Udinese, Sassuolo, Cagliari, Côme, Venise, Slavia Prague, Sparta Prague, PSV Eindhoven, AEK Athènes, Dinamo Zagreb, La Corogne, Athletic Bilbao. Each keeps its key (`"1-mainz-05": { "court": "Mayence", "slugs": ["1-fsv-mainz-05"] }`), so no address moves (compared: the same list), and the discs stay. The block is in section 9.

## 4. Structured data

| Page | There today, true | To add: property and value | From | What it brings |
|---|---|---|---|---|
| Home (K) | Organization (logo 1024 px, sameAs = X, contactPoint), WebSite, MobileApplication | WebSite `alternateName`: `"baromatch.fr"` | the domain | The second name Google may show; documented |
| Organization | logo and sameAs are complete | nothing until the owner has another profile | `marque.json` | The spec wants exactly the profiles of that file |
| Ce soir (F) | CollectionPage, BreadcrumbList, ItemList of the evening | nothing |  |  |
| La semaine (F) | CollectionPage, BreadcrumbList | ItemList « Les matchs de la semaine »: position, name, url of each match | `dansLaSemaine` | True, tiny: Google shows lists only for courses, films, recipes, restaurants |
| Match (E) | WebPage, BreadcrumbList; with a bar one Event per bar, `about` the SportsEvent with homeTeam and awayTeam | WebPage `about`: two SportsTeam, full name, `sport: "Football"` | `match.domicile.nom`, `match.exterieur.nom` | Names the two clubs without a SportsEvent; no visible result expected |
| Match, first bar (E) | Event: name, startDate, location with its address | Event `image`: the match’s own picture (`/matchs/…/partage.png`), never a generic one | `partage.mjs` | Asked by Google. Rewrites `generateur.spec.mjs:644`. Wait for the first bar |
| Club, competition (G) | CollectionPage (club: `about` SportsTeam), BreadcrumbList, ItemList | nothing |  |  |
| Arrondissement (H) | CollectionPage, BreadcrumbList ending with « 11e » | last name « Paris 11e » | `quartiers.mjs` | The trail reads alone. Google shows it on computers only since January 2025 |
| Boutique (C) | FAQPage alone | BreadcrumbList « Accueil > Boutique » |  | Like every other page |
| Cities (H), agenda (G), English (J), À propos, Presse, testers, guide, captains | complete | nothing |  |  |

**Refused, plainly:**

- Product, Offer, AggregateOffer, AggregateRating, Review, SearchAction, and the keys offers, aggregateRating, review, downloadUrl, installUrl: `seo.spec.mjs:42-43,148-149`, `referencement.spec.mjs:172-173`.
- A SportsEvent of its own on a match page: the data has no stadium (`referencement.spec.mjs:200-201`, `generateur.spec.mjs:638-639`). A bar as the place of the match: `validateur.mjs:129`.
- `sameAs` to anything but the profiles of `marque.json`, on any node (`marque.spec.mjs:31-47`): no Wikipedia page of a club.
- New keys on MobileApplication (`seo.spec.mjs:45,264`). `endDate`, `performer`: not known or not true.
- HowTo, new FAQ, VideoObject on Presse: no result shown by Google for them here (the FAQ since May 2026, says the October audit; the video rule: not verified today).
- Before the app opens, whether a bar night is an « event » for Google (it asks, since June 2025, for a physical place and the possibility to book): not verified. Test the first bar’s page in Search Console.

## 5. Links between pages

No new page, no « club and city » page. Counted in the body of the 534 published pages; the footer already links every club, competition and city.

| From | There today | Missing: « text » → address | Lot |
|---|---|---|---|
| Agenda | La semaine only: no club | done in b3/clubs: « La page de ton club : PSG », for the 18 clubs | G |
| Home | La semaine, one match, À propos, Presse, Pour les bars | « Comment trouver un bar qui diffuse le match » → guide; after the evening’s matches « Ton club : PSG, OM, OL, Lille, Lens, Monaco, Nice, Rennes » → the 8 clubs (spoken « Le prochain match du PSG »). Not tried: the page is being rebuilt | K |
| Match | its two clubs, its competition, Ce soir, La semaine, agenda, guide, English | « Où regarder le match à Paris » → /regarder-le-match/paris/ | E |
| Club | its matches, its competitions, agenda, guide, La semaine, its city (PSG, OM, OL, Lille) or Paris (the 108 others) | Lens, Monaco, Nice, Rennes: « Où regarder le match à Paris » | G |
| Competition | its clubs, its matches, guide, La semaine | « Où regarder le match à Paris » | G |
| City | Ce soir, Les villes, agenda; Paris: its 20 arrondissements, English | its club: « Les matchs du PSG », « Les matchs de l’OM », « Les matchs de l’OL », « Les matchs de Lille » | H |
| Arrondissement | the 19 others, Paris, six matches, La semaine | done in b3/villes: a link to /ce-soir/. The true neighbours first | H |
| Guide | 8 clubs, 8 competitions, Ce soir, La semaine, agenda, poster, Les villes | the promise « Où regarder le match ce soir » is gone in b3/petites; add « Où regarder le match à Paris » | D |
| Comment on choisit | À propos, Pour les bars | « Comment trouver un bar qui diffuse le match » → guide | D |
| Footer, column « Baromatch » | no link to the captains: one page of the site leads there (Confidentialité) | « Deviens capitaine Baromatch » → /capitaines.html. No written reason for its absence found: the lead decides | Lead |
| Ce soir, La semaine, English pages | complete | nothing |  |

Not to do: the same sentence about captains on the eight club pages (the 60 % rule broke when I tried it). « Barça bar Paris » can only be answered by a match page with two bars: the Barça page stays closed, by decision.

## 6. What each change breaks in the specs

Found by running the specs on a private copy with every proposal applied.

| Change | Lines that break | Write instead, at least as strict |
|---|---|---|
| Clubs: title and h1 | `clubs.spec.mjs` 132, 139, 140, 141, 142, 143, 145, 166 · `suivre.spec.mjs` 117, 209, 210, 212 · `generateur.spec.mjs` 792, 861 | For every club with a match to come: the exact title pattern (or its shorter forms), h1 = « Le prochain match » + `de`; none to come: « Les matchs » + `de`; the full name written once in the page |
| Clubs with a Paris bar | `clubs.spec.mjs` 153 · `suivre.spec.mjs` 57 · `generateur.spec.mjs` 856, 876 | The new exact title; the h1 keeps its words |
| Competitions | `suivre.spec.mjs` 214, 215 · `generateur.spec.mjs` 857 | The new exact title and h1, and the week-end case |
| Agenda | `agenda.spec.mjs` 416, 417 | The new exact texts |
| Ce soir | `ce-soir.spec.mjs` 129, 183, 351 · `generateur.spec.mjs` 839 | Both ways: « où » in the title and h1 if, and only if, a bar shows a match tonight |
| La semaine with a bar | `generateur.spec.mjs` 721, 722, 838 | The new exact title |
| Home title | `seo.spec.mjs` 24 (read at 221) | The new exact title |
| Home: the drawing leaves the h1 | `accueil.spec.mjs` 56; also `accueil-premier-ecran.spec.mjs` 54, 60 and `seo.spec.mjs` 465 if the grid is not laid again | The h1 holds text only, no svg |
| h1 in lines, all pages | `clubs.spec.mjs` 24 · `suivre.spec.mjs` 126, 164 · `generateur.spec.mjs` 592, 778, 852, 982 read an empty h1 | One reader without tags; it fails when the h1 is empty |
| Footer: captains | `tests/outils/pied.mjs`, list `PIED` (else `anglais` 115, `confiance` 285, `pages-de-texte` 18, `pour-les-bars` 215) | One line in the list; `npm run cadre` |
| English: « PSG » | `anglais.spec.mjs` 140, 141, 142, 144, 149, 183, 421 · `generateur.spec.mjs` 938, 939, 947 | The same assertions with « PSG » |
| English titles without a bar | none | Add: no « where to watch » and no « bars » in the title and h1 without a Paris bar |
| First bar: Event image | `generateur.spec.mjs` 644 | The image is that of this match, never another |

**Break nothing:** the French names, « de foot » in the shared sentence, the list of La semaine, `about` on a match, `alternateName`, the breadcrumbs, every link of section 5 except the footer, the guide, À propos, the English titles with a bar.

## 7. Only the owner can do it

1. The first bars’ written yes: one bar opens Ce soir, La semaine and its city; two that show the same match open that match.
2. Search Console for the domain: send `sitemap.xml`, ask for the guide, the PSG and the Ligue 1 pages, then import into Bing. If an address in `/.labo/` is listed, say it.
3. Real profiles (LinkedIn, Instagram, TikTok): their address goes in `marque.json`, then in the structured data.
4. Real links: the press page to journalists, the badge and the weekly poster to bars, the site on his own profile. Never a paid link.
5. Once a month, the questions people typed (Search Console, « Performances »): those that come back can be answered on the site.

## 8. How this was checked

- Every proposal was applied to a private copy of the site and the pages were built in memory with the real lists of 21 December: none is refused. 115 clubs (titles 45 to 60, descriptions 81 to 155), 8 competitions, 62 matches, 32 English matches, 25 cities and arrondissements. The longer agenda text (« toute la Ligue 1 ») was only counted.
- Run on that copy: about 35 specs, among them suivre, clubs, quartiers, agenda, generateur, ce-soir, anglais, referencement, maillage, verite, marque, seo, accueil. Not run: partage, pages-generees, pages-generees-jour, cadre, actions, mesure, budget-vitesse, insignes, texte-agrandi, accueil-nuit.
- Not verified: any search volume or rank. The words put first (« foot », « calendrier », « programme ») are my reading of what people type; Search Console will say. Also not verified: what Google does with the drawing inside the home’s h1; « de foot » on the first screen of the new pages.
- Tools, in `/tmp/labo/`: `reste.mjs <worktree>` prints what is left of this file on a branch; `tetes.mjs <worktree> vrai|scenario|unbar <path pattern>` prints titles, descriptions and h1 with their lengths; `soixante.mjs <worktree>` gives the 60 % rule; `appliquer.py` holds each change as code (to read, not to run). They need `vraies-listes/` (the public lists of 21 December), which is also the second case of point 2.
- Google pages behind the advice (read through search extracts, not in full): [title links](https://developers.google.com/search/docs/appearance/title-link), [spam policies](https://developers.google.com/search/docs/essentials/spam-policies), [site names](https://developers.google.com/search/docs/appearance/site-names), [events](https://developers.google.com/search/docs/appearance/structured-data/event), [lists](https://developers.google.com/search/docs/appearance/structured-data/carousel), [breadcrumbs](https://developers.google.com/search/blog/2025/01/simplifying-breadcrumbs).

## 9. The texts, ready to paste

Keys of my trial: keep those that exist, name the new ones as you like. When several descriptions are given, the first that holds in 155 is used (`description(…)` already does it).

`generateur/contenu/suivre.json`

```json
"titreProchain": "Prochain match {de} : date, heure et calendrier",
"titreProchainCourt": "Prochain match {de}",
"titreParis": "Regarder les matchs {de} dans un bar à Paris",
"descriptionSansBar": "Le prochain match {de} : {prochain}. {suite}, à l’heure de Paris, et son agenda pour ton téléphone.",
"descriptionSansBarMoyenne": "Le prochain match {de} : {prochain}. {suite} et son agenda, à l’heure de Paris.",
"descriptionSansAgenda": "Le prochain match {de} : {prochain}. {suite}, à l’heure de Paris, avec la compétition et le coup d’envoi.",
"descriptionSansBarCourte": "Le prochain match {de} : {prochain}. {suite}, à l’heure de Paris.",
"suite": "Puis ses {n} matchs suivants",
"suiteUn": "Puis son match suivant",
"titreCompetitionProchains": "{competition} : programme des prochains matchs",
"titreCompetitionWeekEnd": "{competition} ce week-end : programme et horaires",
"titreCompetitionSemaine": "{competition} cette semaine : programme et horaires",
"titreCompetitionParis": "Regarder {nom} dans un bar à Paris",
"descriptionCompetitionSansBar": "Le prochain match de {nom} : {prochain}. {suite}, jour par jour, avec l’heure du coup d’envoi à Paris.",
"descriptionCompetitionCourte": "Le prochain match de {nom} : {prochain}. {suite}, jour par jour, à l’heure de Paris.",
"suiteCompetition": "Puis les {n} suivants",
"suiteCompetitionUn": "Puis le suivant",
"phrase": "La Ligue des champions (Champions League) est la première des trois coupes d’Europe des clubs."
```

`{prochain}` is « Lens – PSG, dimanche 3 janvier à 20:45 »; `{n}` counts the matches after it. The agenda is only promised to a Ligue 1 club.

`generateur/contenu/agenda.json`, `page.titre` and `page.description`: the two texts of section 2.

`generateur/contenu/textes.json` and `generateur/ce-soir.mjs`

```js
// textes.json : premiersBars.titreCeSoir = "Matchs de foot ce soir" ; semaine.titrePage = "Les matchs de foot de la semaine et où les voir — Baromatch"
// ce-soir.mjs : « où » seulement quand un bar montre un match ce soir (avecBars), jamais parce qu’un bar est publié (sansAucunBar)
const titreDuSoir = avecBars.length ? t.titre : textes.premiersBars.ceSoir;      // le h1
const titreCourt = avecBars.length ? t.titre : textes.premiersBars.titreCeSoir;  // la base du <title>
```

`generateur/contenu/en.json`

```json
"noms": { "psg": "PSG" },
"premierLeague": { "titre": "Premier League in Paris bars", "titrePage": "Where to watch the Premier League in Paris", "titreSansBar": "Premier League, in Paris time", "titrePageSansBar": "Premier League kick-off times in Paris" },
"championsLeague": { "titre": "Champions League nights in Paris", "titrePage": "Where to watch the Champions League in Paris", "titreSansBar": "Champions League, in Paris time", "titrePageSansBar": "Champions League kick-off times in Paris" },
"match": { "titreH1": "{match}: where to watch it in Paris", "titrePageSansBar": "{match}: kick-off time in Paris" }
```

`titre`: the h1 with a bar; without a bar, the h1 of a match is its two names.

`generateur/contenu/clubs.json` (the key is the one in today’s addresses: never another)

```json
"1-mainz-05": { "court": "Mayence", "slugs": ["1-fsv-mainz-05"] },
"1-koln": { "court": "Cologne", "slugs": ["1-fc-koln"] },
"1-union-berlin": { "court": "Union Berlin", "de": "de l’Union Berlin", "slugs": ["1-fc-union-berlin"] },
"hamburger": { "court": "Hambourg", "slugs": ["hamburger-sv"] },
"07-elversberg": { "court": "Elversberg", "slugs": ["sv-07-elversberg"] },
"paderborn-07": { "court": "Paderborn", "slugs": ["sc-paderborn-07"] },
"bologna-1909": { "court": "Bologne", "slugs": ["bologna-fc-1909"] },
"udinese-calcio": { "court": "Udinese", "de": "de l’Udinese", "slugs": ["udinese-calcio"] },
"sassuolo-calcio": { "court": "Sassuolo", "slugs": ["us-sassuolo-calcio"] },
"cagliari-calcio": { "court": "Cagliari", "slugs": ["cagliari-calcio"] },
"como-1907": { "court": "Côme", "slugs": ["como-1907"] },
"venezia": { "court": "Venise", "slugs": ["venezia-fc"] },
"slavia-praha": { "court": "Slavia Prague", "de": "du Slavia Prague", "slugs": ["sk-slavia-praha"] },
"sparta-praha": { "court": "Sparta Prague", "de": "du Sparta Prague", "slugs": ["ac-sparta-praha"] },
"eindhoven": { "court": "PSV Eindhoven", "de": "du PSV Eindhoven", "slugs": ["psv-eindhoven"] },
"athens": { "court": "AEK Athènes", "de": "de l’AEK Athènes", "slugs": ["aek-athens-fc"] },
"dinamo": { "court": "Dinamo Zagreb", "de": "du Dinamo Zagreb", "slugs": ["gnk-dinamo"] },
"deportivo-de-coruna": { "court": "La Corogne", "de": "de La Corogne", "slugs": ["rc-deportivo-de-a-coruna"] },
"athletic-club": { "court": "Athletic Bilbao", "de": "de l’Athletic Bilbao", "slugs": ["athletic-club"] },
```
