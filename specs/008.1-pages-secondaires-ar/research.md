# Research: Pages secondaires du site en arabe (SPEC 008.1)

État du code : `main` au 2026-12-24 (`4696700`). Planches lues dans l'artifact le même jour, identiques à
`docs/design/sources/` pour les huit planches arabes (empreintes comparées au début de l'implémentation, T001).

## R-01 — Routes : rien à ajouter

- **Decision** : garder les routes existantes : `/:lang` (sections `#news` et `#transparency`), `/:lang/actualites/:slug`,
  `/:lang/transparence`, `/:lang/verifier` et `/:lang/verifier/:code`.
- **Rationale** : la route `/:lang/actualites` citée par l'entrée du plan n'existe pas ; les planches montrent une section
  et la SPEC 010.1 part du même constat.
- **Alternatives considered** : créer une page de liste, sans planche ni exigence.

## R-02 — Sélecteur de langue : tester, ne pas modifier

- **Decision** : aucun changement de `cjd-language-switch`. Chaque page lui passe déjà son chemin, vide si l'autre langue
  n'existe pas, ce qui mène à l'accueil. Le jeton d'aperçu est conservé avec JavaScript.
- **Rationale** : FR-001 et FR-002 sont remplies par lecture du code ; il manque des tests de bout en bout sur les pages
  secondaires, avec et sans JavaScript.
- **Alternatives considered** : mener à la section correspondante de l'accueil ; écarté par la clarification de la spec.

## R-03 — Montants et pourcentages

- **Decision** : composant `ui-money` : seul le nombre est isolé de gauche à droite, la devise le suit dans le sens de la
  page. Les pourcentages sont isolés de la même façon.
- **Rationale** : le code isole aujourd'hui « 588 000 أوقية » en entier de gauche à droite : la devise se place à droite
  du nombre, donc avant lui pour un lecteur arabe. À l'inverse, « 54 % » n'est pas isolé dans les deux graphiques et
  son signe peut changer de côté. En français, l'affichage et le texte restent les mêmes.
- **Alternatives considered** : retirer toute isolation (le résultat dépendrait de l'espace utilisé dans le nombre) ;
  étendre `ui-amount` (réservé au backoffice : signe, couleur et « MRU » fixe).
- **Limite** : l'ordre visuel n'apparaît pas dans le texte de la page ; le test E2E compare les positions à l'écran.

## R-04 — Dates de la vérification

- **Decision** : utiliser partout le format des actualités (`ar`, chiffres occidentaux). Date et heure (24 h) sont
  assemblées par la clé `verifyCard.dateTime`, « على الساعة » en arabe comme la planche ; le résultat français ne change pas.
- **Rationale** : la vérification demande la variante mauritanienne `ar-MR`, qui donne « أغشت » et « شتمبر » (vérifié avec
  Node), alors que la planche et les actualités écrivent « أغسطس » et « سبتمبر ».
- **Alternatives considered** : passer tout le site à `ar-MR`, proche de l'usage local mais contraire aux planches. Le
  choix est signalé au relecteur dans la liste.

## R-05 — Libellés et partage

- **Decision** : reprendre les libellés des planches dans `ar.json` ; ajouter `news.whatsapp` et `news.facebook` aux deux
  dictionnaires. Le libellé long du code vérifié n'apparaît qu'à partir de 1024 px, par une clé distincte dont la valeur
  française reste « Code ».
- **Rationale** : FR-005 et FR-012.
- **Alternatives considered** : conserver les libellés livrés, contraires à FR-005.

## R-06 — Accord du nombre de dons

- **Decision** : `Intl.PluralRules` choisit entre cinq clés (`one`, `two`, `few`, `many`, `other`), présentes dans les deux
  dictionnaires. En français, `one` garde le singulier actuel et les autres le pluriel actuel.
- **Rationale** : les catégories arabes correspondent à FR-014 (vérifié avec Node : 1, 2, 3-10, 11-99, 100 et plus, puis
  103 → `few`, 111 → `many`) ; aucune dépendance.
- **Alternatives considered** : extension MessageFormat de Transloco, une dépendance pour une seule phrase.

## R-07 — Résumé du graphique pour les lecteurs d'écran

- **Decision** : deux entrées de `ui-stacked-bar` pour les séparateurs, avec les valeurs françaises par défaut ; le site
  passe celles du dictionnaire (« : » collé et « ، » en arabe, comme la planche).
- **Rationale** : la ponctuation est aujourd'hui française dans une phrase arabe ; le backoffice reste identique.
- **Alternatives considered** : détecter la langue dans `ui`, qui doit rester purement présentationnel.

## R-08 — Liste de relecture

- **Decision** : `web/scripts/arabic-review.mjs` génère `docs/relecture/008.1-textes-arabes.md` depuis les dictionnaires,
  en gardant les corrections et l'accord déjà saisis ; `--check` échoue en CI si la liste n'est plus à jour. Une empreinte
  des textes, recopiée au moment de l'accord, montre si un texte a changé depuis.
- **Rationale** : une liste tenue à la main se périmerait ; le document reste lisible sans accès au code.
- **Alternatives considered** : tableur partagé, hors du dépôt et sans contrôle ; écran de relecture, hors périmètre.

## R-09 — Performance et accessibilité

- **Decision** : axe en CI par Playwright sur les quatre écrans arabes ; Lighthouse lancé à la main avant la PR sur les
  pages secondaires arabes, résultats notés dans `quickstart.md`.
- **Rationale** : la CI Lighthouse n'a ni actualité ni bilan publiés, et la vérification, volontairement `noindex`,
  échouerait au seuil de référencement commun. `/ar`, qui porte les deux sections, y est déjà contrôlé.
- **Alternatives considered** : charger des données de démonstration dans ce job ; le bilan de démonstration n'a pas de
  textes arabes, et les inventer est exclu.

## R-10 — Exercices dans une phrase arabe

- **Decision** : fonction `isolateYears(texte, langue)` : en arabe, elle entoure chaque « AAAA-AAAA » des caractères
  d'isolation Unicode U+2066 et U+2069 ; en français, elle rend le texte tel quel. Elle s'applique aux textes du bilan
  et à l'exercice de la phrase d'une carte valide.
- **Rationale** : mesuré dans Chromium le 2026-12-24, « للسنة 2026-2027 » s'affiche « 2027-2026 » ; avec ces caractères,
  l'ordre est correct. Les textes du bilan arrivent de l'API en texte brut : une balise n'y est pas possible.
- **Alternatives considered** : écrire les caractères dans les textes saisis, refusés à l'enregistrement (SPEC 008
  FR-017) ; modifier l'API, hors périmètre.
- **Limite** : le texte libre des actualités n'est pas traité ; un remplacement dans son HTML pourrait casser une adresse
  de lien contenant une année.

## R-11 — Aucun français dans le contenu arabe

- **Decision** : aide E2E `expectNoFrench` limitée à `main` : elle relève les mots en lettres latines du texte visible et
  des attributs `aria-label` et `alt`, hors éléments `lang="fr"` et hors liste d'exceptions donnée par le test (noms
  propres, codes, « QR », données créées par le test).
