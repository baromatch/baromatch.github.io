# Audit SEO et vitesse de baromatch.fr — décembre 2026

Fait le soir du 16 décembre 2026, sur le site en ligne (`https://baromatch.fr`) et sur le dépôt à
l’état de `main` de 18 h 09. Il complète l’audit d’octobre (`SEO-AUDIT-2026-10`) et ne refait rien de ce qu’il a réglé : la
liste des pages de Google lues, les garde-fous (8 clubs, 8 compétitions, noindex sous 2 matchs à venir, aucun titre qui
promet un bar sans bar), le plan du site, hreflang. Chaque constat dit ce qu’on a vu, l’effet (fort, moyen, faible), le
correctif et qui le fait.

## En bref

1. **Le site est propre et rapide en ligne.** Chaque page indexable a un titre, une description, une adresse canonique et un
   seul h1 corrects ; les 31 adresses du plan du site répondent 200 ; le http → https et le www → baromatch.fr redirigent
   (301) : le point I9 d’octobre est **vérifié**. En ligne, l’accueil fait 100 de vitesse sur téléphone, 1,7 s pour le plus
   gros élément, 156 Ko transférés.
2. **Sur le moteur testé, aucune de nos 11 recherches n’a montré baromatch.fr, et rien ne dit que ce soit une panne.** Les pages qui
   répondraient le mieux à « où voir PSG OM dans un bar à Paris », « bar pour voir le match ce soir », « bar foot Paris » ou à un
   arrondissement (la page du match, « Ce soir », la ville, l’arrondissement) sont en noindex tant qu’aucun bar n’est publié, comme
   la règle du site le veut. C’est un seul moteur à une seule heure, pas Google (voir plus bas) ; l’indexation réelle est **non mesurée**.
   Le levier le plus fort est le premier bar publié, pas un réglage.
3. **Un défaut à corriger vite : `.labo/`.** Neuf pages de travail (trois pistes de l’accueil, de « Pour les bars » et de
   « Presse ») sont servies en ligne, **sans noindex** et sans être fermées par `robots.txt` : chacune a bien une adresse canonique vers la vraie page,
   ce qui limite le risque de doublon, mais elles restent lisibles par Google. À régler par le travail en cours sur le visuel et
   le mainteneur du site ; je n’y touche pas.
4. **La mesure d’audience est prête, éteinte.** Pour l’allumer : deux gestes chez GoatCounter, puis le code du compte
   dans `marque.json` ; sa décision change une décision en vigueur (aucune mesure d’audience) : c’est la première de ses deux questions.
5. **Le plan** (plus bas) classe dix actions : trois sont au propriétaire (les premiers bars, Search Console et Bing, la mesure),
   les autres attendent #74, #75 ou le travail sur le visuel.

## Comment cet audit a été fait

- **En ligne** : un script d’exploration (`lighthouse/`, que git ignore) lit `sitemap.xml` et `robots.txt` tels que GitHub Pages les
  sert, les redirections, puis suit les liens depuis l’accueil (8 requêtes à la fois). La machine joint baromatch.fr : rien n’a
  été lu en local pour cette partie. Deux réponses 503 passagères pendant l’exploration (une page `.labo/`, une page de match passé) ont
  été relues : 200. Le fichier de résultats (JSON) a servi à vérifier chaque nombre ci-dessous.
- **Vitesse** : Lighthouse 13.5, téléphone, une mesure à la fois, **3 passages par page, médiane**, le site servi en local comme
  `tests/outils/lighthouse.mjs` le sert (même serveur, mêmes options, cache de 600 s). Ce serveur **ne compresse pas** : les Ko
  du tableau local sont des octets bruts, pas ceux que le budget du site compte (octets transférés, compressés). J’ai donc aussi
  mesuré **en ligne** l’accueil, « Pour les bars » et la page du PSG (3 passages chacun, même réglage) : c’est ce que vit un fan.
- **Ce que les tests gardent déjà** : une exécution verte de `tests/seo.spec.mjs`, `tests/referencement.spec.mjs` et
  `tests/liens.spec.mjs` : **163 tests passés** (121 + 21 + 21). `seo.spec` lit les 16 pages de `tests/outils/pages.mjs` (titre,
  description, canonique, un h1, aperçu de partage, données structurées, plan, hreflang) ; `liens.spec` suit les liens de 20 pages
  (les 15 de cette liste hors la page du lien de tablée, plus Agenda, Ce soir, l’affiche, un club et une compétition) ;
  `referencement.spec` rejoue le scénario de bars inventés (les pages générées, deux fois). Je n’ai donc pas re-parcouru ces
  contrôles : le script ne cherche que ce qu’aucun test ne voit (codes réels, redirections, fichiers servis, profondeur,
  orphelines).
