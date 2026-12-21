# Research: Liste des actions sur mobile (SPEC 006.1)

Point de départ : spec technique §2 (stack), `docs/specs-input/006.1-liste-actions-mobile/plan-input.md`, code livré
par la SPEC 006 (`web/projects/admin/src/app/pages/actions/`), planches `BO-Mobile-Actions` (artifact, lue le
2026-12-21) et `BO-PC-Actions` (copie de secours du 2026-12-17).

## R-01 — Pas de paramètre `?annee=` sur l'API

- **Decision** : réutiliser `GET /api/admin/actions` tel quel ; il renvoie déjà toutes les actions, les années
  proposées (`schoolYears`) et l'année en cours (`currentSchoolYear`). Le choix d'année reste un filtre côté écran.
- **Rationale** : le plan-input cite `?annee=`, mais la 006 a choisi une seule réponse (~40 actions, < 15 Ko) ; les
  compteurs de toutes les années (FR-002) exigent de toute façon l'ensemble. Changer d'année ne fait aucune requête.
- **Alternatives** : paramètre `?schoolYear=` + compteurs séparés — deux requêtes, une route à tester (401/403) en
  plus, aucun gain à cette volumétrie.

## R-02 — En-tête mobile collé en haut

- **Decision** : au téléphone, le titre, le bouton « Nouvelle » et le sélecteur d'année forment un en-tête blanc
  (`bg-white`, bordure basse `border-line`) collé en haut de la zone qui défile (`sticky top-0`) ; recherche et filtre
  de statut restent dans la zone qui défile, sous l'en-tête. Sur ordinateur, la colonne garde sa présentation.
- **Rationale** : la planche montre un en-tête fixe et une liste qui défile ; garder recherche et filtre hors de
  l'en-tête limite sa hauteur (≈ 130 px) sur un écran de 640 px de haut.
- **Alternatives** : tout dans l'en-tête collé (trop haut à 360 × 640) ; recherche derrière un bouton (fonction
  cachée, un toucher de plus).

## R-03 — Sélecteur d'années qui passe à la ligne

- **Decision** : ajouter à `ui-segmented-tabs` une entrée facultative `maxColumns` ; la grille utilise
  `min(nombre d'onglets, maxColumns)` colonnes et les segments suivants passent à la ligne. Valeur par défaut :
  inchangée (tous sur une ligne) pour les dix autres écrans qui utilisent le composant. La liste des actions passe
  `2`. Navigation au clavier (flèches, Début, Fin) inchangée, elle suit l'ordre des onglets.
- **Rationale** : clarification du 2026-12-21. Valeur **mesurée** à l'implémentation (police réelle, 14 px, marge
  interne de 12 px de chaque côté) : « 2026-2027 · 2 » = 88 px, « … · 12 » = 96 px, « … · 123 » = 104 px de texte,
  soit 112 à 128 px par segment. Un segment mesure 104 px à 360 px, 114 px à 390 px et 108 px dans la colonne desktop
  avec trois colonnes : le libellé passerait sur deux lignes dès 10 actions (la 006 prévoit une vingtaine par année),
  et même dès la première à 360 px et sur ordinateur. Deux colonnes (158 px à 360 px) gardent toujours le libellé sur
  une ligne, et correspondent à la planche (deux années côte à côte). Une première valeur de 3, estimée sans mesure, a
  été abandonnée.
