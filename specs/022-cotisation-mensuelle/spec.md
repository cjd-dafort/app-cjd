# Feature Specification: Cotisation mensuelle (évolution de la SPEC 014)

**Feature Branch**: `022-cotisation-mensuelle`

**Created**: 2026-12-06

**Status**: Draft

**Spec parente**: [`specs/014-membres-cotisations`](../014-membres-cotisations/spec.md) — cette spec **modifie** la 014 ; tout ce qu'elle ne mentionne pas reste régi par la 014 (registre, doublon, ancien, anonymisation, droits, lien caisse).

**Input**: section « SPEC 014 — Membres et cotisations » révisée de la spécification fonctionnelle (Claude Doc *Spécification fonctionnelle — Site et backoffice C.J.D.*), et planches `BO-Mobile-Cotisations`, `BO-PC-Cotisations`, `BO-Mobile-Encaissement`, `BO-PC-Encaissement`. La maquette fait foi.

## Maquettes de référence *(mandatory for UI features)*

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Cotisations et registre | `BO-Mobile-Cotisations` | `BO-PC-Cotisations` |
| Encaisser une cotisation | `BO-Mobile-Encaissement` | `BO-PC-Encaissement` |

Même priorité, acceptées ensemble ; bascule à 1024 px ; aucun défilement horizontal de 360 à 1920 px.

## Contexte : ce qui change par rapport à la 014

| Sujet | SPEC 014 (livrée, PR #25) | SPEC 022 |
|---|---|---|
| Périodicité | Une cotisation annuelle par exercice, date limite | **Mensuelle** : 12 mois, de septembre à août |
| Barème | Un montant unique par exercice | Un montant **par catégorie de membre** et par exercice |
| Statut | Par exercice (À payer, En retard…) | **Par mois** (Payé, Partiel, Dû, À venir, Exempté) et résumé par membre (À jour, Partiel, En retard, Exempté) |
| Encaissement | Montant libre, excédent reporté sur l'exercice suivant | Choix des **mois couverts** ; montant supérieur au dû des mois choisis **bloqué** |
| Membre | Nom, téléphone, e-mail, adhésion, notes | + **catégorie**, **langue préférée** (FR/AR), **exemption** avec motif |
| Relance | — | WhatsApp prérempli dans la langue du membre, listant les mois dus |

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Voir qui est à jour, mois par mois (Priority: P1)

Le trésorier ouvre « Cotisations » et voit, pour l'exercice, la situation de chaque membre mois par mois.

**Why this priority**: c'est l'écran central de la maquette ; sans lui la cotisation mensuelle n'a pas de sens.

**Independent Test**: avec un barème de 500 MRU/mois et un membre ayant payé septembre et octobre, au 15 décembre l'écran montre sept. et oct. « Payé », nov. « Dû », déc. « À venir » (délai non échu), le membre « En retard » avec 500 MRU dus.

**Acceptance Scenarios**:

1. **Given** l'exercice en cours, **When** j'ouvre « Cotisations », **Then** je vois : encaissé sur l'attendu à ce jour (montant et %), nombre de membres à jour, en retard ou partiels (avec le montant dû), exemptés.
2. **Given** l'écran sur ordinateur, **When** je regarde le registre, **Then** chaque membre a une ligne avec nom, téléphone, catégorie, une case par mois (sept. → août) à l'état Payé / Partiel / Dû / À venir / Exempté, et le reste dû ; je filtre par statut et par catégorie et je cherche par nom ou téléphone.
3. **Given** l'écran sur téléphone, **When** je regarde la liste, **Then** chaque membre montre sa pastille de statut et un détail (« Payé jusqu'à déc. », « Doit sept. et oct. · 1 000 MRU », « Reste 200 MRU sur oct. », « Décision du bureau ») ; des onglets Tous / En retard / À jour filtrent la liste.
4. **Given** un mois dont le 1er + délai de paiement n'est pas dépassé, **When** il n'est pas payé, **Then** il est « À venir », jamais « Dû ».

---

### User Story 2 — Encaisser des mois de cotisation (Priority: P1)

**Why this priority**: c'est l'entrée d'argent ; elle alimente la caisse (SPEC 013).

**Independent Test**: encaisser 1 000 MRU pour novembre et décembre sur le compte Espèces ; une recette « Cotisations » de 1 000 MRU apparaît en caisse, les deux mois passent « Payé », un numéro de reçu est affiché.

**Acceptance Scenarios**:

1. **When** j'ouvre « Encaisser », **Then** je choisis le membre (les membres en retard sont proposés en premier), les mois couverts (les mois dus sont présélectionnés ; un mois à venir peut être payé d'avance), le montant reçu, le compte et la date.
2. **Given** des mois choisis, **Then** un récapitulatif affiche le dû des mois choisis et le montant saisi avant validation.
3. **When** je valide, **Then** une recette « Cotisations » est créée dans la caisse sur le compte choisi, l'écran confirme la recette et affiche le numéro du reçu, que je peux partager sur WhatsApp.
4. **Given** un montant inférieur au dû des mois choisis, **When** je valide, **Then** les mois sont couverts dans l'ordre et le dernier est « Partiel » avec son reste dû.
5. **Given** un montant supérieur au dû des mois choisis, **When** je valide, **Then** l'encaissement est bloqué avec un message invitant à ajouter un mois ou corriger le montant.

---

### User Story 3 — Définir le barème par catégorie (Priority: P1, administrateur)

**Independent Test**: fixer 500 MRU/mois pour « Membre actif » et 200 MRU/mois pour « Étudiant » ; un étudiant doit 200 MRU par mois échu.

