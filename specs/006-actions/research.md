# Research — Actions (SPEC 006)

Les décisions reprennent le code livré par les SPEC 004 et 005 (cycle Enregistrer / Aperçu / Publier, `PublishableContent`,
`InputNormalizer`, `PreviewToken`, composants `bo-publish-bar` / `bo-publication-header` / `bo-confirm-dialog`) et le
nommage anglais (ADR-0008). Les chemins français de `plan-input.md` (`/publier`, `/ordre`, `annee`) sont traduits.

## R-01 — Une ligne par action : colonnes publiées + brouillon `jsonb`

- **Decision** : table `action` (identifiant `uuid`). Colonnes **publiées** : `photo_id`, `action_date`, `school_year`,
  `place_fr/ar`, `title_fr/ar`, `description_fr/ar`, `short_note_fr/ar`, `featured`. Résultats publiés dans une table
  fille `action_result` (`action_id`, `position`, `admitted`, `total`, `label_fr/ar`) avec
  `CHECK (admitted BETWEEN 0 AND total)` (spec technique §12). Version de travail complète dans `draft jsonb`
  (`ActionContent`), `NULL` quand elle est identique à la version publiée. Ordre dans `position` (réglage direct, hors
  brouillon). Entité `Action extends PublishableContent` : `saveDraft`, `publish`, `unpublish`, mêmes règles que `Hero`.
- **Rationale** : même modèle que l'accroche (relu, testé) ; la contrainte `CHECK` exigée par la spec technique impose une
  table fille pour la version publiée. Le brouillon reste un instantané : pas de lignes de résultats « brouillon ».
- **Alternatives** : résultats publiés en `jsonb` (comme le constat). Rejeté : contredit la contrainte `CHECK` de la spec
  technique ; table de versions (`action_version`). Rejeté : historique non demandé (« Historique » = journal, spec).

## R-02 — Nommage (glossaire)

- Ajouts : mention courte → `shortNote` ; lieu → `place` ; année scolaire → `SchoolYear` / `schoolYear` (entier de début :
  `2025` = « 2025-2026 ») ; mettre en avant → `featured` ; ordre (position) → `position` ; dépublier → `unpublish` ;
  résultat d'action → `ActionResult` ; date de l'action → `date` (colonne `action_date`, `date` étant un type SQL).
- Endpoints : `GET /api/public/actions?lang=&preview=`, `GET|POST /api/admin/actions`,
  `GET|PUT|DELETE /api/admin/actions/{id}`, `POST /api/admin/actions/{id}/publish`, `POST /api/admin/actions/{id}/unpublish`,
  `GET /api/admin/actions/{id}/preview?lang=`, `PUT /api/admin/actions/order`.
- Écrans : `/actions`, `/actions/new`, `/actions/:id` (entrée `actions` de `navigation.ts`, `delivered: true`).

## R-03 — Rôles

- **Decision** : `/api/admin/actions/**` ouvert à `ADMIN` et `EDITOR` au niveau de l'URL ; `DELETE /api/admin/actions/*`
  réservé à `ADMIN` au niveau de l'URL (`ActionAuthorizations`, règle déclarée **avant** la règle générale) et par
  `@PreAuthorize`. Le backoffice masque « Supprimer l'action » pour un éditeur.

## R-04 — Année scolaire

- **Decision** : record `SchoolYear(int start)` dans `content.domain` : `of(LocalDate)` (bascule au 1er septembre,
  mois ≥ 9 → année courante, sinon année − 1), `current(Clock)`, `label()` → « 2025-2026 », `FIRST = 2024`. Les années
  proposées sont `FIRST .. current` ; l'API refuse une année hors de cet intervalle (« Année scolaire inconnue »).
  Exposée par `GET /api/admin/actions` (`schoolYears`) pour que le backoffice ne recalcule pas la règle.
- Prérempli côté écran : à la saisie de la date, l'année est recalculée tant que l'utilisateur ne l'a pas changée à la
  main (même règle, fonction `schoolYearOf` en TypeScript testée sur 31 août / 1er septembre).

## R-05 — Ordre et mise en avant

