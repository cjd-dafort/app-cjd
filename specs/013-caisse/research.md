# Research : Caisse (SPEC 013)

Entrées : `spec.md` (avec *Clarifications* du 2026-12-02), `docs/specs-input/013-caisse/plan-input.md`, ADR-0007, ADR-0008, code livré (SPEC 001 à 010).

## R-01 — Nommage et place du module

- **Décision** : module Spring Modulith `mr.cjd.site.cashbook` ; routes `/api/admin/cashbook/**` ; écran du backoffice `/cash` (entrée déjà réservée dans `navigation.ts`) ; migration `V013__cashbook.sql`.
- **Pourquoi** : ADR-0008 et le glossaire (`Caisse` → `CashBook`, `Opération` → `Transaction`, `Trésorier` → `TREASURER`) l'emportent sur `plan-input.md`, qui écrit `caisse`, `compte_tresorerie`, `/valider`, `TRESORIER`.
- **Écarts avec plan-input** : tous les chemins et tables passent en anglais (voir `data-model.md` et `contracts/cashbook-api.yaml`).

## R-02 — Rôle Trésorier

- **Décision** : valeur `TREASURER` ajoutée à l'énumération `Role` et à la contrainte `users_role_check` (dans `V013__cashbook.sql`). L'autorité Spring reste `ROLE_<role>` (déjà générique dans `SessionOpening`). `CurrentUser.admin` ne change pas.
- Côté front : type `Role` étendu, invitation et changement de rôle proposent « Trésorier » ; `roleGuard('TREASURER')` sur `/cash` (un administrateur passe toujours) ; `roleGuard('EDITOR')` ajouté aux écrans éditoriaux pour qu'un trésorier n'y entre pas (l'API les lui refuse déjà : toutes les règles existantes sont `hasAnyRole('ADMIN','EDITOR')` ou `hasRole('ADMIN')`).
- **Vérifié** : aucune route `/api/admin/**` existante n'est ouverte à « tout utilisateur connecté » hormis `counters` et `auth/me` ; le trésorier n'obtient donc aucun accès éditorial par la seule création du rôle.

## R-03 — Solde calculé, montants entiers

- **Décision** : montants `bigint` / `long` (> 0, entiers MRU). Le solde d'un compte est calculé par une requête d'agrégat : `opening_balance + Σ effet` sur les opérations de statut `VALIDATED` ou `CANCELLED` (une opération annulée reste comptée, sa contre-passation la neutralise). Effet : recette `+`, dépense `−`, transfert `−` sur la source et `+` sur la destination ; une contre-passation (`reversal_of_id` non nul) inverse le signe.
- **Pourquoi** : ADR-0007 (jamais de solde saisi à la main) ; quelques milliers d'opérations par an, l'agrégat SQL suffit, pas de cache.
- **Alternative écartée** : solde stocké et mis à jour : risque d'écart, aurait demandé un test d'invariant en plus.

## R-04 — Cycle de vie et immuabilité

- `PENDING` (dépense seulement) → `VALIDATED` | `REJECTED` ; `REJECTED` → `PENDING` (modifiée par son auteur) ; `VALIDATED` → `CANCELLED` (annulation par un administrateur, crée la contre-passation `VALIDATED`). Recette et transfert naissent `VALIDATED` (FR-014).
- **Déclencheur SQL** `cash_transaction_guard` : refuse tout `DELETE` ; refuse tout `UPDATE` d'une ligne `VALIDATED` ou `CANCELLED`, sauf la transition `VALIDATED` → `CANCELLED` qui ne touche que `status`, `cancelled_by`, `cancelled_at`, `cancel_reason`, `version`. Le contrôle Java (méthodes de l'entité) refuse en amont avec un message clair.
- Une contre-passation ne peut pas elle-même être annulée (on ressaisit l'opération correcte).

## R-05 — Justificatif envoyé avant l'opération

- **Décision** : `POST /api/admin/cashbook/receipts` (multipart) stocke le fichier et renvoie un `receiptId` non rattaché ; la création ou la modification d'une opération référence ce `receiptId`. Une dépense sans `receiptId` est refusée (« Joignez un justificatif »). Un justificatif non rattaché depuis plus de 24 h est supprimé par un passage nocturne.
- **Pourquoi** : US3 scénario 3 (« Réessayer » sans perdre la saisie) : seul le fichier est renvoyé, le formulaire reste en mémoire ; et la règle « dépense sans justificatif refusée » reste vraie à la création. `plan-input` proposait `POST /operations/{id}/justificatif`, qui obligeait à créer d'abord une dépense sans pièce.
- Lecture : `GET /api/admin/cashbook/receipts/{id}` (ADMIN, TREASURER), `Cache-Control: private, no-store`, `Content-Disposition: inline`, `X-Content-Type-Options: nosniff`.
- **Complément après revue de sécurité** : un justificatif remplacé lors d'une correction n'est plus détaché « nu » (il aurait été purgé la nuit suivante) : il garde `replaced_from` et n'est jamais purgé ; seule la personne qui l'a envoyé peut le joindre ; garde SQL `cash_receipt_guard` (V013_1). Caddy limite le corps de `POST /receipts` à 17 Mo, comme les médias. Les métadonnées des PDF sont conservées (seules les photos sont réencodées).

## R-06 — Stockage privé et traitement des photos

- **Décision** : nouvelle interface publique du module `media` : `media.api.PrivateDocuments` avec `store(String folder, InputStream, long size)` → `StoredDocument(key, contentType, size)` et `read(key)`. L'implémentation réutilise `FileCheck` (type réel par signature, 15 Mo), corrige l'orientation EXIF et réencode les photos en JPEG (ce qui retire la position GPS et toutes les métadonnées), conserve le PDF tel quel. Clés : `private/receipts/{aaaa}/{mm}/{uuid}.{jpg|pdf}`.
- **Vérifié** : `MediaCleanup` ne balaie que `^(private/)?\d{4}/\d{2}/[^/]+$` ; `private/receipts/…` n'est donc jamais pris pour un orphelin de la médiathèque. `LocalMediaService` ne sert jamais `private/`, et Caddy non plus (ADR-0003).
- Formats acceptés : JPEG, PNG, WebP (reconnus par `FileCheck`) et PDF (signature `%PDF-`) ; SVG et HEIC refusés (415) avec « Formats acceptés : photo (JPEG, PNG, WebP) ou PDF ». Un navigateur mobile qui prend la photo via `capture` livre du JPEG.

## R-07 — Avertissements confirmables (doublon, solde négatif)

- **Décision** : la création (ou la validation) répond `409` avec `type` = `…/warnings` et une liste `warnings` (`DUPLICATE`, `NEGATIVE_BALANCE`) tant que la requête ne contient pas `confirmedWarnings` couvrant chacun d'eux. Le front affiche l'avertissement et renvoie la requête avec la confirmation.
- Doublon : même type, date, montant, compte(s) et libellé (insensible à la casse et aux espaces) parmi les opérations non annulées.
- Solde négatif : le solde du compte débité (source ou compte de la dépense) deviendrait < 0 après l'opération (transfert) ou la validation (dépense).

## R-08 — Concurrence

- `@Version` sur `cash_transaction`. Deux validations simultanées : la seconde échoue → `409` « Déjà traitée » (gestion d'`ObjectOptimisticLockingFailureException`), et une dépense qui n'est plus `PENDING` répond le même message.

## R-09 — Exercice

- **Décision** : l'exercice se déduit de la date (bascule au 1er septembre, même règle que `content.domain.SchoolYear`) ; petite classe `cashbook.domain.FiscalYear`, pas de colonne stockée. Le filtre « période » du journal prend `from`/`to` ; le front propose le mois et l'exercice.
- **Pourquoi** : pas de dépendance de `cashbook` vers les internes de `content` (ADR-0001) ; la règle tient en une ligne.

## R-10 — Export CSV

- **Décision** : extraire la mise en forme CSV de `MessageCsvWriter` vers `common.CsvWriter` (BOM UTF-8, `;`, CRLF, citation RFC 4180, neutralisation des formules) et l'utiliser dans les deux modules. Colonnes : date, type, statut, libellé, catégorie, compte, compte destination, bénéficiaire, montant signé, saisi par, validé ou rejeté par, motif, contre-passation de. Aucun contenu de justificatif.
- Aucune dépendance nouvelle.

## R-11 — Catégories initiales

- **Décision** (Clarifications) : migration qui insère « Don », « Cotisation » (code système `DUE`, non proposée à la saisie, réservée à la SPEC 014), « Subvention », « Autre » en recettes, « Autre » en dépenses. Noms arabes : تبرع، اشتراك، منحة، أخرى (à relire par le bureau). ~~Les autres catégories de dépenses du club restent `[À CONFIRMER]`~~ : **remplacé le 2026-12-04** (clarification FR-009) : `V013_3` crée les catégories de dépenses de la maquette (Cours et fournitures, Transport, Restauration, Communication, Frais financiers, Fonctionnement ; noms arabes à relire par le bureau) ; l'administrateur peut les renommer ou les désactiver.

## R-12 — Rappel des numéros Bankily et Masrvi

- **Décision** : `SettingsApi.donationNumber(String type)` → `Optional<String>` (le trésorier n'a pas accès à `/api/admin/settings`). `GET /api/admin/cashbook/accounts` renvoie, pour un compte `BANKILY` ou `MASRVI`, le numéro des paramètres en lecture seule (`null` s'il est encore au repère).

## R-13 — Ordre des migrations Flyway

- **Problème** : `V013__cashbook.sql` sera appliquée avant `V011__…` (SPEC 011, livrée plus tard). Flyway refuse par défaut une migration plus ancienne que la dernière appliquée.
- **Décision** : `spring.flyway.out-of-order: true` dans `application.yml`. Les migrations des modules sont indépendantes (tables distinctes) ; la CI rejoue toujours toutes les migrations sur base vide.
- **Alternative écartée** : numéroter selon l'ordre de livraison (casserait la règle « numérotées par spec » de `api/CLAUDE.md`). **Retenue depuis** (décision du 25/12/2026) : les nouvelles migrations suivent l'ordre d'arrivée ; `out-of-order` reste actif pour les anciennes.

## R-14 — Maquettes

- 2026-12-02 : l'artifact distant n'était pas lisible (« not found ») ; premiers écrans faits d'après la copie de secours `docs/design/sources/`.
- 2026-12-04 : artifact distant lu (BO-Mobile-Caisse, BO-Mobile-Operation, BO-Mobile-Validation, BO-PC-Caisse, BO-PC-Operation, BO-PC-Validation). Les sources mobiles de la copie de secours sont à jour (mêmes lignes) ; **BO-PC-Operation et BO-PC-Validation n'y sont pas encore copiées** (chaque lecture de l'artifact, qui appartient à une autre organisation, demande un accord : à synchroniser lors de la prochaine mise à jour de `docs/design/`).
- ~~Desktop : formulaire d'opération en panneau latéral et détail/validation dans la colonne de droite~~ : **remplacé le 2026-12-04** par FR-017 (pages entières, BO-PC-Operation et BO-PC-Validation). Comptes et catégories restent en `bo-form-dialog` (aucune planche).
- Fidélité mobile (T077, 2026-12-04) : corrigés d'après les planches — total avec « Recettes du mois » / « Dépenses du mois » en deux colonnes, boutons rapides + / − (Dépense plus large), bandeau « à valider » avec icône d'alerte ; type d'opération en sélecteur segmenté, montant centré en 44 px, catégorie en liste déroulante, bouton d'enregistrement en barre fixée en bas ; pastille de statut dans la barre du détail, montant en 38 px, « Valider » en bleu nuit avec coche.
- Écarts gardés (mobile) :
  - sous-titre « Exercice … · visible par le trésorier et les administrateurs » (la maquette écrit « · octobre » ; la période est déjà dans le titre du journal) ;
  - lignes « Type » et « Exercice » en plus dans le détail (FR-012, exercice affiché) ;
  - « Ajouter une photo ou un PDF » (la maquette écrit « Ajouter une photo » ; le PDF est accepté, FR-004) ; « Donateur ou payeur (facultatif) » au lieu de « Donateur » ;
  - rappel « une dépense ne peut pas être validée par la personne qui l'a saisie » sans le seuil de 5 000 MRU (hors périmètre) ;
  - message vide « Aucune opération pour ces critères » (le journal a plus de filtres que la maquette).
- Écarts gardés (ordinateur) :
  - panneau « À valider » limité aux 5 plus récentes, avec « Voir les N dépenses dans le journal » (FR-018) ; pied « Validation par un administrateur différent de l'auteur » (rappel de FR-005) ;
  - « Refuser » et « Valider » du panneau ouvrent le détail en page entière, où se font le motif et la confirmation (FR-005 : motif et version exigés), au lieu de décider depuis la liste ;
  - « Exporter (CSV, Excel) » au lieu de « Exporter en Excel » : un seul fichier CSV, lisible par Excel (FR-019) ;
  - fil « Caisse › nouvelle opération » / « modifier l'opération » ; « Refuser » reste un bouton qui ouvre le motif (le bouton « Confirmer le refus » est dans le bloc du motif) ;
  - retirés de BO-PC-Operation et BO-PC-Validation : seuil de 5 000 MRU, frais de transfert, options de don (hors périmètre) ;
  - « Recettes / Dépenses du mois » et « Solde du mois » suivent tous les filtres du journal (« solde de la période filtrée », FR-019).
  - en-tête de BO-PC-Caisse : « Recette » en bleu nuit (+) et « Dépense » en or (−) repris ; la ligne de chiffres clés reste en deux blocs (carte « Disponible sur les N comptes » pleine largeur puis grille des comptes avec « Gérer ») au lieu d'une seule grille `1.35fr repeat(4, 1fr)` : le nombre de comptes est libre (pas toujours 4) et « Gérer » doit rester à côté des comptes ; pas de puce de couleur par compte (aucune couleur de compte dans le modèle) ;
  - pied « N opérations · Solde du mois » au lieu de « 9 opérations · octobre 2026 » (la période est déjà dans le titre du journal) ;
  - revue d'accessibilité (2026-12-04) : « Refuser » et « Valider » du panneau passent l'intention au détail (`?decision=reject` ouvre le motif, `?decision=validate` place le focus sur « Valider la dépense ») ; la carte « Effet sur le compte » est lue avec le champ montant (`aria-describedby`) plutôt qu'annoncée à chaque frappe.
- Éléments de maquette hors périmètre (décision du 2026-12-02) : seuil 5 000 MRU, clôture mensuelle, contrôle des espèces, frais de transfert, don anonyme / nom dans le bilan public.
