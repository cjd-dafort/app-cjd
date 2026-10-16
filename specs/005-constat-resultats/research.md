# Research — Constat et résultats (SPEC 005)

Chaque décision s'appuie sur ce que la SPEC 004 a livré (code réel, nommage anglais, ADR-0008) plutôt que sur les noms
français de `plan-input.md`.

## R-01 — Singleton à colonnes publiées et brouillon `jsonb`, listes en `jsonb`

- **Decision** : table `findings` (une ligne, `CHECK (id = 1)`), comme `hero`. Colonnes publiées `title_fr/ar`,
  `explanation_fr/ar` ; les chiffres de départ et les résultats publiés sont deux colonnes `jsonb`
  (`key_figures`, `exam_results`), tableaux ordonnés ; la version de travail complète est la colonne `draft jsonb`.
  L'ordre est la position dans le tableau.
- **Rationale** : au plus 2 + 8 éléments, toujours lus et écrits en entier avec la section (plan-input : « sauvegarde
  de la liste complète ») ; aucune requête par élément. Le brouillon de la 004 est déjà un instantané `jsonb` : on
  garde le même modèle et la même entité de base `PublishableContent`. Les bornes (2 / 8) sont aussi vérifiées en base
  (`jsonb_array_length`).
- **Alternatives** : tables filles `key_figure` / `exam_result` avec colonne `position` et indicateur publié ou
  brouillon. Rejeté : deux jeux de lignes à synchroniser à chaque publication pour 10 lignes au plus, sans bénéfice.

## R-02 — Nommage (ADR-0008)

- **Decision** : `Findings` (déjà au glossaire). Ajouts au glossaire : texte d'explication → `explanation`, chiffre de
  départ → `KeyFigure`, résultat (d'examen) → `ExamResult`, admis → `admitted`, total → `total`, à confirmer →
  `toConfirm`, valeur → `value`, libellé → `label`, monter / descendre → `moveUp` / `moveDown`.
- **Endpoints** : `GET /api/public/findings?lang=&preview=`, `GET|PUT /api/admin/findings`,
  `POST /api/admin/findings/publish`, `GET /api/admin/findings/preview?lang=` (les chemins français de `plan-input.md`
  sont remplacés, comme `/api/admin/hero` l'a été pour l'accroche).
- **Écran** : route `/findings` du backoffice (déjà déclarée dans `navigation.ts`, `delivered: false`).

## R-03 — Rôle : administrateur seulement

- **Decision** : la route `/api/admin/findings/**` est réservée à `ADMIN` au niveau de l'URL (`SecurityCustomization`,
  comme `HeroAuthorizations`) et par `@PreAuthorize`. L'entrée de navigation `findings` passe de `roles: ALL` à
  `ADMIN`.
- **Rationale** : FR-001 de la spec (et de la spec fonctionnelle). L'entrée de navigation avait été posée par la 016
  avant cette spec.

## R-04 — Aperçu : jeton à finalité

- **Decision** : `PreviewToken` reçoit une **finalité** (`create(purpose, expiration)`, `verify(token, purpose)`) ;
  l'accroche utilise `hero`, le constat `findings`. Le lien d'aperçu du constat est
  `<site>/<lang>?preview=<jeton>#findings`. Le site transmet `preview` aux deux lectures publiques ; chaque API ne
  sert sa version de travail qu'avec un jeton de **sa** finalité. Un jeton du constat laisse donc l'accroche publiée
  (clarification du 2026-10-11), et réciproquement.
- **Rationale** : réutilise le jeton HMAC court de la 004 (même secret, même durée, aucune variable nouvelle) ; la
  finalité était déjà dans la charge utile (`hero|expiration`), seule la constante devient paramètre.
- **Alternatives** : un jeton « page d'accueil » qui ouvre toutes les versions de travail. Rejeté : contredit la
  clarification et ferait voir un brouillon d'accroche non relu.

## R-05 — Validation : l'API est l'autorité

- **Decision** : `FindingsValidation` (pendant de `HeroValidation`) réutilise `InputNormalizer` (NFC, blancs,
  caractères interdits). Limites en points de code : titre 140, explication 600, valeur 12, libellé de chiffre 80,
  libellé de résultat 160. Entiers : `0 ≤ admitted ≤ total`, `1 ≤ total ≤ 100 000`. Erreurs de champ adressées par
  chemin : `title.fr`, `explanation.ar`, `keyFigures[1].value`, `keyFigures[0].label.ar`, `examResults[3].admitted`,
  `examResults[3].total`, `keyFigures` / `examResults` (nombre d'éléments).
- **À l'enregistrement** : limites, caractères, bornes de liste, valeur d'un chiffre obligatoire, admis et total
  obligatoires et cohérents.
- **À la publication** : en plus, `title.fr`, `explanation.fr` et le libellé français de chaque élément présent.
- **Avertissements** (non bloquants) : champs arabes vides dont le français est rempli (`emptyArFields`) et résultats
  à confirmer (`toConfirm`), renvoyés par `GET` pour que l'écran demande confirmation **avant** l'appel de publication.
- **Messages** : « Le nombre d'admis ne peut pas dépasser le total », « 2 maximum », « 8 maximum », « À renseigner
  pour publier », « N caractères au plus », « Caractères non autorisés », « Nombre entier attendu ».

## R-06 — Affichage public filtré côté API

- **Decision** : `FindingsDisplay(title, explanation, keyFigures[], examResults[], preview)` ne contient, pour la langue
  demandée, que les éléments qui ont un libellé dans cette langue (FR-014). `title` / `explanation` vides sont `null`
  (le site affiche le repère). Rien de publié : `title = explanation = null`, listes vides.
- **Rationale** : la règle de masquage vit au même endroit que les autres règles ; le site n'a qu'à afficher.

## R-07 — Animation sur le site

- **Decision** : directives `cjdCountUp` et `cjdSlam` (site, `components/findings/count-up.ts`) : dans le navigateur seulement (`afterNextRender`), à l'entrée dans
  l'écran (`IntersectionObserver`), compte de 0 à la valeur en 900 ms ; ne fait rien si
  `prefers-reduced-motion: reduce`. Le HTML serveur porte la valeur finale (lisible sans JavaScript, FR-015). Un
  chiffre de départ est compté si sa valeur commence par un entier non nul (`/^(\d+)(.*)$/`) ; sinon (`0 %`, texte),
  il reçoit l'effet d'impact (`slam`, `@keyframes` CSS sous `prefers-reduced-motion: no-preference`, `transform-origin: bottom`, valeur sans côté physique). Un résultat à confirmer n'est pas animé
  et affiche `[57]`. Les lecteurs d'écran lisent la valeur finale (`aria-label` sur le nombre animé).
- **Alternatives** : bibliothèque d'animation. Rejeté : poids (principe III), une vingtaine de lignes suffit.

## R-08 — Écran : deux mises en page, balisage différent

- **Decision** : un seul composant `bo-findings` ; un signal `wide` (`matchMedia('(min-width: 64rem)')`) choisit
  entre **cartes** (mobile, `BO-Mobile-Constat` : onglets Français / العربية qui changent la langue des libellés) et
  **tableaux** (desktop, `BO-PC-Constat` : colonnes « Libellé français » et « Libellé arabe »). Le balisage diffère
  (table ou liste), d'où le signal, conformément à `web/CLAUDE.md`. Formulaire réactif typé unique (`FormArray` des
  chiffres et des résultats) partagé par les deux mises en page.
