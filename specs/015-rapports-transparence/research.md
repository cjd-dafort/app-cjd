# Research : Rapports, subventions et transparence (SPEC 015)

Entrées : `spec.md` (avec *Clarifications* du 2026-12-11), `docs/specs-input/015-rapports-transparence/plan-input.md`, §2 de la spec technique, ADR-0001, ADR-0007, ADR-0008, code livré (SPEC 001 à 014, 022), planches BO-Mobile-Rapports, BO-PC-Rapports, Site-Transparence, Site-Transparence-Desktop lues dans l'artifact distant le 2026-12-11.

## R-01 — Nommage et place du module

- **Décision** : module Spring Modulith `mr.cjd.site.reports` ; routes `/api/admin/reports/**`, `/api/admin/grants/**`, `/api/admin/allocations/**`, `/api/admin/transparency/**`, `/api/public/transparency` ; écran du backoffice `/reports` (entrée déjà réservée dans `navigation.ts`) ; page publique `/:lang/transparence` ; migration `V015__reports.sql`.
- **Pourquoi** : ADR-0008 et le glossaire l'emportent sur `plan-input.md`, qui écrit `rapports`, `subvention`, `rattachement_operation`, `synthese_publique`, `/publier`, `/api/public/transparence`. Les termes nouveaux (Subvention → `Grant`, Bailleur → `funder`, Rattachement → `Allocation`, Synthèse publique → `TransparencyReport`, Groupe public de dépenses → `ExpenseGroup`, Convention → `agreement`) sont ajoutés au glossaire avant de coder.
- **URL publique** : `/fr/transparence` et `/ar/transparence` (le segment est du contenu, comme `/:lang/actualites/:slug`).

## R-02 — Lecture de la caisse et des cotisations sans franchir les frontières de module

