# Feature Specification: Caisse : comptes et opérations

**Feature Branch**: `013-caisse`

**Created**: 2026-11-01

**Status**: Draft

**Input**: `docs/specs-input/013-caisse/spec-input.md` (SPEC 013, priorité P1 du module Finances, dépend de SPEC 001, 002, 003). Décisions de modèle : ADR-0007 (trésorerie, entiers MRU, opérations immuables, contre-passation).

## Maquettes de référence *(mandatory for UI features)*

Une planche mobile (390 px, `BO-Mobile-*`) ET une planche desktop (1440 px, `BO-PC-*`) par écran ; même priorité, acceptées ensemble. Écrans : « BO Caisse » (comptes et journal), « Nouvelle opération » (formulaire mobile en une colonne avec prise de photo) et « Validation » (file avec aperçu du justificatif). Planches à lire dans l'artifact de maquette avant de coder ; si elles restent illisibles, le signaler et ne rien inventer.

## Contexte

Module Finances : le trésorier tient la caisse du club (espèces, mobile money, banque) avec un justificatif pour chaque dépense ; l'administrateur valide. La caisse sert au bureau même avant la mise en ligne du site. C'est une comptabilité de **trésorerie**, pas une comptabilité en partie double.

## Clarifications

### Session 2026-12-02

Questions tranchées par l'agent (option recommandée, conforme à la spec fonctionnelle, à ADR-0007 et au code livré) ; le bureau peut les revoir.

- Q: Une recette ou un transfert doit-il être validé par un administrateur avant de compter dans le solde ? → A: Non. Seules les dépenses passent par « À valider » ; une recette ou un transfert est « Validé » dès son enregistrement, donc immuable aussitôt.
- Q: Qui peut annuler (contre-passer) une opération validée ? → A: L'administrateur seulement, avec un motif obligatoire ; le trésorier voit l'annulation et son motif.
- Q: L'exercice suit-il l'année scolaire ou l'année civile ? → A: L'année scolaire, bascule au 1er septembre (même règle que les actions, SPEC 006) ; l'exercice d'une opération se déduit de sa date.
- Q: Quelles catégories existent au démarrage ? → A: Recettes : « Don », « Cotisation », « Subvention », « Autre » (liste de l'US2) ; dépenses : « Autre » seulement, les autres sont créées par l'administrateur (complété le 2026-12-04, voir ci-dessous). « Cotisation » est réservée aux paiements de membres (SPEC 014) et n'est pas proposée à la saisie.
- Q: Faut-il suivre la maquette (validation au-delà de 5 000 MRU seulement, clôture mensuelle, contrôle des espèces) ou la spec (toute dépense validée) ? → A: La spec, décision du porteur de projet le 2026-12-02 (conflit noté au §6 de la spec fonctionnelle). Toute dépense passe par « À valider ». Les éléments de la maquette qui en découlent sont hors périmètre de la SPEC 013 : mention du seuil, clôture mensuelle, contrôle des espèces, frais de transfert saisis avec le transfert (ils se saisissent comme une dépense distincte), options « don anonyme » et « nom cité dans le bilan public » (à reprendre, le cas échéant, avec la SPEC 015).
- Q: Le solde d'ouverture d'un compte peut-il être modifié ? → A: Oui tant que le compte n'a aucune opération ; ensuite il est figé.
- Q: L'auteur d'une dépense peut-il la rejeter lui-même ? → A: Non. Le rejet suit la même règle que la validation (double contrôle) : un administrateur autre que l'auteur ; l'auteur corrige sa dépense au lieu de la rejeter.
- Q: Le solde total de l'écran Caisse inclut-il les comptes désactivés ? → A: Non, il additionne les comptes actifs (l'argent disponible) ; un compte désactivé garde son solde, visible sur sa carte et dans le journal.

### Session 2026-12-04