- **Un seul moteur** pour « ce que trouve un fan » : un moteur de recherche (pas Google), à 19 h, un soir de semaine. Ce n’est pas Google.
- **Hors de portée** : Search Console, Bing Webmaster Tools et tout outil réservé au propriétaire : **non mesuré** (impressions, clics,
  pages indexées, requêtes réelles, Signaux Web essentiels mesurés chez les visiteurs).

## 1. La vitesse, avant tout changement

Seuils du site (téléphone) : performance 98 ou plus, plus gros élément sous 2,5 s, CLS 0, accessibilité 100. Seuils « bons » de Google :
plus gros élément ≤ 2,5 s, CLS ≤ 0,1 ; le temps de blocage total (TBT) tient lieu d’INP dans le laboratoire.

**A. Sur la machine de travail, servi en local sans compression (la référence de cet audit)**

| Page | Perf. | Access. | Plus gros élément | CLS | TBT | Ko (bruts) |
|---|---|---|---|---|---|---|
| Accueil `/` | 95 | 100 | 2,56 s | 0 | 63 ms | 285 |
| `pour-les-bars.html` | 98 | 100 | 2,25 s | 0 | 0 ms | 321 |
| Une page de match (`/matchs/lyonnes-hacken-feminines-2026-12-16/`) | 96 | 100 | 2,55 s | 0 | 0 ms | 250 |
| Un club (`/matchs/club/psg/`) | 98 | 100 | 2,25 s | 0 | 0 ms | 242 |
| `/ce-soir/` | 95 | 100 | 2,71 s | 0 | 0 ms | 306 |
| `/en/` | 95 | 100 | 2,70 s | 0 | 0 ms | 303 |
| Page d’un bar de l’exemple (`/bar/le-zinc-des-amis-paris-11/`) | 98 | 100 | 2,26 s | 0 | 0 ms | 223 |

Passages (perf. / plus gros élément en ms) : accueil 95/2556, 95/2705, 96/2557 ; pour-les-bars 98/2253, 98/2253, 99/2102 ; match
96/2557, 97/2252, 96/2553 ; club 98/2252, 98/2253, 98/2253 ; ce-soir 95/2707, 95/2706, 96/2555 ; en 95/2703, 95/2703,
96/2553 ; bar 99/2182, 98/2261, 98/2255. Accessibilité 100 et CLS 0 sur les 21 passages.

**B. En ligne, `https://baromatch.fr`, 3 passages chacun (ce que Google et un fan voient, avec la compression de GitHub Pages)**

| Page | Perf. | Plus gros élément | CLS | TBT | Ko transférés |
|---|---|---|---|---|---|
| Accueil | 100, 100, 100 | 1,65 à 1,71 s | 0 | 0 à 52 ms | 156 |
| `pour-les-bars.html` | 100, 100, 100 | 1,59 à 1,63 s | 0 | 16 à 46 ms | 167 |
| Page du PSG | 100, 100, 100 | 1,51 à 1,53 s | 0 | 0 ms | 137 |

`/b/<nom>` (par exemple `/b/le-zinc`) : **HTTP 404**, page « Page introuvable », `noindex` : voulu (le lien d’une tablée ou d’un bar
qui n’existe pas ne doit pas entrer dans l’index). Pas de Lighthouse sur cette adresse.