**Acceptance Scenarios**:

1. **When** je définis le barème d'un exercice (montant mensuel par catégorie, délai de paiement), **Then** les montants attendus sont recalculés pour cet exercice uniquement.
2. **Given** des mois déjà payés, **When** je change le barème en cours d'exercice, **Then** les mois payés gardent le montant payé ; seuls les mois non payés prennent le nouveau montant.
3. **Given** une catégorie sans montant fixé, **Then** ses membres apparaissent « Montant à confirmer », sans retard.

---

### User Story 4 — Membre : catégorie, langue, exemption (Priority: P1)

**Acceptance Scenarios**:

1. **When** j'ajoute ou modifie un membre, **Then** je saisis sa catégorie et sa langue préférée (FR ou AR).
2. **When** je coche « Exempté » avec un motif obligatoire, **Then** tous ses mois sont « Exempté » et il n'est jamais compté en retard ; le détail affiche « Décision du bureau ».
3. **Given** un membre arrivé en cours d'exercice, **Then** il ne doit que les mois à partir de son mois d'adhésion ; les mois antérieurs ne sont ni dus ni affichés comme dus.

---

### User Story 5 — Relancer un membre en retard (Priority: P2)

**Acceptance Scenarios**:

1. **When** je touche « Relancer » sur un membre en retard, **Then** WhatsApp s'ouvre vers son numéro avec un message poli prérempli, en français ou en arabe selon sa langue préférée, qui liste les mois dus et le montant.
2. **Given** un membre sans téléphone, **Then** « Relancer » est désactivé avec l'explication.

### Edge Cases

- Annulation de la recette en caisse : les mois couverts par ce paiement redeviennent dus (ou à venir).
- Membre passé « Ancien » : ne doit plus les mois postérieurs à son départ ; son historique reste.
- Exemption retirée : les mois redeviennent calculés normalement à partir de la date de retrait.
- Paiement d'avance de tous les mois restants : accepté ; au-delà d'août, bloqué (pas de report sur l'exercice suivant).
- Exercice passé : tous les mois non payés sont « Dû ».
- Données de la 014 (cotisations annuelles déjà enregistrées) : reprises en paiements imputés mois par mois à partir de septembre.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le registre DOIT porter, en plus des champs de la 014 : catégorie (Étudiant, Membre actif, Bureau, Sympathisant — liste paramétrable), langue préférée (FR/AR), exemption (oui/non) et motif obligatoire si exempté.
- **FR-002**: Le barème DOIT être défini par exercice : montant mensuel par catégorie (MRU, entier ≥ 0) et délai de paiement en jours (0 à 30, défaut 30). Montants : `[À CONFIRMER]` par le bureau.
- **FR-003**: Le système DOIT calculer pour chaque membre et chaque mois de l'exercice (sept. → août) : dû, payé, reste et état (PAYÉ, PARTIEL, DÛ, À VENIR, EXEMPTÉ) ; un mois est dû quand le 1er du mois + délai est dépassé.
- **FR-004**: Le système DOIT résumer chaque membre en un statut : À_JOUR (rien de dû à ce jour), PARTIEL (le premier mois dû est partiellement payé), EN_RETARD (au moins un mois dû non payé), EXEMPTÉ, MONTANT_À_CONFIRMER.
- **FR-005**: Un encaissement DOIT préciser les mois couverts ; il crée une recette « Cotisations » en caisse (règle FR-004 de la 014 inchangée) ; un montant supérieur au dû des mois choisis DOIT être refusé.
- **FR-006**: Un changement de barème NE DOIT PAS modifier le montant des mois déjà payés.
- **FR-007**: L'écran Cotisations DOIT afficher les indicateurs, la grille mensuelle (ordinateur) et la liste avec détail (téléphone) décrits en US1, filtrables par statut et catégorie.
- **FR-008**: Le système DOIT proposer la relance WhatsApp en FR ou AR selon la langue du membre, listant les mois dus.
- **FR-009**: Le reçu (numéro et PDF, SPEC 013) DOIT indiquer les mois couverts.
- **FR-010**: L'export CSV DOIT contenir une colonne par mois, la catégorie et le reste dû.

### Key Entities

- **Membre** (014) + catégorie, langue préférée, exemption, motif.
- **Catégorie de membre** : libellé, ordre, active.
- **Barème** : exercice, délai de paiement, montant mensuel par catégorie.
- **Mois de cotisation** (calculé) : membre, mois, dû, payé, état.
- **Paiement de cotisation** (014) + mois couverts.

## Success Criteria *(mandatory)*

- **SC-001**: Le trésorier sait en moins de 10 secondes combien de membres sont en retard et pour quel montant, au téléphone comme sur ordinateur.
- **SC-002**: Un encaissement de deux mois se fait en moins de 1 minute au téléphone.
- **SC-003**: Somme des mois payés du registre = somme des recettes « Cotisations » de la caisse pour tout exercice (test automatisé).
- **SC-004**: 0 membre exempté ou « montant à confirmer » compté en retard (test automatisé).

## Assumptions

- La maquette fait foi sur la spec 014 d'origine (décision du 2026-12-06).
- Exercice de septembre à août ; fuseau Africa/Nouakchott.
- Délai de paiement par défaut 30 jours `[À CONFIRMER]`.
- L'excédent n'est plus reporté sur l'exercice suivant (remplace la clarification correspondante de la 014).
- Le travail mensuel déjà poussé sur la PR #25 (commits `5bfae8a`, `5a97b7e`) sera retiré de la 014 et repris dans cette spec.