- **Ordre** : `PUT /api/admin/actions/order {schoolYear, ids[], versions{}}` réécrit `position` (0..n-1) des actions de
  cette année (année **publiée** pour une action publiée, sinon année de travail), en une transaction ; les identifiants
  doivent être exactement les actions de l'année (sinon 409 « La liste a changé, rechargez »). Pas de passage par le
  brouillon ; cache public vidé ; journal `action.reordered`. Ne touche pas `version` (n'invalide pas une édition en cours).
- **Nouvelle action / changement d'année à la publication** : `position = max + 1` de l'année.
- **Mise en avant** : dans le brouillon ; à la publication d'une action `featured`, les autres actions publiées de la même
  année perdent `featured` (même transaction) ; la réponse de publication porte `unfeatured: [titre…]` pour le message.
  Index partiel unique `(school_year) WHERE featured AND status <> 'DRAFT'` en garde-fou.
- **Site** : tri par `featured DESC, position ASC`.

## R-06 — Cycle de publication par action

- **Enregistrer** (`PUT /{id}` avec `version`) : `ActionValidation.normalize` (limites, caractères, résultats, année) ;
  titre FR et date obligatoires. Créer (`POST`) = enregistrer une action neuve (statut `DRAFT`, brouillon rempli).
- **Publier** : en plus titre AR, photo (emplacement `ACTION`) et description FR de la photo (`MediaApi.withoutFrDescription`).
  Avertissements non bloquants : champs AR vides dont le FR est rempli (`emptyArFields`), renvoyés par `GET`.
- **Dépublier** : la version publiée devient la version de travail (si aucun brouillon), colonnes publiées vidées,
  `status = DRAFT`, `published_at` conservé à `null`, `featured` publié retiré, résultats publiés supprimés.
- **Supprimer** (admin) : suppression physique de la ligne et de ses résultats ; la photo reste en médiathèque (FR, cas
  limite « remplacer ne supprime pas l'ancienne ») ; journal `action.deleted` avec le titre FR.
- **Verrou optimiste** : `@Version` ; 409 avec `updatedBy` (nom) et `updatedAt` relus en base (comme `HeroService.conflict`),
  message « Cette action a été modifiée par <nom> à <hh:mm>. Recharger ? » composé par l'écran.

## R-07 — Aperçu

- **Decision** : finalité de jeton par action : `PreviewToken.ACTION_PREFIX + id` (`action:<uuid>`). Lien
  `<site>/<lang>?preview=<jeton>#actions`. Le site transmet `preview` à `GET /api/public/actions` ; l'API, si le jeton
  est valide pour une action, remplace la version publiée de **cette** action par sa version de travail (ou l'ajoute à
  son année si elle n'est pas publiée), sans cache, `preview: true` dans la réponse. Les autres actions et blocs restent
  publiés. Le jeton est relu par `verify(token, purpose)` après extraction de la finalité (`PreviewToken.purposeOf`).

## R-08 — Affichage public

- `GET /api/public/actions?lang=` → `{ years: [{ schoolYear, label, actions: [ActionCard] }], preview }`, années ayant au
  moins une action, la plus récente d'abord. `ActionCard` : `id`, `date`, `place`, `title`, `description`, `shortNote`,
  `featured`, `photo` (`PublicImage`), `results[]` (`admitted`, `total`, `label`). Filtrage par langue côté API : champs
  vides `null`, résultats sans libellé dans la langue retirés (FR-015). Si aucun résultat affichable : `shortNote`.
- Pas de paramètre `year` : toutes les années tiennent en quelques Ko et les onglets basculent sans requête (SSR complet).
- Cache `actions-public` (Caffeine, une entrée par langue), vidé après validation (`ActionsChanged`,
  `@TransactionalEventListener(AFTER_COMMIT)`) sur publication, dépublication, suppression, ordre ; `Cache-Control`
  public 30 s, `no-store` en aperçu. Publication visible en < 60 s.

## R-09 — Rendu sur le site (maquettes `Main`, `Desktop`, `Mobile-AR`, `Desktop-AR`)

- Composant `cjd-actions` (`id="actions"`) sous le constat : titre `actions.title` (« Nos actions, année par année » /
  « أنشطتنا، سنة بعد سنة »), onglets d'années (`role="tablist"`, flèches gauche/droite et Début/Fin, tabindex itinérant),
  cartes (1 colonne mobile, 3 colonnes ≥ 1024 px). Onglet ouvert par défaut : l'année la plus récente.
- Ligne « où · quand » : `place · date` formatée par `Intl.DateTimeFormat(lang === 'ar' ? 'ar' : 'fr', { day, month: 'long',
  year, numberingSystem: 'latn' })` — chiffres occidentaux comme sur `Mobile-AR`. Lieu vide → date seule.
- **Résultat** : la maquette montre un nombre et un libellé (« 23 candidats ») ; le modèle (spec) porte admis / total.
  Affichage : `admitted` si `admitted = total`, sinon `admitted / total` (« 11 / 34 »), en grand, libellé dessous
  (`dl` en `column-reverse` comme la maquette). Écart signalé (spec § Hypothèses).
- **Mise en avant** (pas de maquette) : la carte occupe toute la largeur de la grille sur ordinateur (`lg:col-span-3`,
  photo à côté du texte, `lg:grid-cols-2`) et une photo plus haute au téléphone. Écart signalé.
- Image : `ui-image` (NgOptimizedImage, `srcset` du média), 3:2 ; alt vide du média → repère `[À CONFIRMER]` comme ailleurs.
- Aucune action publiée : titre de section + repère `actions.placeholder` (`[À CONFIRMER]`), pas d'onglets.
- Animations de la maquette (`data-reveal`) : non reprises (non exigées ; principe III).

## R-10 — Écrans du backoffice

- **Desktop (≥ 1024 px)** : `BO-PC-Actions` — colonne liste 380 px (titre, « Nouvelle », recherche, onglets d'années avec
  compteur, filtre de statut, lignes glissables) + panneau d'édition (en-tête, photo et métadonnées, colonnes FR | AR).
- **Mobile** : `/actions` = la liste en pleine largeur ; `/actions/new` et `/actions/:id` = `BO-Mobile-Action` plein écran
  (retour, pastille d'état, onglets FR / AR avec pastille orange si AR incomplet, barre collante Aperçu / Enregistrer /
  Publier).
- **Routage** : `actions` → `ActionsPage` (liste) avec enfants `new` et `:id` → `ActionEditor` dans un `router-outlet`.
  Signal `wide` : sur mobile, la liste est masquée quand un enfant est actif (balisage différent → signal autorisé).
  Garde `pendingChanges` (confirmation native du navigateur évitée : `bo-confirm-dialog`) en quittant une saisie non
  enregistrée.
- **Réordonnancement** : CDK Drag & Drop (vertical) sur ordinateur ; boutons « Monter » / « Descendre » sur chaque ligne
  (toujours visibles au téléphone, visibles au focus sur ordinateur) ; annonce `aria-live`. Envoi immédiat de l'ordre ;
  en cas d'échec, l'ordre précédent est rétabli avec un message.
- **Réutilisation** : `bo-publish-bar`, `bo-publication-header`, `bo-confirm-dialog`, `ui-counted-field`,
  `ui-media-picker` / `ui-media-crop` (emplacement `ACTION`), `ui-badge`, `ui-icon`, `ui-image`.
- **Nouveau composant partagé** : `ui-segmented-tabs` — le sélecteur segmenté (`role="tablist"`, fond `#E7E3D6`, onglet
  actif bleu marine) apparaît déjà dans `home-page` et `findings` (langues) et revient ici trois fois (langues et années
  du backoffice, années du site) : extraction dans `ui` (tabindex itinérant, flèches sensibles au sens d'écriture,
  contenu projeté pour les pastilles), adoptée par les deux écrans existants sans changer leurs identifiants de test.

## R-11 — Validation (API autorité)

| Champ | Limite (points de code, NFC) | Enregistrer | Publier |
|---|---|---|---|
| `title.fr` / `title.ar` | 140 | FR obligatoire | FR et AR obligatoires |
| `place.*` | 80 | — | — |
| `description.*` | 300 | — | — |
| `shortNote.*` | 80 | — | — |
| `results[i].label.*` | 120 | — | — |
| `results[i]` | `0 ≤ admitted ≤ total`, `1 ≤ total ≤ 100 000`, ≤ 4 éléments | oui | oui |
| `date` | date ISO, obligatoire | oui | oui |
| `schoolYear` | `2024 ≤ start ≤ courante` | oui | oui |
| `photoId` | média existant, emplacement `ACTION` | si présent | obligatoire + description FR |

Messages : « Le titre est obligatoire », « La date est obligatoire », « Le nombre d'admis ne peut pas dépasser le total »,
« 4 maximum », « N caractères au plus », « Caractères non autorisés », « Choisissez une photo pour publier »,
« Description française de la photo manquante », « Année scolaire inconnue ».

## R-12 — Journal et usages des médias

- Journal : `action.created`, `action.saved`, `action.published`, `action.unpublished`, `action.deleted`, `action.reordered` ;
  type `ACTION`, identifiant de l'action (ou année pour l'ordre) ; libellé « Action « <titre FR> » : publiée », etc.
- `ActionMediaUsage implements MediaUsageProvider` : photo publiée **et** photo du brouillon de toute action.

## R-13 — Textes du site

Clés `actions.title`, `actions.yearsLabel` (« Année scolaire » / « السنة الدراسية »), `actions.placeholder`,
`actions.resultsLabel` (lecteur d'écran : « Résultats » / « النتائج ») dans `fr.json` **et** `ar.json` ; les deux premiers
textes arabes viennent de `Mobile-AR`, les autres sont à faire relire par le bureau.
