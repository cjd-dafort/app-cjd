# Glossaire FR → EN des identifiants

Règle (ADR-0008) : tous les identifiants du code sont en anglais. **Une seule traduction par terme métier** :
l'ajouter ici avant de coder. Les libellés visibles, commentaires, specs et commits restent en français.

## Domaine

| Français | Anglais | Notes |
|---|---|---|
| Accroche (page d'accueil) | `Hero` | `/api/admin/hero`, table `hero` ; arabe : مقدّمة الصفحة الرئيسية |
| Actualité | `News` | invariable : `NewsItem` pour un élément |
| Action | `Action` | `/api/admin/actions`, table `action` |
| Fermer les sessions (d'un compte) | `revokeSessions` | `DELETE /api/admin/users/{id}/sessions`, journal `SESSIONS_REVOKED` (SPEC 001.3) |
| Mon compte | `Account` | écran `/account` du backoffice (SPEC 001.2) ; AR : حسابي |
| Session (d'un compte) | `session` | AR : جلسة ; liste `GET /api/auth/me/sessions` |
| Appareil | `device` | AR : جهاز ; libellé « navigateur · système » d'une session |
| Résultat (d'une action) | `ActionResult` | table `action_result` |
| Chiffre (valeur d'un résultat d'action) | `value` (`figure` sur la carte : `UiActionFigure`) | colonne `action_result.value`, texte affiché tel quel (SPEC 006.3) |
| Fiche (d'une action) | `ActionSheet` | écran `/actions/:id` (SPEC 006.3) |
| Lieu | `place` | |
| Mention courte | `shortNote` | |
| Date (d'une action) | `date` | colonne `action_date` |
| Année scolaire | `SchoolYear` / `schoolYear` | entier de début : `2025` = « 2025-2026 » |
| Mettre en avant, action à la une | `featured` | une par année scolaire ; `PUT /api/admin/actions/{id}/featured` (SPEC 006.3) |
| Ordre (position dans une liste) | `position` | |
| Bureau (équipe) | `Board` | paquet `team` pour le module ; écran `/board` |
| Membre du bureau | `BoardMember` | `/api/admin/board-members` ; ne pas confondre avec `Member` (adhérent) |
| Fiche du registre liée (membre du bureau) | `registryLink` | colonne `board_member.registry_member_id` (SPEC 007.1) |
| Années au bureau | `termYears` | colonne `board_member.term_years` (SPEC 033), jamais publiée |
| Actif / Ancien (membre du bureau) | `ACTIVE` / `FORMER` | |
| Partenaire | `Partner` | `/api/admin/partners`, table `partner` |
| Financement (subvention d'un partenaire) | `funding` | `PartnerFundings`, `PartnerAdmin.Funding` (SPEC 007.2) |
| Public cible (« Devenir partenaire ») | `Audience` | 4 lignes fixes : `PUBLIC`, `NGO`, `COMPANY`, `INSTITUTION` |
| Qui sommes-nous (bloc) | `About` | `/api/admin/about`, table `about` ; écran `/about` |
| Mission (du bloc) | `AboutMission` | table `about_mission` |
| Page introuvable (404) | `NotFound` | composant `cjd-not-found`, clés `notFound.*` (SPEC 010.1) |
| Vision / Présentation / Zone d'action | `vision` / `presentation` / `actionArea` | |
| Constat et résultats | `Findings` | `/api/admin/findings`, table `findings` |
| Texte d'explication (du constat) | `explanation` | |
| Chiffre de départ | `KeyFigure` | `keyFigures`, colonne `key_figures` |
| Résultat (d'examen) | `ExamResult` | `examResults`, colonne `exam_results` |
| Admis / total (d'un résultat) | `admitted` / `total` | |
| À confirmer (chiffre) | `toConfirm` | |
| Caisse | `CashBook` | module `cashbook`, `/api/admin/cashbook`, écran `/cash` |
| Opération (de caisse) | `Transaction` | `CashTransaction`, table `cash_transaction` |
| Compte de trésorerie | `CashAccount` | table `cash_account` ; types `CASH`, `BANKILY`, `MASRVI`, `BANK` |
| Solde / solde d'ouverture | `balance` / `openingBalance` | |
| Recette / Dépense / Transfert | `INCOME` / `EXPENSE` / `TRANSFER` (`TransactionType`) | |
| Catégorie (d'opération) | `CashCategory` | sens `INCOME` / `EXPENSE` (`CategoryDirection`) |
| Justificatif | `Receipt` | `CashReceipt`, table `cash_receipt` |
| Visionneuse de justificatif | `ReceiptViewer` | composant `bo-receipt-viewer` (SPEC 013.2) ; série de justificatifs d'une opération : `receipts` |
| Bénéficiaire (« Payé à ») | `payee` | |
| Libellé (d'une opération) | `label` | |
| À valider / Validée / Rejetée / Annulée | `PENDING` / `VALIDATED` / `REJECTED` / `CANCELLED` (`TransactionStatus`) | |
| Valider / Rejeter / Annuler (une opération) | `validate` / `reject` / `cancel` | |
| Don anonyme | `donorAnonymous` | colonne `donor_anonymous` (SPEC 013.4) |
| Nom cité dans le bilan public | `donorNamePublic` | colonne `donor_name_public` : accord recueilli, pas encore publié |
| Contre-passation | `reversal` | colonne `reversal_of_id` |
| Annulation d’une validation | `undoValidation` | « Annuler » après validation ; journal `cash.transaction.validation_undone` (SPEC 011.3) ; distinct de `cancel` (contre-passation) |
| Numéro d’opération | `number` | « OP-AAAA-NNNN », colonnes `number_year` et `number_seq` (SPEC 013.1) |
| Contrôle de caisse (comptage des espèces) | `CashCount` | table `cash_count`, `/api/admin/cashbook/counts` |
| Écart de caisse | `countGap` | opération à valider ; catégories système `COUNT_SHORTAGE`, `COUNT_SURPLUS` |
| Clôture (du mois) | `MonthClosing` | table `cash_month_closing`, `/api/admin/cashbook/closings`, écran `/cash/closing` |
| Trace des modifications (d’une opération) | `TransactionChange` | table `cash_transaction_change`, ancienne et nouvelle valeur |
| Motif | `reason` | |
| Exercice | `FiscalYear` | année de début, bascule au 1er septembre |
| Compte source / destination (transfert) | `account` / `targetAccount` | |
| Avertissement à confirmer | `Warning` (`DUPLICATE`, `NEGATIVE_BALANCE`) | `confirmedWarnings` |
| Cotisation | `Due` | `/api/admin/dues`, table `due` |
| Barème (de cotisation) | `DueScale` | table `due_scale` |
| Paiement de cotisation | `DuePayment` | table `due_payment` |
| Adhésion (droit d'entrée payé une fois) | `membershipFee` | catégorie de recette « Adhésion », distincte de la cotisation (SPEC 038) |
| Versement (repris d'un classeur) | `importedDue` | un montant annuel, en une ou deux parts : `date_group_id` (SPEC 038) |
| Mensualité, délai de grâce | `amount` (barème), `graceDays` | colonnes `due_scale.amount`, `due_scale.grace_days` |
| État d'un mois (Payé, Partiel, Dû, À venir, Exempté, Non concerné) | `MonthState` (`PAID`, `PARTIAL`, `DUE`, `UPCOMING`, `EXEMPT`, `NOT_OWED`) | `NOT_OWED` : avant l'adhésion ou après le départ (SPEC 022) |
| Mois de cotisation (figé) | `DueMonth` | table `due_month` ; origine `SCALE`, `CUSTOM`, `EXEMPT` (SPEC 022) |
| Montant du barème par catégorie | `DueScaleAmount` | table `due_scale_amount` |
| Part d'un paiement imputée à un mois | `DuePaymentMonth` | table `due_payment_month` ; part non imputée : `unallocated` |
| Reçu de cotisation (remis au membre) | `DueReceipt` | table `due_receipt` ; ne pas confondre avec `Receipt` (justificatif) |
| Numéro de reçu | `receiptNumber` | `CJD-2026-0001` ; série `IncomeReceiptNumbers`, table `income_receipt_counter` |
| Corriger une erreur (de barème) | `correction` | `/api/admin/dues/scales/{year}/correction` |
| Exemption (de cotisation) | `exemption` | colonnes `member.exempt_since`, `member.exempt_reason` |
| Langue préférée | `preferredLanguage` | colonne `member.preferred_language` |
| Encaisser (une cotisation) | `pay` | écran `/dues/pay` |
| Relance (d'une cotisation en retard) | `DueReminder` | table `due_reminder`, écran `/dues/remind` (SPEC 014.3) |
| Catégorie de membre (Étudiant, Membre actif, Bureau, Sympathisant) | `MemberCategory` (`STUDENT`, `ACTIVE_MEMBER`, `BOARD`, `SUPPORTER`) | colonne `member.category` |
| Ancien (membre) / Actif | `FORMER` / `ACTIVE` | |
| Membre | `Member` | `/api/admin/members`, table `member` |
| Registre des membres | `registry` | export `/api/admin/members/export.xlsx` (SPEC 014.1) |
| Carte de membre | `MembershipCard` | `/api/admin/cards`, table `membership_card` ; page publique `/:lang/verifier`, lien court `/v/:code` |
| Numéro de membre | `memberNumber` | colonne `member.member_number`, affiché `CJD-0042` |
| Code de vérification | `verificationCode` | 12 caractères Crockford, affiché `XXXX-XXXX-XXXX` |
| Générer / Réémettre / Révoquer (une carte) | `generate` / `reissue` / `revoke` | |
| Active / Révoquée / Remplacée / Expirée (carte) | `ACTIVE` / `REVOKED` / `REPLACED` / `EXPIRED` | `EXPIRED` calculé, jamais stocké |
| Motif de révocation (Perdue ou volée, Départ du club, Erreur) | `RevocationReason` (`LOST`, `LEFT_CLUB`, `ERROR`) | |
| Planche (de cartes) | `sheet` | `/api/admin/cards/sheet.pdf` |
| Photo (du membre) | `photo` | colonne `member.photo_key` |
| Rapport | `Report` | |
| Rapports (module) | `reports` | `/api/admin/reports`, écran `/reports` |
| Bilan d'exercice | `AnnualReport` | `/api/admin/reports/annual` |
| Subvention | `Grant` | table `grant_funding` (`grant` est réservé en SQL), `/api/admin/grants` ; statuts `GRANTED` (Accordée) / `ONGOING` (En cours) / `CLOSED` (Clôturée) (`GrantStatus`) ; « Accordée » est stockée par `awaiting_start` (SPEC 015.1) |
| Soldée (subvention) | `SETTLED` | statut affiché, non stocké : subvention en cours, montant reçu supérieur à 0 et reste nul (SPEC 015.3) |
| Bailleur | `funder` | |
| Montant accordé / reçu / dépensé / reste / à recevoir / dépassement | `grantedAmount` / `received` / `spent` / `remaining` / `toReceive` / `overrun` | |
| Dépassement du montant reçu | `receivedOverrun` | dépensé − reçu ; `overrun` se mesure au montant accordé |
| Numéro de justificatif (J-01) | `receiptNumber` | calculé par subvention ; la référence permanente reste `receiptReference` |
| Hors période (opération) | `outsidePeriod` | |
| Convention (de subvention) | `agreement` | `agreementReference`, `agreement_document_id` |
| Rattachement (d'une opération) | `Allocation` | table `transaction_allocation`, `/api/admin/allocations` |
| Synthèse publique (transparence) | `TransparencyReport` | table `transparency_report`, `/api/public/transparency` ; page publique `/:lang/transparence` |
| Exercice clôturé (31 août passé) | `closed` | champ de l’état d’une synthèse ; seul un exercice clôturé se publie (SPEC 015.2) |
| Empreinte des chiffres affichés | `figuresToken` | renvoyée à la publication, refusée (`FIGURES_CHANGED`) si le calcul a changé |
| Dons regroupés avec « Autre » | `donationsGrouped` | un ou deux dons dans l’exercice : montant ajouté à « Autre », nombre non publié |
| Groupe public de dépenses | `ExpenseGroup` | |
| Directement aux élèves (part) | `directShare` | catégories `directCategoryIds` |
| Don (catégorie) | `DONATION_CATEGORY` | identifiant fixe `00000000-0000-7013-8000-000000000001` (V013) |
| Paramètres (du site) | `Settings` | |
| Média | `Media` | invariable |
| Utilisateur | `User` | |
| Message (formulaire de contact) | `Message` | |
| Tableau de bord | `Dashboard` | `/api/admin/dashboard`, écran `pages/dashboard` (SPEC 011) |
| Journal (d'activité) | `AuditLog` | `/api/admin/audit-log`, table `audit_log`, écran `/activity` (SPEC 011) |
| À faire (tableau de bord) | `Todo` | `TodoItem`, `todo` dans `/api/admin/dashboard` (SPEC 011) |
| Fil d'activité | `ActivityFeed` | `ui-activity-feed` |
| Domaine (d'une activité) | `ActivityDomain` | `CONTENT`, `MESSAGES`, `CASH`, `MEMBERS`, `CARDS`, `REPORTS`, `USERS`, `SETTINGS`, `LOGIN`, `OTHER` (SPEC 011.1) |
| Changement (ancienne → nouvelle valeur) | `ActivityChange` | `field`, `from`, `to`, `masked` ; colonne `audit_log.changes` (SPEC 011.1) |
| Détail (d'une activité) | `detail` | objet concerné ; colonne `audit_log.detail` (SPEC 011.1) |
| Activité automatique | `automatic` | activité sans personne (SPEC 011.1) |
| Page d'accueil (écran du backoffice) | `HomePage` | |

## Rôles et statuts

| Français | Anglais |
|---|---|
| Administrateur | `ADMIN` |
| Éditeur | `EDITOR` |
| Trésorier | `TREASURER` |
| Brouillon | `DRAFT` |
| Publié | `PUBLISHED` |
| Programmé (actualité) | `SCHEDULED` |
| Nouveau / Lu / Traité (message) | `NEW` / `READ` / `HANDLED` |
| Type de contact (e-mail / téléphone) | `EMAIL` / `PHONE` (`ContactType`) |
| Profil « Vous êtes » : parent ou élève, futur bénévole, donateur, ONG ou bailleur de fonds, entreprise, institution publique | `PARENT_OR_STUDENT`, `FUTURE_VOLUNTEER`, `DONOR`, `NGO_OR_FUNDER`, `COMPANY`, `PUBLIC_INSTITUTION` (`Profile`) |
| Copie e-mail (à envoyer / envoyée / échec / non tentée) | `PENDING` / `SENT` / `FAILED` / `SKIPPED` (`CopyStatus`) |

## Technique

| Français | Anglais |
|---|---|
| Jeton | `Token` |
| Lien magique | `MagicLink` (chemin `link`) |
| Connexion / Déconnexion | `login` / `logout` |
| Moi (utilisateur courant) | `me` / `CurrentUser` |
| Mot de passe | `password` |
| Mot de passe oublié | `forgot-password` (route `/admin/forgot-password`) |
| Nouveau mot de passe | `new-password` (route `/admin/new-password`) |
| Solidité (du mot de passe) | `strength` (composant `password-strength`) |
| Publier | `publish` |
| Dépublier | `unpublish` | |
| Programmer / déprogrammer | `schedule` / `unschedule` |
| Abandonner les modifications | `discardDraft` (chemin `discard-draft`) |
| Slug (adresse lisible) | `slug` |
| Couverture (image) | `cover` |
| Date affichée | `displayDate` |
| Aperçu de partage | `sharePreview` |
| Image de partage (Open Graph) | `ShareImage` |
| Aperçu | `preview` |
| Finalité (d'un jeton) | `purpose` |
| Valeur / libellé | `value` / `label` |
| Monter / descendre (réordonner) | `moveUp` / `moveDown` |
| Résumé | `summary` |
| Langue | `Locale` |
| Texte bilingue | `BilingualText` |
| Recadrage | `Crop` |
| Emplacement (d'un média) | `Slot` |
| Cadrage de mise en avant (16:9, action) | `featuredCrop` | colonne `featured_crop` ; versions `featured_variants` (SPEC 003.1) |
| Format (ratio d'un cadrage) | `Ratio` | `16:9`, `3:2`, `1:1` ; bannière d'accueil `HERO` en 16:9 (SPEC 003.1) |
| Erreurs (champ de formulaire) | `errors` |
| Version d'une action (instantané) | `revision` | table `action_revision`, entité `ActionRevision` (SPEC 006.2) ; types `CREATED`, `SAVED`, `PUBLISHED`, `RESTORED` |
| Restaurer une version | `restore` | `POST …/revisions/{id}/restore` ; distinct de la restauration de sauvegarde (`infra/backup/restore.sh`) |
| Historique (écran des versions) | `history` | route `actions/:id/history` du backoffice |
| Version de travail / en ligne / ancienne (rôle dans l'historique) | `WORKING` / `ONLINE` / `PAST` | calculé à la lecture, jamais stocké (SPEC 006.2, data-model) |
| Modifié par / le | `updatedBy` / `updatedAt` |
| Barre d'onglets | `TabBar` |
| Liste (modèle commun, ordinateur) | `DataList` / `ListState` |
| Onglet rapide (d'une liste) | `tab` / `ListTab` |
| Sélection (lignes cochées) | `selection` |
| Fiche (à droite d'une liste) | `detail` / `panel` |
| Validation groupée | `BulkValidation` |
| Tri (d'une liste) | `sort` / `TransactionSort` |
| Menu latéral | `Sidebar` |
| Menu principal (groupe du menu latéral) | `NavGroup` / `group` | `id` : `content`, `exchanges`, `finance`, `settings` (spec 026) |
| Menu réduit (aux icônes) | `collapsed` | service `SidebarState`, clé `cjd-bo-sidebar-collapsed` (spec 026) |
| Panneau flottant (sous-menus du menu réduit) | `flyout` | spec 026 |
| Total à traiter (d'un menu principal) | `total` | somme des pastilles numériques (spec 026) |
| Dépenses à valider (compteur) | `pendingExpenses` | `/api/admin/counters`, administrateur seulement (spec 026) |
| « Plus » (écran mobile) | `More` |
| Coque (layout du backoffice) | `Shell` |
| Mise en page des écrans hors coque (connexion, lien) | `AuthShell` | composant `bo-auth-shell` (spec 017) |
| Zone de dépôt (glisser-déposer d'une image) | `Dropzone` | `data-testid="dropzone"` du `ui-media-picker` (spec 017) |

## Exploitation (spec 012)

| Français | Anglais | Notes |
|---|---|---|
| Sauvegarde | `backup` | service Compose `backup`, script `infra/backup/backup.sh` |
| Restauration | `restore` | `infra/backup/restore.sh` |
| Mise en production | `deploy` | `infra/deploy.sh`, workflow `release.yml` |
| Page de maintenance | `maintenance` | clés Transloco `maintenance.*`, `web/maintenance/` |
| Supervision | `monitor` | service Compose `monitor` (Uptime Kuma) |
| Signal de vie | `heartbeat` | `infra/backup/heartbeat.sh` |
| Premier administrateur (commande) | `create-admin` | `docker compose run --rm api create-admin <email>` |
| Migration (commande) | `migrate` | `docker compose run --rm api migrate` |
| Mode démonstration | `demo mode` | propriété `cjd.demo.mode`, variable `CJD_DEMO_MODE` (SPEC 025) |
| Lot de démonstration | `demo batch` | fichiers `api/src/main/resources/db/demo/{site,club}/V*` (contenu du site ; membres, caisse et rapports), historique `flyway_demo_history` |
| Reprise (des données du club) | `club data import` | module `clubimport`, commande `import-club-data`, colonne `imported` (SPEC 038) |
| Date à confirmer | `datePending` | colonne `cash_transaction.date_pending` ; confirmée par `confirm-date` (SPEC 038) |
| Décision (sur une anomalie d'un classeur) | `Decision` | fichier `decisions.csv`, hors du dépôt (SPEC 038) |
| Repère (chiffre clé du tableau de bord) | `tile` | `DashboardTiles` (SPEC 030) |
| Recherche globale | `search` | `GET /api/admin/search` |
| Onglet (d'une liste) | `tab` | journal : `FINANCE`, `CONTENT`, `ACCOUNTS` |
| Mois à clôturer | `monthToClose` | tâche `MONTH_TO_CLOSE` |
| Cartes à générer | `cardsToGenerate` | tâche `CARDS_TO_GENERATE` |
| Numéros de don | `donationNumbers` | Bankily, Masrvi ; tâche `DONATION_NUMBERS` |
| Frais de transfert | `fee` | dépense liée, `fee_of_id` (SPEC 035) |
| Seuil de validation | `validationThreshold` | `cjd.cashbook.validation-threshold` (SPEC 035) |
| Enregistrée (sans décision) | `decided = false` | statut `VALIDATED` sans `decidedBy` (SPEC 035) |

## Paquets API

`mr.cjd.site.{auth, settings, media, content, messages, team, dashboard, publicsite, cashbook, demo, common}` ; sous-paquets
`api`, `domain`, `infra`, `web`.

## Exceptions (restent en français)

- URL publiques du site (`/fr/…`, `/ar/…`) : contenu, suivent la spec fonctionnelle.
- Clés de fichiers déjà stockées sur disque : données, pas code.
- Commentaires, messages utilisateur, libellés du backoffice, documentation, specs, commits.
- `@DisplayName` des tests (le nom de méthode, lui, est en anglais).

Environnement de recette (SPEC 024) : `staging` dans le code (à ne pas confondre avec la recette de caisse, `INCOME`) ; son adresse est `http://<IP du VPS>:9091`.