| # | Constat | Effet | Correctif · qui |
|---|---|---|---|
| V1 | En ligne, toutes les pages mesurées tiennent la barre du site et les seuils « bons » de Google (plus gros élément ≤ 2,5 s, CLS 0, TBT ≤ 52 ms, accessibilité 100). | Aucun frein de vitesse pour un fan. | Rien à faire. |
| V2 | En local sans compression, **quatre pages passent sous la barre** : l’accueil (95, 2,56 s), une page de match (96, 2,55 s), « Ce soir » (95, 2,71 s), `/en/` (95, 2,70 s). L’audit d’octobre mesurait 98 à 99 et 2,1 à 2,4 s sur toutes les pages. La cause est visible : la page d’accueil fait 81 Ko de HTML brut (la semaine y est écrite), 105 Ko de police, trois feuilles de style qui bloquent l’affichage ; sans compression, tout arrive plus tard. | Moyen pour la barre du site, **faible pour un fan** (en ligne : 100 et 1,7 s). Le budget du dépôt (`tests/budget-vitesse.spec.mjs`) compte les octets transférés : il est vert. | Mesurer aussi en ligne avant chaque PR qui touche l’accueil. Le serveur local de `tests/outils/serveur.mjs` pourrait compresser comme GitHub Pages : question pour le mainteneur des outils (après #75). Rien de plus à faire. |
| V3 | « Ce soir » et `/en/` sont les plus lourdes (306 et 303 Ko bruts) : la liste des matchs est écrite dans le HTML. | Faible tant que la liste reste courte. | À surveiller après #75 (le générateur). |

## 2. Ce que trouve un robot : le site en ligne

L’exploration a lu **270 pages** depuis l’accueil (toutes en 200) ; le dépôt compte **486 fichiers HTML** (`git ls-files`) : **216
orphelines**, c’est-à-dire des pages qu’aucun lien ne rejoint depuis l’accueil. Profondeur de clic (nombre de clics depuis
l’accueil) : 1 page à 0, 38 à 1, 203 à 2, 28 à 3 ; la plus profonde est une page de match en anglais.

| # | Constat | Effet | Correctif · qui |
|---|---|---|---|
| E1 | **Redirections** : `http://baromatch.fr/`, `http://www.baromatch.fr/` et `https://www.baromatch.fr/` répondent **301** vers `https://baromatch.fr/` ; `/matchs/club/psg` → `/matchs/club/psg/` (301) ; une adresse inconnue répond **404**. | Conforme : ferme le point I9 d’octobre. | Rien à faire. |
| E2 | `robots.txt` : 200, `text/plain`, ferme `/tests/`, `/generateur/`, `/docs/`, les fichiers d’outils et l’état ; ne ferme aucune page en noindex ni aucune page publiée ; indique le plan du site. `sitemap.xml` : 200, `application/xml`, **31 adresses, chacune avec `lastmod`, toutes en 200** ; ce sont exactement les 31 pages que l’exploration voit sans noindex. | Conforme. | Rien à faire (testé par `tests/seo.spec.mjs`). |
| E3 | `/index.html` et `/a-propos` (sans `.html`) répondent 200 comme la page elle-même. | Deux adresses pour une page ; la balise canonique règle la question (comme I10). | Rien à faire. |
| E4 | **Orphelines** (216) : 141 pages de matchs passés (noindex, gardées 30 jours avant de disparaître : I8), 1 de plus relue après un 503 (noindex), 63 pages de matchs en anglais (noindex, que seules les pages de matchs à venir relient), la page 404 (noindex), **9 pages de `.labo/`** et `tests/outils/story-baromatch.html`. | Les 205 premières : sans effet (noindex, voulu). | — |
| E5 | **`.labo/` : 9 pages (`piste-a`, `piste-b`, `piste-c`, chacune avec `index.html`, `pour-les-bars.html`, `presse.html`) servies en 200, sans balise noindex, hors du plan du site, hors de `robots.txt`.** Elles sont des copies de l’accueil, de « Pour les bars » et de « Presse » : Chacune porte une adresse canonique vers la vraie page (accueil, « Pour les bars », « Presse »), ce qui limite le risque de doublon. | **Moyen** : Google peut lire et garder ces pages de travail, même si leur canonique le décourage. | Retirer le dossier du site, ou ajouter noindex à chaque page, à la fin du travail sur le visuel, et ne pas les fermer par `robots.txt` (Google doit lire le noindex). **Le mainteneur du site** ; plan seulement ici. **Fait le 23 décembre 2026** : le dossier n’est plus sur le site, ni sa ligne dans `robots.txt` (un moteur lit le 404, et oublie ces adresses). |
| E6 | `tests/outils/story-baromatch.html` est servi (200, sans noindex) ; `robots.txt` ferme `/tests/`, donc Google ne peut pas lire un noindex dessus ; aucun lien n’y mène. | Faible. | Le retirer du dépôt, ou le sortir de `tests/` : mainteneur des outils. |
| E7 | **Aucune page de bar publiée** : le dossier `/bar/` n’existe pas en ligne, ni `/b/<nom>` (404). | Voulu : aucun accord écrit. | Rien à faire ; le gabarit est mesuré sur l’exemple (V1, tableau A). |

## 3. Les recherches d’un soir de match, et la page qui doit répondre

« Position » = place de baromatch.fr dans les 10 premiers résultats du moteur de recherche testé (11 recherches, une fois chacune,
19 h, un seul moteur, pas Google). Dans chaque cas, la recherche renvoie 12 à 17 résultats : **baromatch.fr n’est dans aucun, à aucune
place**. Une recherche `site:baromatch.fr` ne renvoie aucune page du domaine non plus (le moteur ignore l’opérateur : elle ne prouve rien sur
l’index). Je ne dis pas qui répond à ces recherches.

| La recherche du fan | La page qui doit répondre | Ce qu’elle a | Ce qui manque | Position |
|---|---|---|---|---|
| « où voir PSG OM dans un bar à Paris » | La page du match (`/matchs/<club>-<club>-<date>/`) | Date, heure de Paris, lien vers l’agenda, « Préviens-moi ». **noindex** (un bar publié nécessaire ; il en fallait 2 avant le 30 décembre). Aucun PSG – OM à venir n’est au programme aujourd’hui. | Un bar publié qui le diffuse. | non trouvé |
| « où voir les matchs du PSG dans un bar » | `/matchs/club/psg/` (indexable, au plan) | Prochains matchs, heures de Paris, agenda. Titre « Matchs du PSG : quand les regarder » (« quand », car aucun bar). | Un bar : le titre promet « quand », la recherche veut « où ». | non trouvé |
| « bar pour voir le match ce soir » | `/ce-soir/` (noindex) et l’accueil | L’accueil montre les vrais matchs du soir et le compte à rebours ; sa description dit « trouve un bar qui le diffuse à Paris ». Le h1 de l’accueil (« Ton match. Ton bar. Ce soir. ») ne dit pas « bar pour voir le match ». | Un bar ; sans bar, « Ce soir » reste noindex (règle I3). | non trouvé |
| « bar pour voir le match Paris 11e » | `/regarder-le-match/paris/11e/` (noindex) | Titre et h1 « Où regarder le match dans le 11e ». | 2 bars publiés dans l’arrondissement. | non trouvé |
| « bar foot Paris » | `/regarder-le-match/paris/` (noindex) ; sinon le guide (indexable) | Le guide dit comment trouver un bar qui diffuse le match, sans lieu. | Un bar à Paris ; le guide ne vise pas Paris dans son titre. | non trouvé |
| « diffuser les matchs dans mon bar » | `pour-les-bars.html` (indexable) | « Les soirs de match, ton bar sur Baromatch » ; Gratuit pendant le lancement ; demande de bar. | La recherche, dans les résultats lus, porte surtout sur les droits de diffusion : Baromatch ne les vend pas et ne doit pas les promettre. La page ne dit pas « Paris » dans son titre. | non trouvé |
| « attirer du monde les soirs de match à Paris » | `pour-les-bars.html` | idem | Une phrase qui dit ce que le bar gagne, sans chiffre inventé (aucun bar publié). | non trouvé |
| « Baromatch presse » | `presse.html` (indexable) | Titre « Presse et partenariats : le kit de Baromatch ». | — | non trouvé : la recherche renvoie des machines à presser |
| « Baromatch partenariat » | `presse.html` | idem | Pas de place de marque partenaire tant qu’aucune offre n’existe (décision en vigueur) : la page ne doit rien promettre de plus. | non trouvé |
| « Baromatch » | L’accueil | Titre « Baromatch — Trouve un bar qui diffuse ton match, à Paris » ; WebSite et Organization. | Rien d’autre ne dit que ce nom est le nôtre : le moteur propose d’autres noms proches. | non trouvé |
| « where to watch the match in a Paris bar » | `/en/` (noindex) ; `/en/for-bars/` est indexable mais s’adresse aux bars | Titre « Where to watch football in Paris — Baromatch ». | Un bar à Paris ; aucune page anglaise indexable ne répond à un fan. | non trouvé |

| # | Constat | Effet | Correctif · qui |
|---|---|---|---|
| R1 | Sur les 6 recherches de fans (match, club, « ce soir », arrondissement, « bar foot Paris », anglais), **aucune page indexable de Baromatch ne répond à la question d’un fan** : les réponses (match, « Ce soir », ville, arrondissement, page anglaise) sont en noindex tant qu’aucun bar n’est publié. | **Fort** : sans ces pages, la recherche d’un fan ne peut pas mener à une réponse du site (le trafic réel est **non mesuré**). | Le **premier bar publié** (accord écrit) ouvre « Ce soir », la semaine, la ville ; un arrondissement à partir de 2 bars ; un match dès qu’un bar le diffuse (il en fallait 2 avant le 30 décembre). **Propriétaire.** Rien ne remplace cela sans lever une règle du site (voir la question 2). |
| R2 | Une recherche « Baromatch » ne ramène pas le site ; **le nom ressemble à d’autres mots** (le moteur propose un nom proche). On ne peut pas savoir ici si le site est indexé du tout. | Moyen. | Search Console (le propriétaire) dit quelles pages sont indexées : **non mesuré**. Ensuite, des liens vers le site depuis des pages vraies (la liste du propriétaire, partie 5). |
| R3 | « Diffuser les matchs dans mon bar » est, dans les résultats lus, une question de droits de diffusion. | Faible : une page « Pour les bars » ne doit pas y répondre. | Garder le texte actuel ; ne rien promettre sur les droits. |

## 4. La conversion : le premier écran à 390 × 844

Mesuré avec Chromium (téléphone, 390 × 844, texte à 100 %). « Action » = ce que la page veut du visiteur. Tout le bandeau du haut porte
**« Préviens-moi quand Baromatch arrive »** (entre 15 et 59 px du haut) sur les pages françaises faites par le cadre commun.

| Page | h1 | Répond à la recherche ? | Action au premier écran |
|---|---|---|---|
| Accueil | « Ton match. Ton bar. Ce soir. » | En partie : dit le projet, pas le mot « bar pour voir le match ». Le bloc dessous répond (matchs du soir, compte à rebours). | **Oui** : « Préviens-moi » en haut et le champ « Me prévenir » de 704 à 748 px, dans le premier écran, qui fait 844 px (mesuré en ligne le 17 déc.). |
| « Pour les bars » | « Les soirs de match, ton bar sur Baromatch. » | Oui pour un bar qui cherche un client ; pas de « Paris ». | **Oui** : « Proposer mon bar » à 499 px. |
| Presse | « Tout pour parler de Baromatch » | Oui. | Contact, pas d’action de conversion ; « Proposer mon bar » à 586 px. |
| Club (PSG) | « Matchs du PSG : quand les regarder » | Oui pour « quand » ; pas pour « où dans un bar ». | **Oui** : « L’appli arrive bientôt : préviens-moi » à 782 px, « Préviens-moi » en haut. |
| Match | « La Saint-Pierre de Milizac – PSG » | Oui (le match) ; la page ne dit pas où le voir. | « Préviens-moi » en haut seulement (l’autre est à 3 980 px). |
| « Ce soir » | « Les matchs de ce soir » | Oui. | « Préviens-moi » en haut seulement. |
| `/en/` | « Where to watch football in Paris » | Oui. | **Non** : le bandeau n’a pas d’action ; « Suggest your bar » est à 4 836 px et « Notify me » à 5 519 px. |
| `/en/for-bars/` | « Match nights, your bar on Baromatch. » | Oui. | Aucune action visible sans faire défiler (voir #74, qui tient cette page). Son menu reste en français (« Ce soir », « La semaine », « Pour les bars », « À propos »), avec la note « The rest of baromatch.fr is in French » : choix assumé. |
| Guide | « Comment trouver un bar qui diffuse le match » | Oui. | « Préviens-moi » en haut. |
| Arrondissement (11e) | « Où regarder le match dans le 11e » | Oui. | **Oui** : « L’appli arrive bientôt : préviens-moi » à 584 px. |

| # | Constat | Effet | Correctif · qui |
|---|---|---|---|
| C1 | `/en/` n’a aucune action visible sans faire défiler (ni « Suggest your bar » ni « Notify me » n’est dans le premier écran). | Moyen quand elle sera indexable (un fan anglophone arrive sans rien à faire). | Ajouter l’action du bandeau comme sur les pages françaises : **après #75** (le générateur). |
| C2 | Le h1 de l’accueil ne dit pas ce qu’est Baromatch (c’est une phrase de marque). Le titre et la description le disent, le premier écran non : l’appli, le bar, le match sont dans le texte sous le bloc. | Moyen pour « Baromatch » et « bar pour voir le match ». | Une ligne sous le h1 : « L’appli pour trouver un bar qui diffuse ton match, à Paris. » **Après la PR #77 (les films)** (elle tient `index.html` et `accueil.*`). |
| C3 | Page d’un match : aucun bouton plein au premier écran (déjà vu par l’audit de la PR #73), « Préviens-moi » du bandeau seul. | Moyen. | **Après #75**. |

## 5. La marque dans un résultat et dans un partage

| Élément | Ce qu’on voit | Ce qu’un fan comprend en un coup d’œil | Correctif · qui |
|---|---|---|---|
| Titre de l’accueil | « Baromatch — Trouve un bar qui diffuse ton match, à Paris » (56 caractères) | **Oui** : ce qu’est Baromatch, et où le clic mène. Remarque : il promet « un bar » alors qu’aucun bar n’est publié ; la description dit « Baromatch arrive bientôt ». | Garder : c’est le titre de la marque, pas celui d’une page qui promet un bar précis ; la description dit que l’appli arrive bientôt. |
| Description de l’accueil | « Choisis le match de ce soir, trouve un bar qui le diffuse à Paris, garde ta place et retrouve ta soirée dans ton album. Baromatch arrive bientôt. » (145) | Oui, avec « arrive bientôt ». | Garder. |
| Nom du site | `WebSite` : `name` « Baromatch », `og:site_name` « Baromatch » : identiques sur toutes les pages. Pas de `alternateName`. | Oui. | Rien à ajouter : un autre nom serait inventé. |
| Icône (favicon) | `favicon.svg` (carré sombre, le logo), `favicon.ico` en 16 et 32 px, `apple-touch-icon.png` en 180 px. Google demande une icône dont la taille est un multiple de 48 px (48, 96, …) ; un SVG est accepté. | Lisible : un carré sombre avec le logo ambre. | Ajouter une icône de 48 px à `favicon.ico` : visible dans les résultats, **plan seulement** (jamais d’ambre ajouté). **Après le feu vert de S1** (icônes et logo). |
| Aperçu de partage | `og:image` : une image de 1 200 × 630 (logo, « Ton match. Ton bar. Ce soir. », `baromatch.fr`) sur toutes les pages sauf les matchs (carte propre à chaque match), « Ce soir », l’affiche de la semaine et les villes. Texte alternatif : il décrit l’image. | On voit le nom et le slogan : **pas ce que fait l’appli** (aucune ligne « bar qui diffuse le match »). | Une image dont la phrase dit ce que fait l’appli : **plan seulement**, par le travail sur le visuel, puis le propriétaire la voit avant tout changement. |
| Aperçu d’un club ou d’une compétition | Même image que l’accueil. | Un fan qui partage la page du PSG voit le logo Baromatch, pas le club. | Une carte par club : après #75 (le générateur), jamais avec un écusson. |
| Page « Pour les bars » | Carte propre (la Console, « Exemple »). | Oui : c’est une page pour bars. | Garder. |
| `theme-color` | Crème `#FAF7F1` sur les pages du jour, sombre `#0A0B10` sur la boutique, le guide et les pages d’information ou légales. | Cohérent avec la page. | Plan seulement. |

## 6. Données structurées, liens, images

Vérifiés par les tests (voir « Ce que les tests gardent ») : canonique, un h1, titres et descriptions uniques, Open Graph et X, JSON-LD
(accueil : Organization, WebSite, MobileApplication sans note ni prix ; « Pour les bars » : fil d’Ariane et questions fréquentes ;
clubs : CollectionPage, SportsTeam, ItemList), fil d’Ariane, liens internes, textes alternatifs et dimensions des images.

| # | Constat | Effet | Correctif · qui |
|---|---|---|---|
| S1 | Sur les 31 pages indexables, **0 anomalie** : titres de 27 à 59 caractères, descriptions de 98 à 155, une canonique sur elle-même, un h1, aucun titre ni aucune description en double. | Conforme. | Rien à faire. |
| S2 | `llms.txt` (77 lignes) décrit le site et mène aux pages des clubs, des compétitions et de Paris ; il dit « en test sur iPhone et Android, bientôt sur les stores » et que le site ne dit pas la chaîne. | Conforme ; le texte vieillit avec les mois (déjà au plan « Le 1ᵉʳ novembre » de la liste du propriétaire). | Tenir à jour avec `marque.json`. |
| S3 | `hreflang` : seulement entre `pour-les-bars.html` et `/en/for-bars/` (les deux indexables), avec x-default. | Conforme (I7). | Rien à faire. |

## 7. La mesure d’audience : prête, jamais allumée

**Aujourd’hui** : GoatCounter est branché (`mesure.js`, `generateur/mesure.mjs`) et **éteint** : `marque.json`, « mesure.code » est
vide, aucune page ne charge de compteur. La décision en vigueur (« aucune mesure d’audience ») tient ; l’allumer la
renverse : **seul le propriétaire** décide.

**Ce qu’elle compterait** (rien de plus que ces gestes) :

| Nom | Ce qui est compté |
|---|---|
| (la page) | une visite par page, sans rien après « ? » ; le site d’où l’on vient, réduit à son nom |
| `appli-android`, `appli-iphone` | un toucher sur un lien vers un magasin d’applications (aucun lien n’existe tant que l’appli n’y est pas) |
| `lien-liste-attente` | un toucher sur un lien vers la liste d’attente (« Préviens-moi ») |
| `liste-attente` | une inscription **envoyée** (acceptée par le service du formulaire) |
| `proposer-mon-bar` | une demande de bar **envoyée**, jamais un simple toucher |

Rien n’est gardé sur le visiteur : ni identifiant, ni cookie, ni ce qu’il écrit. L’adresse IP et le navigateur arrivent chez GoatCounter
avec la demande, comme avec toute demande sur internet (`generateur/contenu/mesure.json` le dit) ; GoatCounter n’en garde que des
totaux (et, 8 heures au plus en mémoire, de quoi ne compter qu’une fois la même visite). Un navigateur qui envoie « Do Not Track » ou « Global Privacy Control », ou une personne qui refuse la mesure sur la page
Confidentialité, n’est pas comptée.

**La preuve, par les tests du dépôt** : `npx playwright test tests/mesure.spec.mjs` → **26 passés** (deux exécutions vertes, 45 s).
Les gestes sont prouvés ligne 463 (un lien vers la liste d’attente, l’inscription d’une page de ville, un magasin, `data-compter`),
ligne 520 (l’accueil : une inscription réussie compte, une adresse refusée par le service du formulaire non) et ligne 541
(« Proposer mon bar » : une demande envoyée compte, **sans rien de ce qui est écrit**). Aucun geste n’est sans test : je n’en écris pas.

| # | Constat | Effet | Correctif · qui |
|---|---|---|---|
| M1 | **Les liens « Proposer mon bar » de l’accueil (celui de la section « Cette salle, c’est peut-être la tienne » et celui du pied de page) n’envoient rien.** Le geste `proposer-mon-bar` n’est compté que quand la demande part. | On ne saurait pas combien de visiteurs de l’accueil touchent le lien vers la demande des bars. | Ajouter `data-compter="lien-proposer-mon-bar"` (un nom **distinct** : `proposer-mon-bar` doit rester « demande envoyée » ; sinon le même nom compterait deux gestes). Lien de la section : **après la PR #77 (les films)** (elle tient `index.html`). Pied de page : **après #75**, par la source de `npm run cadre`. Un test de la même PR vérifie l’attribut. **Chaque lien compté arrive dans la même PR que le changement du texte de Confidentialité (M2), ou après lui** : sinon, mesure allumée, le site compterait un toucher que sa page Confidentialité ne dit pas. |
| M2 | Ce toucher est un geste **nouveau** : le texte de Confidentialité dit aujourd’hui « quand tu touches un lien vers l’appli ou vers la liste d’attente » et « quand un bar envoie sa demande ». | Si on le compte, le texte doit le dire (sinon il n’est plus vrai). | Dans `generateur/contenu/mesure.json`, bloc « active », première puce : « …quand tu touches un lien vers l’appli, vers la liste d’attente ou vers la demande des bars, quand tu t’inscris à la liste d’attente ou quand un bar envoie sa demande… ». Le bloc « arretee » ne change pas. **Après #75** (qui tient les modules de `generateur/`). Je ne touche pas `confidentialite.html`. |

**Ce que la page Confidentialité dirait, une fois allumée** (déjà écrit dans `mesure.json`, bloc « active ») : que le site compte ses
visites avec GoatCounter, sans cookie ; ce qui part (l’adresse de la page, le site d’origine, le nom d’un geste ; l’adresse IP et le
navigateur arrivent avec la demande) ; ce qu’il en garde (des totaux, rien sur toi) ; pour qui (seulement Baromatch) ; combien de
temps (24 mois) ; sur quelle base (l’intérêt légitime, selon les conditions de la CNIL) ; comment ne pas être compté (signaux du
navigateur, bouton de refus).

**Les deux gestes du propriétaire** (ceux de « mesure._lisezMoi » dans `marque.json`), avant de remplir le code :
1. Demander à GoatCounter son accord de sous-traitance (le contrat qui encadre ce qu’il fait des visites) et le garder.
2. Dans le compte GoatCounter : ne cocher que « Referrer » et « Sessions », laisser « Individual pageviews » décoché, conservation à 730
   jours, tableau de bord privé ; puis coller le code du compte dans « mesure.code ». Au passage suivant de l’action, chaque page compte.

Je **ne remplis pas** le code et **ne touche pas** `confidentialite.html`.

## 8. Le plan : dix actions, de ce qui rapporte le plus aux fans et aux bars à ce qui rapporte le moins

| Rang | Action | Ce que ça apporte | Qui · quand |
|---|---|---|---|
| 1 | **Publier les premiers bars** (accord écrit) : ouvre à l’index « Ce soir », la semaine, la ville, les arrondissements (2 bars), les pages de match (un bar, depuis le 30 décembre) et celle du club dont il reçoit les supporters. | Fans : une page qui répond à « où voir le match ». Bars : être trouvés. Aujourd’hui aucune recherche n’est servie. | **Propriétaire**, dès le premier accord. |
| 2 | **Search Console et Bing** : relier le domaine, envoyer `sitemap.xml`, demander l’indexation du guide, d’un club et d’une compétition. | Voir enfin impressions, clics, pages indexées (aujourd’hui **non mesuré**). | **Propriétaire**, 20 minutes, gratuit (liste ajoutée). |
| 3 | **Allumer la mesure** (question 1), puis ajouter `data-compter` aux liens « Proposer mon bar ». | Savoir quelles pages et quels gestes (« Préviens-moi », demande d’un bar) apportent du monde. | **Propriétaire** (décision) ; `data-compter` : après la PR #77 (les films) (lien de la section) et après #75 (pied de page). |
| 4 | **Une ligne sous le h1 de l’accueil** : « L’appli pour trouver un bar qui diffuse ton match, à Paris. » | Un passant qui connaît le nom comprend ; la recherche « bar pour voir le match » est servie. | **Dès maintenant** : les films (PR #77) sont en ligne. |
| 5 | **Titre et description de « Pour les bars »** disent Paris et ce que le bar y gagne, sans chiffre inventé (et la question d’octobre sur le titre). | Bars : une recherche « diffuser les matchs dans mon bar » ou « attirer du monde … à Paris » voit ce que Baromatch fait. | **Après #74** (qui tient `pour-les-bars.*`). |
| 6 | **Retirer `.labo/` du site ou y mettre noindex** à la fin du travail sur le visuel. | Pas de pages de travail dans Google. | **Fait** le 23 décembre 2026 : le dossier est retiré. |
| 7 | **Une action visible sur `/en/` et ses pages** (le bouton « Notify me » du bas, remonté au premier écran). | Un fan anglophone a quelque chose à faire dès qu’une page anglaise est indexable. | **Après #75** (générateur) ; `en/for-bars/` après #74. |
| 8 | **Une carte de partage qui dit ce que fait Baromatch** (la phrase « bar qui diffuse ton match »), puis une carte par club. | Chaque partage sur WhatsApp ou sur X explique le lien. | **Le travail sur le visuel**, puis le générateur après #75 ; le propriétaire voit avant. |
| 9 | **L’icône à 48 px** dans `favicon.ico` (Google). | Une icône nette dans les résultats. | **Le travail sur le visuel** (logo), plan seulement. |
| 10 | **Mesurer la vitesse aussi en ligne** à chaque PR qui touche l’accueil, et rendre le serveur local compressé. | Éviter de corriger un écart qui n’existe qu’en local (V2). | **Après #75** (outils). |

L’action 1 est la seule qui change ce qu’un fan trouve ce soir. **Aucune action ne lève une règle du site** (8 clubs et 8
compétitions, noindex sous 2 matchs à venir, aucun titre qui promet un bar sans bar). Ce qui en lèverait une est une question au propriétaire
(la 2).

## 9. Questions au propriétaire (deux, chacune avec ma recommandation)

1. **Allumer la mesure d’audience (GoatCounter, sans cookie) ?** Elle change une décision en vigueur. *Recommandation : oui, après la
   publication de #75, et après la PR qui ajoute `lien-proposer-mon-bar` avec le texte de Confidentialité, pour que « Préviens-moi », l’inscription, la demande d’un bar et le toucher sur « Proposer mon bar » soient comptés dès le premier jour ; avant, faire d’abord
   Search Console, qui ne demande aucune décision.* Sinon : rien à faire, tout reste éteint.
2. **Ouvrir « Ce soir » à l’index sans bar publié** (titre « Les matchs de ce soir », « quand » et non « où »), comme les pages de club ?
   Cela lèverait la règle I3 d’octobre. *Recommandation : non. Sans bar, cette page ressemble à un programme de télévision et ne répond pas
   à « bar pour voir le match ce soir » ; le premier bar publié l’ouvre tout seul.* **Changé le 23 décembre 2026 : « Ce soir » et la semaine
   sont ouvertes sans bar, dès que 3 matchs se jouent dans les 14 jours.** Elles disent « quel match, à quelle heure », avec de vrais matchs ;
   le guide répond à qui cherche un bar. La règle entière : I3, dans l’audit d’octobre.

## Ce que cet audit n’a pas pu vérifier

- Search Console, Bing Webmaster Tools et tout outil réservé au propriétaire : **non mesuré** (indexation réelle, requêtes, position, Signaux
  Web essentiels chez les visiteurs).
- « Ce que trouve un fan » : une recherche par un moteur, à un moment ; ce n’est pas Google.
- Les 11 recherches ont été faites une fois chacune ; un autre jour ou depuis un autre appareil, le résultat peut changer.
- Le numéro de version de Chromium et de Lighthouse est celui du dépôt (13.5) ; les mesures varient de quelques points d’une exécution à l’autre.