- **Alternatives** : trois colonnes (libellés coupés en deux lignes, constaté sur captures) ; colonnes automatiques
  selon la largeur (`auto-fit`, plus de code pour un gain faible à ce volume) ; défilement horizontal dans le sélecteur
  (contraire à la règle des largeurs et peu visible) ; liste déroulante (s'écarte de la planche).

## R-04 — Écarts assumés avec la planche mobile

| Élément | Planche | Retenu | Raison |
|---|---|---|---|
| Recherche, filtre de statut | absents | sous l'en-tête | SPEC 006 FR-005, clarification |
| Ligne « modifié par … » | absente | en petit sous le statut | SPEC 006 FR-005, clarification |
| Pastille « Mise en avant » | absente | à côté du statut | SPEC 006 |
| Statut « Modifications non publiées » | absent | pastille orange | SPEC 006 FR-004 |
| Boutons Monter / Descendre | absents | à droite de chaque ligne, hors du lien | SPEC 006 FR-009, WCAG 2.5.7 |
| Consigne d'ordre | absente | fusionnée dans l'aide : « … Touchez une action pour la modifier, les flèches pour changer son ordre. » | une seule aide, sous la carte |
| Hauteur du bouton « Nouvelle » | 40 px | 44 px | zones tactiles ≥ 44 px |

Ces écarts sont présentés à `verification-maquette` (mode A) ; rien d'autre n'est changé sans accord.

## R-05 — Une seule carte pour les lignes

- **Decision** : ajouter à `ui-sortable-list` une entrée facultative `listClass` appliquée au `<ul>` (défaut : la
  colonne espacée actuelle). Au téléphone, la page passe une carte (`bg-white`, `border-line`, `rounded-card`,
  `overflow-hidden`, lignes séparées par `divide-y`) ; sur ordinateur, la présentation actuelle (lignes séparées,
  ligne ouverte encadrée) est conservée via les classes `lg:`.
- **Rationale** : le `<ul>` est dans le composant ; sans entrée, la page ne peut pas en faire une carte.
- **Alternatives** : envelopper le composant dans une `div` carte (double espacement, lignes non séparées).

## R-06 — Vignette et chevron

- **Decision** : vignette 64 × 64 (`size-16`, `rounded-[10px]`, `object-cover`) au téléphone, 52 × 40 sur
  ordinateur (planche PC) ; même URL `thumbnail` déjà fournie par l'API ; `loading="lazy"` ; emplacement neutre de même
  taille sans photo. Chevron `ui-icon name="chevron"` décoratif, retourné en RTL (`flip`), masqué sur ordinateur.
- **Rationale** : la planche mobile ; l'image servie (variante publique de la photo) suffit à 2× pour 64 px.
- **Alternatives** : nouvelle variante d'image 128 px côté API (changement d'API injustifié).

## R-07 — Année conservée au retour de l'éditeur

- **Decision** : rien à coder : `ActionsPage` reste montée pendant l'édition (l'éditeur est une route enfant) et
  `load()` ne remet l'année en cours que si l'année choisie n'existe plus. Le comportement est fixé par un test.
- **Alternatives** : paramètre d'URL `?year=` (utile pour partager un lien ; hors spec, non retenu).

## R-08 — Tests

- **Decision** : Vitest pour `ActionsPage` (compteurs, année par défaut, changement d'année, liens, retour, vide,
  erreur) et pour les deux entrées `ui` (+ axe) ; nouvel E2E `e2e/actions-list.spec.ts` (projets `mobile` et
  `desktop`) avec données créées par l'API comme `e2e/actions.spec.ts` ; `/actions` ajouté à `widths.spec.ts` et à
  `LH_SCREENS` de `admin-lighthouse.spec.ts`. Le refus pour un trésorier est déjà couvert par la 006 (API) et la 016
  (navigation) ; un cas E2E le reprend.

## R-09 — Corrections de la revue accessibilité (2026-12-21)

- **Focus sous l'en-tête collé (WCAG 2.4.11)** : la page publie la hauteur de l'en-tête collé dans
  `--sticky-header-h` (observée, car elle varie avec les lignes d'années et le zoom), lue par `scroll-padding-top`
  sur `html` (styles.css) ; 0 quand l'en-tête n'est plus collé (ordinateur). Test E2E mobile : Maj+Tab jusqu'à une
  ligne cachée sous l'en-tête, l'anneau de focus reste visible (le test échoue sans la correction).
- **Titre arabe** : `dir="auto"` et `text-start` sur le titre de la ligne, pour qu'un titre saisi en arabe soit
  ordonné et aligné à droite dans un backoffice en français.
- **Flèches Haut/Bas dans les années sur deux lignes** : non ajoutées. Le motif WAI-ARIA des onglets horizontaux ne
  prévoit que Gauche/Droite (avec Début/Fin) ; l'ordre de la grille suit l'ordre du document, donc Gauche/Droite
  parcourt toutes les années. Ajouter Haut/Bas changerait le composant partagé (langues de saisie) sans exigence.

## R-10 — Écarts de la revue maquette tranchés par l'utilisateur (2026-12-21)

- **Appliqué** : pastille neutre (`ui-badge` ton `neutral`) en `neutral-bg` / `neutral`, comme « Brouillon » sur
  la planche (change aussi les autres écrans qui l'emploient : actualités, tableau de bord, cartes, cotisations,
  utilisateurs) ; séparateurs de la carte en `line-soft` ; chevron en `muted` (le #98A2B3 de la planche ne fait que
  2,5:1).
- **Conservé** : année choisie en segment blanc sur ordinateur aussi (BO-PC la dessine en navy) ; piste `track`,
  rayon 10 px, fond de colonne `sand`, pas d'ombre sur la ligne ouverte, rayon 12 et polices 15-16 px des champs
  (adaptations aux zones de 44 px et au contraste).