Planches BO-PC-Operation, BO-PC-Validation et BO-PC-Caisse lues dans la maquette distante (désormais accessible) ; questions posées au porteur de projet.

- Q: Sur ordinateur, « Nouvelle opération » et « Dépense à valider » s'ouvrent-elles en pages entières (maquette) ou dans un panneau à droite du journal (code livré) ? → A: Pages entières, comme la maquette (décision du porteur de projet, 2026-12-04) : titre et actions en en-tête, formulaire ou détail à gauche, colonne de droite avec le justificatif et l'« Effet sur le compte » (solde avant et après). Le téléphone ne change pas.
- Q: Faut-il créer dès l'installation les catégories de dépenses proposées par la maquette ? → A: Oui (décision du porteur de projet, 2026-12-04) : « Cours et fournitures », « Transport », « Restauration », « Communication », « Frais financiers », « Fonctionnement », en plus de « Autre » déjà présente (équivalent de « Autres dépenses »). Noms arabes fournis comme pour les recettes, relus par le bureau ; l'administrateur peut renommer ou désactiver chaque catégorie.
- Q: Quels éléments de BO-PC-Caisse non repris faut-il ajouter sur ordinateur ? → A: Le panneau latéral « À valider » et le « Solde du mois » ; l'export reste en CSV (FR-010), libellé « Exporter (CSV, Excel) » (décision du porteur de projet, 2026-12-04). Clôture mensuelle, contrôle des espèces et mention du seuil restent hors périmètre.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tenir les comptes de trésorerie (Priority: P1)

Le club garde son argent à plusieurs endroits : espèces, Bankily, Masrvi, banque. Chaque endroit est un compte avec son solde.

**Why this priority**: tout le module repose sur les comptes.

**Independent Test**: créer le compte « Espèces » avec un solde d'ouverture de 5 000 MRU ; l'écran Caisse affiche ce solde.

**Acceptance Scenarios**:

1. **Given** je crée un compte (nom, type espèces / Bankily / Masrvi / banque, solde d'ouverture), **When** j'enregistre, **Then** il apparaît dans la liste avec son solde.
2. **Given** les numéros Bankily et Masrvi renseignés dans les paramètres (SPEC 002), **When** je crée le compte correspondant, **Then** le numéro est rappelé à titre d'information et n'est pas ressaisi.
3. **Given** plusieurs comptes, **When** j'ouvre l'écran Caisse, **Then** je vois le solde de chaque compte et le solde total des comptes actifs en MRU.
4. **Given** un compte qui a des opérations, **When** je le désactive, **Then** il disparaît des choix de saisie mais reste dans l'historique ; un compte sans opération peut être supprimé.

---

### User Story 2 - Enregistrer une recette (Priority: P1)

Le trésorier enregistre un don de 2 000 MRU reçu sur Bankily ; le solde du compte augmente de 2 000.

**Why this priority**: sans recettes, la caisse ne reflète pas l'argent reçu.

**Independent Test**: enregistrer ce don ; le solde Bankily augmente de 2 000 MRU.

**Acceptance Scenarios**:

1. **Given** une recette (date, montant en MRU, compte, catégorie, libellé, justificatif facultatif), **When** j'enregistre, **Then** elle est enregistrée et le solde du compte augmente.
2. **Given** un montant nul, négatif ou avec décimales, **When** j'enregistre, **Then** l'enregistrement est refusé avec le message « Le montant doit être un nombre entier de MRU supérieur à 0 ».
3. **Given** une date future, **When** j'enregistre, **Then** l'enregistrement est refusé.
4. **Given** une recette de catégorie « cotisation », **When** je veux la saisir ici, **Then** ce n'est pas possible : elle est créée par la SPEC 014 lors du paiement d'un membre.

---

### User Story 3 - Enregistrer une dépense avec justificatif (Priority: P1)

Depuis mon téléphone, je photographie un reçu et j'enregistre une dépense de 1 500 MRU ; elle apparaît « À valider ».

**Why this priority**: c'est le cœur du contrôle des dépenses demandé par le bureau.

**Independent Test**: photographier un reçu et enregistrer la dépense ; son statut est « À valider » et le solde n'a pas bougé.

**Acceptance Scenarios**:

1. **Given** une dépense (date, montant, compte, catégorie, libellé, bénéficiaire) avec un justificatif (photo ou PDF), **When** j'enregistre, **Then** la dépense est enregistrée « À valider » et le solde du compte n'est pas encore diminué.
2. **Given** une dépense sans justificatif, **When** j'enregistre, **Then** l'enregistrement est refusé avec le message « Joignez un justificatif ».
3. **Given** une connexion qui coupe pendant l'envoi du justificatif, **When** l'envoi échoue, **Then** un bouton « Réessayer » apparaît et la saisie n'est pas perdue.
4. **Given** un visiteur non connecté, **When** il tente d'ouvrir l'adresse d'un justificatif, **Then** il reçoit 404 ou 403, jamais le fichier.
5. **Given** un écran d'ordinateur (≥ 1024 px), **When** j'ouvre « Dépense », **Then** la saisie occupe toute la page (journal masqué) avec « Annuler » et « Enregistrer la dépense » en en-tête, le justificatif se dépose par glisser-déposer, et la carte « Effet sur le compte » montre le solde avant et après (FR-017).

---

### User Story 4 - Valider ou rejeter une dépense (Priority: P1)

Le trésorier saisit une dépense ; l'administrateur la valide ; le solde baisse.

**Why this priority**: sans validation, le contrôle interne n'existe pas.

**Independent Test**: le trésorier saisit une dépense, l'administrateur la valide ; le solde baisse du montant.

**Acceptance Scenarios**:

1. **Given** l'administrateur ouvre « Validation », **When** la file s'affiche, **Then** il voit les dépenses « À valider » et leur justificatif sans quitter l'écran.
2. **Given** une dépense « À valider », **When** l'administrateur la valide, **Then** elle passe « Validée », le solde diminue, et son nom et la date sont enregistrés.
3. **Given** une dépense « À valider », **When** l'administrateur la rejette, **Then** il doit saisir un motif ; la dépense passe « Rejetée », sans effet sur le solde, et le trésorier voit le motif.
4. **Given** une dépense saisie par l'administrateur lui-même, **When** il tente de la valider, **Then** l'action est refusée : « Une autre personne doit valider ».
5. **Given** un trésorier, **When** il ouvre « Validation », **Then** il voit la liste sans bouton de validation, et l'API répond 403 s'il tente de valider.
6. **Given** un écran d'ordinateur et des dépenses « À valider », **When** l'administrateur ouvre la Caisse, **Then** le panneau « À valider » liste ces dépenses avec leur nombre et leur total ; « Valider » ouvre la dépense en page entière, où il la valide ; sur une dépense qu'il a saisie, seuls « Pièce » et « Voir » lui sont proposés (FR-017, FR-018).

---

### User Story 5 - Transférer entre deux comptes (Priority: P1)

Le trésorier transfère 10 000 MRU de « Espèces » vers « Banque » ; la somme des soldes ne change pas.

**Why this priority**: les mouvements internes sont fréquents (dépôt à la banque).

**Independent Test**: effectuer ce transfert ; le solde source baisse, le solde destination monte, le total reste le même.

**Acceptance Scenarios**:

1. **Given** un transfert (date, montant, compte source, compte destination), **When** j'enregistre, **Then** le solde source diminue et le solde destination augmente du même montant, dans une seule transaction.
2. **Given** une source identique à la destination, **When** j'enregistre, **Then** l'enregistrement est refusé.
3. **Given** un transfert qui rend le solde source négatif, **When** je le saisis, **Then** un avertissement s'affiche et l'enregistrement reste possible après confirmation.

---

### User Story 6 - Consulter le journal de caisse et l'exporter (Priority: P1)

Le trésorier consulte les opérations de la plus récente à la plus ancienne, les filtre et exporte le résultat.

**Why this priority**: c'est la base de la transparence interne et des bilans.

**Independent Test**: filtrer le journal sur un compte et une période, exporter ; le CSV contient exactement les lignes affichées.

**Acceptance Scenarios**:

1. **Given** le journal ouvert, **When** je l'affiche, **Then** les opérations sont classées de la plus récente à la plus ancienne, filtrables par période, compte, catégorie, type (recette, dépense, transfert) et statut.
2. **Given** une opération, **When** je l'ouvre, **Then** je vois son détail, son justificatif et son historique (qui a fait quoi, quand).
3. **Given** des filtres actifs, **When** j'exporte, **Then** je télécharge un CSV des opérations filtrées, et l'export est inscrit au journal d'activité.
4. **Given** le journal filtré sur un mois, **When** je l'affiche, **Then** son pied indique « Solde du mois » = recettes validées − dépenses validées de ce mois, transferts exclus ; sur toute autre période, le libellé devient « Solde de la période » (FR-019).

---

### User Story 7 - Corriger une erreur sans rien effacer (Priority: P2)

Une recette de 2 000 MRU a été validée par erreur. J'annule l'opération : le solde revient à sa valeur d'avant et les deux lignes restent visibles.

**Why this priority**: il faut pouvoir corriger, sans jamais effacer la trace.

**Independent Test**: annuler une recette validée ; le solde revient à sa valeur précédente, l'original est marqué « Annulée ».

**Acceptance Scenarios**:

1. **Given** une opération validée, **When** je l'annule avec un motif, **Then** le système crée une opération inverse liée à l'originale ; l'originale reste visible, marquée « Annulée ».
2. **Given** une opération validée, **When** je tente de la modifier ou de la supprimer, **Then** c'est impossible, ni dans l'interface ni par l'API.
3. **Given** une dépense « À valider » ou « Rejetée », **When** son auteur la modifie, **Then** elle repasse « À valider ».

---

### Edge Cases

- Justificatif de plus de 15 Mo ou de format non accepté (hors images et PDF) : refusé avec un message clair.
- Photo de justificatif : orientation EXIF corrigée et position GPS supprimée (SPEC 003) ; le PDF est conservé tel quel.
- Même opération saisie deux fois (date, montant, compte, libellé identiques) : avertissement de doublon, sans blocage.
- Deux personnes valident la même dépense en même temps : une seule validation est prise en compte, l'autre voit « Déjà traitée ».
- Compte désactivé : plus aucune saisie possible dessus.
- Une catégorie déjà utilisée ne peut pas être supprimée, seulement désactivée.
- Validation d'une dépense qui rend le solde du compte négatif : même avertissement que pour un transfert, validation possible après confirmation.
- Dépense « Rejetée » : elle n'est jamais supprimée ; son auteur peut la corriger (elle repasse « À valider ») ou la laisser rejetée.
- Opération datée d'un exercice passé : acceptée (rattrapage), rattachée à l'exercice de sa date.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le système DOIT gérer des comptes de trésorerie (nom, type, solde d'ouverture, actif) et calculer leur solde à partir des opérations validées.
- **FR-002**: Les montants DOIVENT être des entiers en MRU, sans décimale ; seule cette devise est gérée.
- **FR-003**: Le système DOIT gérer trois types d'opérations : recette, dépense, transfert entre deux comptes.
- **FR-004**: Une dépense DOIT avoir un justificatif (image ou PDF, 15 Mo au maximum) ; elle ne diminue le solde qu'une fois validée.
- **FR-005**: Seul un administrateur DOIT pouvoir valider ou rejeter une dépense ; un utilisateur NE DOIT NI valider NI rejeter une dépense qu'il a saisie. Un rejet DOIT avoir un motif.
- **FR-006**: Une opération validée DOIT être immuable : ni modification ni suppression (exception SPEC 035 : une dépense « Enregistrée », comptée sans décision, reste modifiable 7 jours par son auteur). Toute correction DOIT passer par une contre-passation liée à l'originale et motivée (ADR-0007).
- **FR-007**: Les justificatifs DOIVENT être stockés dans l'espace privé (SPEC 003) et lus uniquement par un administrateur ou un trésorier.
- **FR-008**: L'accès à la caisse DOIT être réservé aux rôles Administrateur et Trésorier ; un Éditeur reçoit 403 sur toutes les routes de la caisse.
- **FR-009**: Le système DOIT gérer une liste de catégories de recettes et de dépenses, modifiable par l'administrateur. Liste initiale : voir *Clarifications* (recettes : Don, Cotisation, Subvention, Autre ; dépenses : Cours et fournitures, Transport, Restauration, Communication, Frais financiers, Fonctionnement, Autre).
- **FR-010**: Le journal de caisse DOIT permettre les filtres période, compte, catégorie, type, statut, et l'export CSV.
- **FR-011**: Chaque création, validation, rejet, annulation, transfert et export DOIT être inscrit au journal d'activité (qui, quoi, quand, montant), sans le contenu des justificatifs.
- **FR-012**: Cette spec DOIT introduire le rôle **Trésorier** dans l'application (évolution de la SPEC 001 déjà livrée : migration, droits, invitation, garde de route).
- **FR-013**: Aucune donnée de la caisse NE DOIT être exposée par `/api/public/**` ; la publication de bilans agrégés relève de la SPEC 015.
- **FR-014**: Une recette ou un transfert DOIT être « Validé » dès son enregistrement ; seule une dépense passe par « À valider ».
- **FR-015**: Seul un administrateur DOIT pouvoir annuler une opération validée ; le motif est obligatoire.
- **FR-016**: Le solde d'ouverture d'un compte NE DOIT être modifiable que tant que le compte n'a aucune opération.
- **FR-017**: Sur ordinateur (≥ 1024 px), la saisie (« Nouvelle recette / dépense / transfert ») et le détail d'une opération (« Dépense à valider ») DOIVENT être des pages entières conformes à BO-PC-Operation et BO-PC-Validation : fil « Caisse › … », actions dans l'en-tête (Annuler / Enregistrer ; Refuser / Valider la dépense), colonne de droite avec le justificatif (zone « Glissez une image ou un PDF ici » en saisie, « Ouvrir en grand » en consultation) et la carte « Effet sur le compte » (solde du compte avant et après l'opération) en saisie.
- **Remplacé sur ordinateur par la SPEC 011.2** (liste commune) : le panneau « À valider » (FR-018) devient l'onglet « À valider » et la fiche à droite ; un clic sur une ligne ouvre la fiche, qui donne accès à la page entière (FR-017, inchangée pour la saisie) ; le solde de la période (FR-019) passe au-dessus de la liste ; l'export devient Excel et PDF (FR-010). Au téléphone, rien ne change.
- **FR-018**: Sur ordinateur, l'écran Caisse DOIT afficher à côté du journal un panneau « À valider » : nombre et total des dépenses en attente, et pour chacune libellé, compte, auteur, date et montant, avec « Pièce » (ouvre le justificatif ; absent si la dépense n'en a pas), « Refuser » et « Valider » qui ouvrent le détail de la dépense (motif et version exigés, FR-005). « Refuser » et « Valider » ne sont proposés qu'à un administrateur autre que l'auteur, droit calculé par le serveur pour chaque dépense de la liste (sinon « Voir ») ; le panneau montre les 5 plus récentes et, s'il y en a davantage, un lien « Voir les N dépenses dans le journal » (journal filtré sur « À valider ») ; sans dépense en attente, le panneau l'indique. Au téléphone, le bandeau « N dépenses à valider » reste seul.
- **FR-019**: Le pied du journal DOIT afficher, à côté du nombre d'opérations, le solde de la période filtrée : recettes validées − dépenses validées, transferts exclus (« Solde du mois » quand la période filtrée est un mois — « Ce mois-ci » ou « Mois précédent » —, « Solde de la période » pour toute autre période : exercice, toutes dates). Le bouton d'export DOIT s'intituler « Exporter (CSV, Excel) ».

### Key Entities

- **Compte de trésorerie**: nom, type (espèces `CASH`, `BANKILY`, `MASRVI`, banque `BANK`), solde d'ouverture, actif, créé par, date.
- **Opération**: type (recette `INCOME`, dépense `EXPENSE`, transfert `TRANSFER`), date, montant (entier MRU), compte (source et destination pour un transfert), catégorie, libellé, bénéficiaire (dépenses), statut (À valider `PENDING`, Validée `VALIDATED`, Rejetée `REJECTED`, Annulée `CANCELLED`), saisi par, validé ou rejeté par, date, motif, opération annulée (contre-passation), exercice.
- **Catégorie d'opération**: nom FR et AR, sens (recette ou dépense), actif.
- **Justificatif**: fichier privé, type, poids, opération, téléversé par, date.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un trésorier enregistre une dépense avec la photo de son reçu, au téléphone, en moins de 2 minutes.
- **SC-002**: À tout moment, solde d'un compte = solde d'ouverture + recettes validées − dépenses validées ± transferts (contrôle automatisé sur un jeu d'opérations aléatoires).
- **SC-003**: 100 % des routes `/api/admin/cashbook/**` refusent un Éditeur (403) et une requête sans session (401) ; aucun justificatif n'est lisible sans session d'un rôle autorisé (test automatisé).
- **SC-004**: Aucune opération validée ne peut être modifiée ni supprimée, y compris par appel direct à l'API (test automatisé).

## Assumptions

- **Validation (hypothèse)** : toute dépense est validée, sans seuil en MRU.
- **Double validation (hypothèse)** : un administrateur ne valide pas ses propres saisies ; s'il est le seul administrateur actif, la dépense reste « À valider » jusqu'à l'arrivée d'un second administrateur.
- **Solde négatif (hypothèse)** : avertir, sans bloquer, après confirmation.
- **Exercice** : année scolaire, bascule au 1er septembre (comme la SPEC 006) ; voir *Clarifications*.
- **Dons Bankily et Masrvi (hypothèse)** : saisis à la main en V1, sans import de relevé.
- **Doublons** : signalés par un avertissement, sans blocage.
- Les montants sont en MRU uniquement.
- **Version obligatoire (décision du porteur de projet, 2026-12-02)** : valider, rejeter, annuler ou modifier une opération exige la version affichée ; sans elle la demande est refusée, et une version périmée renvoie « Rechargez ». Personne ne décide ainsi sur un montant changé entre-temps.
- **Justificatifs (revue de sécurité)** : seule la personne qui a envoyé un justificatif peut le joindre ; un justificatif remplacé lors d'une correction est conservé (jamais purgé) ; celui d'une opération validée ou annulée ne se retire pas. Les métadonnées des PDF sont conservées (seules les photos sont nettoyées).
- **Maquettes desktop** : BO-PC-Operation et BO-PC-Validation lues le 2026-12-04 ; voir *Clarifications* et FR-017. Les éléments de ces planches qui découlent du seuil de 5 000 MRU, des frais de transfert ou des options de don restent hors périmètre (clarification du 2026-12-02). Éléments de BO-PC-Caisse : panneau « À valider » et « Solde du mois » repris (FR-018, FR-019) ; export CSV conservé ; clôture et contrôle des espèces hors périmètre.

## Dependencies

- SPEC 001 (comptes et rôles), SPEC 002 (numéros Bankily et Masrvi), SPEC 003 (stockage privé des justificatifs). Débloque les SPEC 014 et 015.