- **Rationale** : les tests existants cherchent quelques mots français connus ; un nouveau texte leur échapperait.
- **Alternatives considered** : comparer aux valeurs de `fr.json` ; ne verrait pas un texte codé en dur.

## R-12 — Sans JavaScript, le bloc `<noscript>` s'affiche en texte (défaut antérieur, hors périmètre)

- **Constat** (2026-12-24, construction de production et serveur de développement) : le rendu serveur échappe le
  `<style>` placé dans le `<noscript>` de `web/projects/site/src/index.html`. Sans JavaScript, ce texte apparaît en haut
  de chaque page et la navigation ne s'affiche pas (SPEC 008, FR-014).
- **Effet ici** : le changement de langue fonctionne (lien ordinaire). En développement, un commentaire de carte de
  source rend ce texte très large ; les tests sans JavaScript suivent donc le lien au clavier.
- **Decision** : ne pas corriger dans la SPEC 008.1 ; à traiter à part.

## R-13 — Écarts relevés en comparant les captures aux huit planches (T017, T020)

Captures en 390 et 1440 px de la section Actualités, d'une actualité, de Transparence et de la vérification.

- **Corrigé** : le statut français (« Carte valide ») s'affichait au bord opposé au titre arabe ; il est sous le titre,
  comme sur les deux planches. La page française a le même décalage pour le statut arabe : laissée telle quelle (FR-012),
  à traiter dans une autre spec si le bureau le souhaite.
- **Corrigé après revue** : « لا تُنشر أبدًا مبالغ التبرعات الفردية. » et « تم نسخ رابط الصفحة. » reprennent les planches
  (FR-005) ; l'exercice est isolé dans le titre et la description de la page Transparence (FR-007).
- **Non repris** (décision du 2026-12-24, R-14) : la planche mobile `Site-Article-AR` porte un encart « هل تريد مساعدة تلاميذ دافورت؟ » (texte et
  bouton) sous l'actualité ; ni la planche arabe desktop, ni les planches françaises ne l'ont. La page garde le seul bouton
  « ادعمونا ».
- **Soumis au relecteur** (liste de relecture) : le nom du fil d'Ariane lu par les lecteurs d'écran est « مسار التنقل » (SPEC 010), la planche
  écrit « مسار التصفح ».
- **Hors périmètre** : l'en-tête et le pied de page gardent « Facebook », « LinkedIn » et « WhatsApp » en lettres latines
  (SPEC 008) ; seuls les boutons de partage d'une actualité sont en arabe.

## R-14 — Écarts de `verification-maquette` et décisions de l'utilisateur (2026-12-24)

Les planches française et arabe donnent les mêmes valeurs : ces écarts viennent des pages d'origine (SPEC 010, 015, 021).
Les corriger ici changerait les pages françaises (FR-012).

**Reportés dans une autre spec, français et arabe ensemble** (FR-004 reste partielle sur ces points) :

| Élément | Planche | Page livrée |
|---|---|---|
| Actualité, « autres actualités » au téléphone | lignes compactes, vignette de 96 px | grandes cartes |
| Actualité, photo de couverture | hauteur 230 px (mobile), 540 px (desktop) | rapport de la photo : 260 et 800 px |
| Actualité, boutons de partage | icônes, 48 px (46 sur desktop), sans filet au téléphone | sans icône, 44 px, filet |
| Transparence, boutons d'action | empilés, 52 px (mobile) ; 54 px (desktop) | côte à côte, 44 px |
| Transparence, grand titre | 32 et 50 px, `#0A2A5E` | 28 et 40 px, `#0B1B33` |
| Transparence, dépenses au téléphone | sans pourcentage, libellés de 15 px | avec pourcentage, 14 px |
| Titres « الأخبار » et article au téléphone | 31 et 30 px | 28 et 32 px |
| Chapeaux ; textes sur fond vert | `#344054` ; `#054F31` | `#475467` ; `#067647` |
| Mention de description manquante | — | collée au bord de l'écran au téléphone |

**Non repris** : encart « هل تريد مساعدة تلاميذ دافورت؟ », présent sur la seule planche mobile arabe ; « validée par le trésorier et
le président », car rien n'enregistre cette validation ; lieu après la date d'une actualité, car ce champ n'existe pas.