- **Réordonnancement** : glisser-déposer Angular CDK (`cdkDropList`, déjà en dépendance) sur les lignes du tableau
  desktop ; boutons « Monter » / « Descendre » (icônes, 44 px, libellés accessibles) dans les deux mises en page :
  au toucher sur mobile, au clavier sur desktop (alternative au glisser exigée par WCAG 2.5.7). Annonce
  `aria-live` après un déplacement (« Résultat déplacé en position 2 sur 3 »).
- **Rationale** : la maquette mobile dit « Maintenez pour réordonner » ; un appui long n'a pas d'équivalent
  accessible. Les boutons satisfont FR-006 et WCAG 2.5.7 ; l'appui long (CDK avec `cdkDragStartDelay`) est ajouté
  sur mobile pour suivre la maquette.

## R-09 — Composants partagés du cycle de publication

- **Decision** : le constat est le deuxième écran à utiliser la barre « Aperçu / Enregistrer / Publier », la pastille
  d'état avec la ligne « Modifié par… » et la boîte de confirmation de publication. Règle du projet (motif présent
  deux fois) : extraction dans `admin/src/app/shared/` :
  - `bo-publish-bar` (barre d'actions collante, trois boutons, `aria-disabled`, sorties `preview` / `publish`,
    bouton « Enregistrer » de type `submit` lié au formulaire) ;
  - `bo-publication-header` (titre de l'écran, pastille Brouillon / Publié / Modifications non publiées, pastilles
    projetées, ligne de modification ; le message « le site affiche encore des repères » reste propre à chaque écran) ;
  - `bo-confirm-dialog` (`<dialog>` natif, focus piégé et rendu au déclencheur, titre, texte, liste, deux actions).
  `home-page` les adopte en gardant ses identifiants (`button-publish`, `badge-status`, `confirmation-arabic`…) pour
  que ses tests restent verts. Composants du backoffice (préfixe `bo-`, ils connaissent le vocabulaire de
  publication), pas de `ui`.
- **Hors périmètre** : la sauvegarde locale de saisie non enregistrée (`local-draft` de la 004) n'est pas exigée par la
  spec 005 ; non reprise.

## R-10 — Compteur pour le tableau de bord

- **Decision** : `FindingsApi.toConfirmCount()` dans `content.api` (interface nommée Modulith) renvoie le nombre de
  résultats à confirmer de la version **publiée**. Le module `dashboard` (SPEC 011) l'appellera ; un test d'intégration
  le vérifie dès maintenant (FR-009). Pas d'endpoint REST tant que la 011 n'existe pas.

## R-11 — Journal, cache, concurrence

- Journal : `ActivityPerformed(actor, "findings.saved" | "findings.published", "FINDINGS", "1", libellé, instant)` ;
  libellés « Constat et résultats : version de travail enregistrée » / « Constat et résultats : publiés », sans contenu.
- Cache : `findings-public` (Caffeine, une entrée par langue), vidé **après** validation de la transaction de
  publication (`PublishedFindings`, `@TransactionalEventListener(AFTER_COMMIT)`) ; 30 s de `Cache-Control` public,
  jamais pour un aperçu. Publication visible en < 60 s (même calcul que la 004).
- Concurrence : `@Version`, 409 avec `updatedBy` / `updatedAt` relus en base ; « Publier » sans brouillon → 409
  « Aucune modification à publier ».

## R-12 — Textes du site et traduction

- Clés Transloco ajoutées dans `fr.json` **et** `ar.json` : `findings.placeholder`, `findings.resultsTitle`
  (« Les premiers résultats » / « النتائج الأولى »), `findings.seeActions` (« Voir toutes nos actions » /
  « اطّلع على كل أنشطتنا »), `findings.toConfirm` (texte pour lecteur d'écran : « nombre à confirmer » / « العدد في
  انتظار التأكيد »). Les trois premiers textes arabes viennent de la maquette `Mobile-AR` ; le dernier est une
  traduction à faire relire par le bureau.