- **Décision** : `reports` ne lit aucune table de `cashbook` ni de `members` directement. Deux interfaces publiques nouvelles :
  - `cashbook.api.CashFigures` : `year(FiscalYear)` (totaux par catégorie, séries mensuelles, soldes par compte, nombre de dépenses à valider), `transactions(Collection<UUID>)` (lignes d'opérations pour le rapport bailleur : date, type, montant, catégorie, libellé, statut, référence du justificatif, annulée ou non), `exists(UUID)`, `expenseCategories()`, `incomeCategories()`, `donationCount(FiscalYear)`, `years()` (exercices ayant au moins une opération + exercice en cours) ;
  - `members.api.DueFigures` : `summary(int fiscalYear)` (compteurs par statut, encaissé, dû à ce jour, attendu) délégué à `DueService.overview` sans les lignes nominatives.
- **Pourquoi** : ADR-0001 (monolithe modulaire, dépendances déclarées) ; les requêtes d'agrégat restent chez le propriétaire des tables, qui connaît les règles (annulation, contre-passation, transferts).
- **Alternatives rejetées** : requêtes SQL du module `reports` sur `cash_transaction` (contourne Modulith, duplique les règles de neutralisation) ; mettre les subventions dans `cashbook` (plan-input demande un module à part, et la caisse resterait seule propriétaire des règles d'immuabilité).

## R-03 — Règle de comptage (FR-002)

- **Décision** : un montant compte dans un rapport si `status = 'VALIDATED' AND reversal_of_id IS NULL` (opération validée qui n'est pas une contre-passation). Une originale annulée est `CANCELLED`, sa contre-passation a `reversal_of_id` : les deux sont exclues, ce qui revient à les neutraliser. Les transferts sont exclus des recettes et des dépenses mais comptent dans les entrées et sorties de chaque compte.
- **Soldes par compte** : même règle que les soldes de la SPEC 013 (`status IN ('VALIDATED','CANCELLED')`, contre-passations comprises) pour que « Disponible au … » égale exactement la somme des soldes de l'écran Caisse à cette date.
- **Pourquoi** : c'est la règle déjà utilisée par `TransactionQueries` pour le « Solde de la période » (SPEC 013, FR-019) ; un seul sens pour « validée et non annulée ».
- **Index** : `cash_transaction (transaction_date)` existe ; ajout de `cash_transaction_report (status, transaction_date) WHERE reversal_of_id IS NULL` dans `V015`, suffisant pour 500 opérations en < 3 s (SC-001), en pratique quelques millisecondes.

## R-04 — Rattachement d'une opération (FR-005)

- **Décision** : table `transaction_allocation` (clé = `transaction_id`, une ligne par opération rattachée, `grant_id` et `action_id` facultatifs) et table d'historique `transaction_allocation_history` (avant / après, auteur, date). La ligne `cash_transaction` n'est jamais modifiée, donc le déclencheur d'immuabilité de la SPEC 013 n'est pas touché.
- **Contrôles** : l'opération doit exister (`CashFigures.exists`) et ne pas être un transfert ni une contre-passation ; la subvention ne doit pas être clôturée pour un nouveau rattachement (un rattachement existant reste) ; l'action doit exister (`content.api.ActionDirectory`, nouvelle lecture minimale : id, titre FR, année).
- **Écran** : le champ « Subvention / Action » s'ajoute au détail d'une opération de la caisse (pages `cash` existantes), visible par l'administrateur et le trésorier ; il appelle `PUT /api/admin/allocations/{transactionId}`.

## R-05 — Subventions et convention privée

- **Décision** : table `grant_funding` (le mot `grant` est réservé en SQL) ; montant accordé `bigint` > 0 ; période `start_date ≤ end_date` ; statut `ONGOING`/`CLOSED` ; `partner_id` facultatif (logo, SPEC 007, lu par `team.api.TeamApi.visiblePartners`) ; `action_id` facultatif. Convention : PDF de 15 Mo au maximum via `media.api.PrivateDocuments` (sous `private/agreements/`), mêmes contrôles de signature que les justificatifs ; lecture `no-store`, `nosniff`, ADMIN et TREASURER seulement.
- **Suppression** : permise seulement sans rattachement (FR-015) ; sinon 409 « Clôturez la subvention ».
- **Chiffres** : reçu, dépensé, part dépensée (arrondi à l'entier, 0 % si reçu = 0), reste = reçu − dépensé, à recevoir = max(accordé − reçu, 0), dépassement = max(dépensé − accordé, 0).

## R-06 — Synthèse publique : modèle brouillon / publié et copie figée (FR-008, FR-009)

- **Décision** : table `transparency_report`, une ligne par exercice (`fiscal_year` unique), héritant du socle `PublishableContent` (statut, version, publié par / le). Deux colonnes `jsonb` : `draft` (réglages et textes : groupes de dépenses, catégories « aux élèves », bailleurs retirés, textes FR/AR) et `published` (copie figée complète : chiffres calculés, intitulés, bailleurs, nombre de dons, textes, date). « Publier » recalcule les chiffres dans la transaction et écrit `published` ; rien d'autre ne le modifie.
- **« Modifiée depuis la publication » (FR-012, US6.7)** : l'écran compare les chiffres figés aux chiffres recalculés et l'état `PUBLISHED_MODIFIED` du socle quand le brouillon diffère.
- **Une seule synthèse sur le site** (FR-016) : l'API publique lit la synthèse publiée de l'exercice le plus récent ; publier un exercice plus récent la remplace.
- **Dépublier** : `published = NULL`, statut `DRAFT` ; le brouillon est conservé.
- **Groupes** : pré-remplis à la création depuis la synthèse précédente, sinon depuis la maquette (R-07) ; une catégorie de dépense active ou utilisée dans l'exercice et absente de tout groupe est ajoutée au dernier groupe au calcul, et l'écran le signale.

## R-07 — Pré-remplissage d'après la maquette (rien d'inventé)

- **Groupes** : « Cours et fournitures » = {Cours et fournitures} ; « Transport des enseignants et des élèves » = {Transport} ; « Repas pendant les sessions » = {Restauration} ; « Fonctionnement, communication et frais » = {Fonctionnement, Communication, Frais financiers, Autre}. Catégories repérées par leurs identifiants fixes de `V013_3` / `V013` (renommer une catégorie ne casse rien). Intitulés arabes laissés vides → l'écran affiche `[À CONFIRMER]` et la publication en arabe est bloquée tant qu'ils manquent (le français peut être publié seul, US6.8).
- **« Directement aux élèves »** : pré-cochés Cours et fournitures, Transport, Restauration (texte de la maquette « cours, fournitures, transport et repas »).
- **Textes** : les textes FR de la maquette sont proposés comme valeurs initiales du brouillon ; aucun texte AR inventé : vides, marqués `[À CONFIRMER]`.

## R-08 — Nombre de dons de particuliers et identification de « Don »

- **Décision** : la catégorie « Don » est repérée par son identifiant fixe de `V013` (`00000000-0000-7013-8000-000000000001`) ; `donationCount` compte les recettes validées non annulées de cette catégorie dans l'exercice.
- **Pourquoi** : un renommage garde l'identifiant, donc le chiffre publié ne change pas ; une catégorie utilisée ne peut pas être supprimée (SPEC 013).
- **Alternative rejetée (constatée à l'implémentation)** : un code système `DONATION` sur `cash_category`. Dans la caisse, toute catégorie à code système est réservée à un autre module (`CashCategory.selectable()`, `CategoryService`) : « Don » aurait disparu de la saisie des recettes.

## R-09 — Bailleurs cités (clarification du 2026-12-11)

- **Décision** : une subvention est citée si au moins une recette validée non annulée qui lui est rattachée tombe dans l'exercice, et si l'administrateur ne l'a pas retirée dans le brouillon. On publie le nom du bailleur et, si la subvention est liée à un partenaire visible (SPEC 007), l'URL publique de son logo, copiée dans la version figée. Deux subventions du même bailleur → une seule entrée.

## R-10 — Exports CSV et impression (clarification du 2026-12-11, décision n° 27)

- **Décision** : CSV écrits avec `common.CsvWriter` (UTF-8 avec BOM, `;`), comme la caisse. « Journal des opérations » = export existant de la caisse avec le filtre d'exercice (`GET /api/admin/cashbook/transactions/export.csv?from=&to=`) ; « Cotisations par membre » = export existant de la SPEC 022. Chaque export de `reports` publie `ActivityPerformed`.
- **Impression** : route du backoffice `/reports/print/annual?year=` (et `/reports/grants/:id/print`) ; feuille `@media print` qui masque la coque, affiche l'en-tête de l'association, les emplacements de signature et la mention « Exercice non clôturé » ; le bouton « Bilan de l'AG · PDF » ouvre cette page et lance `window.print()`. Site : page `/:lang/transparence` (rendue côté serveur, imprimable) liée par « Bilan complet (PDF) ».
- **Aucune dépendance PDF** ; aucune dépendance front nouvelle.

## R-11 — Graphiques sans bibliothèque

- **Décision** : composants `ui` en SVG calculé (barres mensuelles groupées, barres proportionnelles par catégorie, barre empilée des ressources, barre de progression des subventions). Chaque graphique a `role="img"`, un titre et une description, et le détail chiffré est présent en texte à côté (tableau ou liste) ; info-bulle au toucher et au survol, et au clavier.
- **Pourquoi** : constitution III (poids du site), principes de la maquette ; une bibliothèque de graphiques pèserait > 20 ko.

## R-12 — Site public : présence, cache, aperçu

- **Décision** : `reports` fournit l'implémentation de `publicsite.TransparencyPresence` (chemins `/fr/transparence` et `/ar/transparence` quand une synthèse est publiée dans la langue). L'API publique répond `Cache-Control: public, max-age=60` (spec technique) ou 404 ; un jeton d'aperçu valide (mécanisme `PreviewToken` existant) sert le brouillon calculé avec `no-store` et `preview: true`. Le site remplace `TransparencyService.published` par `GET /api/public/transparency?lang=` (section de la page d'accueil, entrée de navigation, page `/:lang/transparence`) ; bandeau « Aperçu — non publié » quand `preview` est vrai.
- **Données exposées** : uniquement les champs de la copie figée (FR-010) ; aucun identifiant interne d'opération, de catégorie ou de subvention.

## R-13 — Écrans sans planche

- **Décision** : formulaire de subvention (modèle des formulaires BO-*-Operation : une colonne au téléphone, page entière avec colonne de droite sur ordinateur pour la convention) ; rapport d'une subvention (en-tête en cartes chiffrées comme les « kpi » de BO-PC-Rapports, liste d'opérations comme le journal de la caisse) ; préparation de la synthèse (aperçu à droite sur ordinateur, onglets « Réglages / Textes / Aperçu » au téléphone avec `ui-segmented-tabs`) ; champ de rattachement (liste native dans le détail d'une opération). À faire relire au porteur de projet avec la livraison (spec, *Assumptions*).

## R-14 — Écarts gardés avec la maquette

- « Excel » : CSV (clarification de la SPEC 013 du 2026-12-04).
- « PDF signable » / « Bilan complet (PDF) » : impression navigateur (clarification du 2026-12-11).
- Donateurs particuliers nommés : remplacés par « Et N dons de particuliers. Merci. » (clarification du 2026-12-11).
- « Validé par le trésorier et le président » : texte fixe, sans nom.
- Sélecteur d'exercice : le libellé « (clôturé) » est calculé (31 août passé), sans acte de clôture (décision n° 28).
- Section « Transparence » (comparée à Site-Transparence et Site-Transparence-Desktop) : ancre `#transparency` (identifiants en anglais, ADR-0008) au lieu de `#transparence` ; « Bilan publié le … » sans « validé par le trésorier et le président » (rien ne le vérifie dans l'application) ; textes éditables avec `{exercice}` et `{suivant}` remplacés au calcul ; « Bilan complet (PDF) » ouvre la page `/:lang/transparence`, imprimée par le navigateur ; la couleur `#98A2B3` de la 4ᵉ part de la barre devient le jeton `muted` (#667085, contraste 3:1) et `#B0466E` devient le jeton `plum`.
- Captures 390 et 1440 px (écrans sans planche et écrans à comparer aux planches) : `captures/*.webp`, produites par `web/e2e/captures-015.spec.ts` après `node scripts/seed-demo.mjs`. Sur le serveur de développement du site, `/media` n'est pas servi : logos du site et des bailleurs absents des captures (repli sur le texte de remplacement).
- Sans dépense sur l'exercice, l'encart « N % des dépenses directement aux élèves » est omis (un « 0 % » serait trompeur).

## R-16 — Référence du justificatif dans le rapport bailleur (implémentation)

- **Décision** : la caisse ne numérote pas ses justificatifs. Le rapport bailleur (écran, CSV, version imprimable) les désigne par « J- » suivi des 8 derniers caractères hexadécimaux de l'identifiant du justificatif, en majuscules (partie aléatoire de l'UUID v7, donc sans collision pratique sur une subvention). La référence est stable et se retrouve dans la caisse depuis l'opération liée.
- **Totaux par catégorie** du rapport : dépenses qui comptent (validées, hors contre-passation), de la plus forte à la plus faible, parts en pour cent dont la somme fait 100.
- **Alternatives écartées** : numéro séquentiel de justificatif (changement du module caisse hors périmètre) ; nom de fichier (non conservé).

## R-15 Bloc « Exports » (implémentation)

- **Quatrième ligne** : la maquette montre trois exports ; FR-007 exige aussi le bilan en CSV. Le bloc ajoute donc « Bilan de l'exercice · Excel » (`/api/admin/reports/annual/export.csv`) entre « Bilan de l'AG · PDF signable » et « Journal des opérations · Excel ».
- **Impression non journalisée** : seuls les fichiers produits par l'API (CSV) sont inscrits au journal d'activité ; une page d'impression n'est qu'une lecture du bilan, et le navigateur produit le PDF sans que le serveur le sache.
- **Emplacement** : carte de la colonne de droite à côté du graphique sur ordinateur ; liste en bas de l'écran au téléphone (après l'état des cotisations).
