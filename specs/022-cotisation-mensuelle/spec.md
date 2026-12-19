# Feature Specification: Cotisation mensuelle (évolution de la SPEC 014)

**Feature Branch**: `022-cotisation-mensuelle`

**Created**: 2026-12-06 · **Révisée**: 2026-12-19

**Status**: Draft

**Spec parente**: [`specs/014-membres-cotisations`](../014-membres-cotisations/spec.md) — cette spec **modifie** la 014 ; tout ce qu'elle ne mentionne pas reste régi par la 014 (registre, doublon, ancien, anonymisation, droits, lien caisse).

**Input**: `docs/specs-input/022-cotisation-mensuelle/spec-input.md` ; section « SPEC 014 — Membres et cotisations » de la spécification fonctionnelle (version synchronisée le 2026-12-15) et planches ci-dessous. La maquette fait foi.

## Maquettes de référence *(mandatory for UI features)*

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Cotisations (suivi) | `BO-Mobile-Cotisations` | `BO-PC-Cotisations` |
| Encaisser une cotisation | `BO-Mobile-Encaissement` | `BO-PC-Encaissement` |
| Barème des cotisations | `BO-Mobile-Bareme` | `BO-PC-Bareme` |

Même priorité, acceptées ensemble ; bascule à 1024 px ; aucun défilement horizontal de 360 à 1920 px. Les noms, montants et numéros des planches sont des exemples, jamais recopiés comme contenu.

## Contexte : ce qui est livré et ce qui reste

La reprise de la SPEC 014 (tâches T050 à T054) a déjà livré une première cotisation mensuelle. La SPEC 022 la complète ; elle ne la refait pas.

| Sujet | Déjà livré (SPEC 014) | Apporté par la SPEC 022 |
|---|---|---|
| Suivi | Grille de 12 mois, indicateurs, filtres statut et catégorie, export CSV mensuel | Montants et états exacts quand les mois n'ont pas tous le même montant |
| Barème | Une mensualité unique par exercice, délai de paiement | Un montant **par catégorie** ; un changement ne touche que les mois à venir |
| Encaissement | Montant libre imputé depuis septembre, excédent reporté ou conservé | Choix des **mois couverts**, récapitulatif, confirmation ; excédent **bloqué** |
| Reçu | — | Reçu numéroté en PDF, partageable sur WhatsApp |
| Membre | Catégorie facultative ; mensualité particulière motivée, par exercice | **Langue préférée**, **exemption** motivée, catégorie nécessaire au calcul |
| Arrivée en cours d'exercice | Cotisation due en totalité | Due à partir du mois d'adhésion |
| Relance | WhatsApp en français, sans les mois | En français ou en arabe, avec la liste des mois dus |

### Hors périmètre

- Écran de registre et fiche détaillée (`BO-*-Registre`, `BO-Mobile-Membre`) : SPEC 014.1. La 022 ajoute seulement les champs langue et exemption au formulaire et à la fiche existants.
- Écran de relance avec message modifiable, relance de plusieurs membres et trace de la relance (`BO-*-Relance`) : SPEC 014.3.
- Reçu d'un **don** : SPEC 013. La 022 ne délivre que les reçus de cotisation.
- Périodicité annuelle, paiement en ligne, envoi automatique de messages.

## Clarifications

### Session 2026-12-19

La première réponse est une décision de l'utilisateur ; les suivantes sont déduites de la spec, de la SPEC 014 et de la maquette (hypothèses à faire valider par le bureau).

- Q: Si l'administrateur s'est trompé en saisissant une mensualité, peut-il corriger le montant des mois déjà dus mais pas encore payés ? → A: Oui, par une action distincte « Corriger une erreur », réservée à l'administrateur, avec motif obligatoire inscrit au journal ; elle recalcule les mois dus sans aucun paiement, jamais les mois payés ou partiels.
- Q: À quel exercice rattacher un paiement reçu cette année pour des mois d'un exercice passé ? → A: Aux mois couverts pour le suivi des cotisations ; à la date du paiement pour la caisse et pour la série de numéros du reçu.
- Q: Les paiements enregistrés avant la SPEC 022 reçoivent-ils un numéro de reçu ? → A: Non ; la numérotation commence avec les encaissements de la SPEC 022.
- Q: Que devient la part déjà versée d'un mois « Partiel » quand le membre est exempté ? → A: Elle reste comptée dans l'encaissé et en caisse ; seul le reste du mois n'est plus dû.
- Q: Que se passe-t-il si une exemption a été posée par erreur ? → A: Pendant l'exercice où elle a été posée, son retrait propose « Exemption posée par erreur », qui rétablit les mois dus à leur ancien montant (décision de l'utilisateur) ; sinon, le retrait ordinaire s'applique.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Voir qui est à jour, mois par mois (Priority: P1)

Le trésorier ouvre « Cotisations » et voit, pour l'exercice, la situation de chaque membre mois par mois.

**Why this priority**: c'est l'écran central de la maquette ; sans lui la cotisation mensuelle n'a pas de sens.

**Independent Test**: avec un montant de 500 MRU par mois, un délai de 30 jours et un membre ayant payé septembre et octobre, au 15 décembre l'écran montre sept. et oct. « Payé », nov. « Dû », déc. « À venir » (délai non échu), le membre « En retard » avec 500 MRU dus.

**Acceptance Scenarios**:

1. **Given** l'exercice en cours, **When** j'ouvre « Cotisations », **Then** je vois : encaissé sur l'attendu à ce jour (montant et %), nombre de membres à jour, en retard ou partiels (avec le montant dû), exemptés.
2. **Given** l'écran sur ordinateur, **When** je regarde le registre, **Then** chaque membre a une ligne avec nom, téléphone, catégorie, une case par mois (sept. → août) à l'état Payé / Partiel / Dû / À venir / Exempté, et le reste dû ; je filtre par statut et par catégorie et je cherche par nom ou téléphone.
3. **Given** l'écran sur téléphone, **When** je regarde la liste, **Then** chaque membre montre sa pastille de statut et un détail (« Payé jusqu'à déc. », « Doit sept. et oct. · 1 000 MRU », « Reste 200 MRU sur oct. », « Décision du bureau ») ; des onglets Tous / En retard / À jour filtrent la liste, les membres « Partiel » figurant dans « En retard ».
4. **Given** un mois dont le 1er jour + délai de paiement n'est pas dépassé, **When** il n'est pas payé, **Then** il est « À venir », jamais « Dû ».
5. **Given** un membre qui a payé décembre d'avance mais pas novembre, **When** novembre est échu, **Then** novembre est « Dû », décembre « Payé », et le membre est « En retard ».

---

### User Story 2 — Encaisser des mois de cotisation (Priority: P1)

Le trésorier choisit le membre et les mois payés, saisit la somme reçue et remet un reçu.

**Why this priority**: c'est l'entrée d'argent ; elle alimente la caisse (SPEC 013).

**Independent Test**: encaisser 1 000 MRU pour novembre et décembre sur le compte Espèces ; une recette « Cotisations » de 1 000 MRU apparaît en caisse, les deux mois passent « Payé », un numéro de reçu est affiché.

**Acceptance Scenarios**:

1. **When** j'ouvre « Encaisser », **Then** je choisis le membre (les membres en retard sont proposés en premier, les autres par recherche), les mois couverts, le montant reçu, le compte, la date et une note facultative.
2. **Given** un membre choisi, **Then** ses mois dus ou partiels sont présélectionnés, ses mois payés ne peuvent pas être choisis, un mois à venir peut être ajouté pour être payé d'avance, et le montant proposé est le dû des mois choisis.
3. **Given** des mois choisis, **Then** un récapitulatif affiche le membre, les périodes, le dû, le compte et le montant reçu avant validation ; sans mois choisi ou avec un montant nul, la validation est impossible.
4. **When** je valide, **Then** une recette « Cotisations » est créée dans la caisse sur le compte choisi, et l'écran confirme la recette, le nouveau statut du membre et le numéro du reçu ; je peux encaisser pour un autre membre ou revenir aux cotisations.
5. **Given** un montant inférieur au dû des mois choisis, **When** je valide, **Then** les mois choisis sont couverts du plus ancien au plus récent et le premier mois non soldé est « Partiel » avec son reste dû ; l'écran l'annonce avant la validation.
6. **Given** un montant supérieur au dû des mois choisis, **When** je le saisis, **Then** l'encaissement est bloqué avec un message invitant à ajouter un mois payé d'avance ou à corriger le montant.
7. **Given** un encaissement confirmé, **When** je touche « Reçu PDF », **Then** j'obtiens un reçu numéroté indiquant le membre, le montant en chiffres et en lettres, la date, le compte et les mois couverts.
8. **Given** un encaissement confirmé, **When** je touche « WhatsApp », **Then** WhatsApp s'ouvre vers le membre avec un message prérempli dans sa langue (montant, mois couverts, numéro du reçu) ; rien ne part sans mon action.

---

### User Story 3 — Définir le barème par catégorie (Priority: P1, administrateur)

L'administrateur fixe, pour un exercice, la mensualité de chaque catégorie de membre et le délai de paiement.

**Why this priority**: sans montant, aucun dû ni retard ne peut être calculé.

**Independent Test**: fixer 500 MRU par mois pour « Membre actif » et 200 MRU par mois pour « Étudiant » ; un étudiant doit 200 MRU par mois échu, un membre actif 500 MRU.

**Acceptance Scenarios**:

1. **When** j'ouvre le barème, **Then** je vois l'exercice choisi, la périodicité « Mensuelle », un montant par catégorie et le délai de paiement ; une catégorie sans montant affiche un repère `[À CONFIRMER]`.
2. **When** j'enregistre les montants d'un exercice pour la première fois, **Then** ils s'appliquent à tous les mois de cet exercice, et à cet exercice seulement.
3. **Given** un barème déjà fixé, **When** je change un montant en cours d'exercice, **Then** seuls les mois à venir encore impayés prennent le nouveau montant ; les mois déjà dus, partiels ou payés gardent l'ancien. L'écran l'indique avant l'enregistrement.
4. **Given** une catégorie sans montant fixé, **Then** ses membres apparaissent « Montant à confirmer », sans retard.
5. **Given** un trésorier, **When** il ouvre « Cotisations », **Then** il voit les montants du barème mais ne peut ni les modifier ni les corriger.
6. **Given** un montant saisi par erreur (5 000 au lieu de 500 MRU) et des mois déjà dus, **When** l'administrateur choisit « Corriger une erreur », saisit le bon montant et un motif, puis confirme, **Then** les mois dus sans aucun paiement et les mois à venir impayés de cette catégorie prennent le bon montant ; les mois payés ou partiels ne changent pas, et la correction est inscrite au journal avec son motif.
7. **Given** une correction sans motif, **When** je la confirme, **Then** elle est refusée.

---

### User Story 4 — Renseigner catégorie, langue et exemption d'un membre (Priority: P1)

Le trésorier complète la fiche du membre pour que son dû et ses messages soient justes.

**Why this priority**: la catégorie détermine le montant dû ; l'exemption évite de relancer à tort.

**Independent Test**: exempter un membre en retard avec un motif ; il sort des retards et son montant dû tombe à 0.

**Acceptance Scenarios**:

1. **When** j'ajoute ou modifie un membre, **Then** je saisis sa catégorie et sa langue préférée (français ou arabe).
2. **When** je coche « Exempté » sans motif, **Then** l'enregistrement est refusé ; avec un motif, ses mois non soldés de l'exercice deviennent « Exempté », ses mois payés restent « Payé », et il n'est jamais compté en retard ; le détail affiche « Décision du bureau ».
3. **Given** un membre exempté, **When** je retire l'exemption, **Then** les mois à partir du mois de retrait sont calculés normalement et les précédents restent « Exempté ».
4. **Given** un membre arrivé en cours d'exercice, **Then** il ne doit que les mois à partir de son mois d'adhésion ; les mois antérieurs ne sont ni dus ni affichés comme dus.
5. **Given** un membre sans catégorie, **Then** il apparaît « Montant à confirmer », sans retard, avec une invitation à compléter sa fiche.
6. **Given** une exemption posée par erreur pendant l'exercice en cours, **When** je la retire en choisissant « Exemption posée par erreur », **Then** les mois dus redeviennent dus à leur ancien montant, comme si elle n'avait pas existé, et le retrait est inscrit au journal.
7. **Given** un membre exempté cette année et qui devait des mois de l'exercice précédent, **When** je consulte l'exercice précédent, **Then** ces mois y sont toujours « Dû » et son statut y est « En retard ».

---

### User Story 5 — Relancer un membre en retard (Priority: P2)

Le trésorier ouvre WhatsApp avec un rappel déjà rédigé dans la langue du membre.

**Why this priority**: utile au recouvrement, mais le suivi et l'encaissement fonctionnent sans elle ; une relance simple existe déjà.

**Independent Test**: relancer un membre de langue arabe qui doit septembre et octobre ; WhatsApp s'ouvre vers son numéro avec un message en arabe citant ces deux mois et le montant total.

**Acceptance Scenarios**:

1. **When** je touche « Relancer » sur un membre en retard ou partiel, **Then** WhatsApp s'ouvre vers son numéro avec un message poli prérempli, en français ou en arabe selon sa langue préférée, qui liste les mois dus et le montant.
2. **Given** un membre sans téléphone, **Then** « Relancer » est désactivé avec l'explication.

### Edge Cases

- Annulation de la recette ou du paiement : les mois couverts redeviennent dus (ou à venir) au montant qu'ils avaient ; le reçu est marqué annulé et son numéro n'est jamais réutilisé.
- Mois d'un exercice passé payés aujourd'hui : ils soldent l'exercice passé dans le suivi ; la recette et le numéro du reçu suivent la date du paiement.
- Exemption d'un membre dont un mois est « Partiel » : la part versée reste encaissée, le reste n'est plus dû.
- Deux trésoriers encaissent le même mois en même temps : le second enregistrement est refusé et l'écran affiche la situation à jour ; aucune recette n'est créée en double.
- Membre passé « Ancien » : il ne doit plus aucun mois après son départ et sort du suivi et des relances ; son historique reste et ses paiements comptent toujours dans l'encaissé.
- Correction d'une erreur de barème : les membres qui ont une mensualité particulière ou une exemption ne sont pas touchés ; un mois déjà payé au montant erroné se corrige en annulant le paiement, puis la correction s'y applique.
- Changement de catégorie en cours d'exercice : même règle que le barème, seuls les mois à venir encore impayés changent de montant.
- Mensualité particulière motivée (SPEC 014, US2-3) : elle reste possible et l'emporte sur le montant de la catégorie ; l'exemption l'emporte sur tout.
- Membre exempté : il n'est pas proposé à l'encaissement.
- Paiement d'avance de tous les mois restants : accepté ; au-delà d'août, bloqué (pas de report sur l'exercice suivant).
- Exercice passé : tous les mois non payés sont « Dû » et peuvent encore être encaissés.
- Paiements déjà enregistrés avec la SPEC 014 : aucun n'est perdu ni modifié ; ils sont répartis mois par mois à partir du premier mois dû. Un excédent qui dépasse août reste compté dans l'encaissé et signalé sur la fiche.
- Barème unique déjà enregistré : il est repris comme montant de chacune des quatre catégories, et les membres sans catégorie passent « Montant à confirmer » jusqu'à ce que leur fiche soit complétée.
- Membre sans langue renseignée : français par défaut, modifiable.
- Membre anonymisé : son nom n'apparaît plus sur un reçu regénéré.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le registre DOIT porter, en plus des champs de la 014 : catégorie (Étudiant, Membre actif, Bureau, Sympathisant), langue préférée (français ou arabe), exemption (oui/non) et motif obligatoire si exempté. L'exemption s'applique à partir de l'exercice où elle est posée ; elle peut être retirée pour l'avenir, ou annulée comme erreur pendant ce même exercice.
- **FR-002**: Le barème DOIT être défini par exercice : montant mensuel par catégorie (MRU, entier > 0, ou non fixé) et délai de paiement en jours (0 à 30, défaut 30). Montants : `[À CONFIRMER]` par le bureau. Seul l'administrateur PEUT le modifier. Un barème DOIT avoir au moins un montant ; un montant déjà fixé se modifie mais ne se vide pas.
- **FR-003**: Le système DOIT calculer pour chaque membre et chaque mois de l'exercice (sept. → août) : dû, payé, reste et état (Payé, Partiel, Dû, À venir, Exempté) ; un mois est échu quand le 1er du mois + délai est dépassé. Les mois antérieurs à l'adhésion ne sont pas dus.
- **FR-004**: Le système DOIT résumer chaque membre en un statut : À jour (rien de dû à ce jour), Partiel (le premier mois dû est partiellement payé), En retard (les autres cas avec un reste dû à ce jour), Exempté, Montant à confirmer. Le statut est celui de l'exercice consulté : une exemption ne change pas le statut des exercices antérieurs à sa pose.
- **FR-005**: Un encaissement DOIT préciser les mois couverts, d'un seul membre et d'un seul exercice ; il crée une recette « Cotisations » en caisse (FR-004 de la 014 inchangée). Un montant supérieur au dû des mois choisis, ou un mois déjà payé, DOIT être refusé. Le report d'excédent sur l'exercice suivant est supprimé.
- **FR-006**: Un changement de barème, de catégorie ou de mensualité particulière NE DOIT PAS modifier le montant des mois déjà dus, partiels ou payés ; seuls les mois à venir encore impayés changent. Seule exception : l'action « Corriger une erreur » du barème (FR-015).
- **FR-007**: L'écran Cotisations DOIT afficher les indicateurs, la grille mensuelle (ordinateur) et la liste avec détail (téléphone) décrits en US1, filtrables par statut et catégorie.
- **FR-008**: Le système DOIT proposer la relance WhatsApp en français ou en arabe selon la langue du membre, listant les mois dus et le montant, sans aucun envoi automatique.
- **FR-009**: Chaque encaissement DOIT donner un reçu PDF, numéroté en continu par exercice de la date du paiement au format `CJD-2026-0001`, indiquant les mois couverts ; il DOIT pouvoir être retrouvé depuis la fiche du membre.
- **FR-010**: L'export CSV DOIT contenir une colonne par mois, la catégorie et le reste dû.
- **FR-011**: Tout changement de barème, de catégorie, de langue ou d'exemption, tout encaissement et toute annulation DOIVENT être inscrits au journal d'activité.
- **FR-012**: Les écrans qui reprennent le statut des cotisations (tableau de bord, rapports, éligibilité à la carte de membre) DOIVENT donner les mêmes statuts et totaux que l'écran Cotisations.
- **FR-013**: L'accès aux écrans, aux reçus et aux données de cette spec DOIT être réservé au Trésorier et à l'Administrateur ; un Éditeur est refusé.
- **FR-014**: Les données existantes (barèmes, paiements, mensualités particulières) DOIVENT être reprises sans perte : pour chaque exercice, le total encaissé est identique avant et après la reprise. Une mensualité particulière à 0 est reprise en exemption, avec son motif.
- **FR-015**: L'administrateur DOIT pouvoir corriger une erreur de montant du barème, pour une catégorie et un exercice, par une action distincte de la modification ordinaire : motif obligatoire, confirmation annonçant le nombre de membres et de mois concernés, recalcul des mois dus sans paiement et des mois à venir impayés, aucun effet sur les mois payés ou partiels.

### Key Entities

- **Membre** (014) + catégorie, langue préférée, exemption (motif, période d'effet).
- **Catégorie de membre** : l'une des quatre valeurs de la maquette.
- **Barème** : exercice, délai de paiement, montant mensuel par catégorie.
- **Mois de cotisation** : membre, exercice, mois, montant dû, payé, état.
- **Paiement de cotisation** (014) + mois couverts avec la part imputée à chacun, note.
- **Reçu de cotisation** : numéro, paiement, date d'émission, annulé ou non.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Le trésorier sait en moins de 10 secondes combien de membres sont en retard et pour quel montant, au téléphone comme sur ordinateur : avec 200 membres, ces chiffres s'affichent en moins d'une seconde et sans défilement.
- **SC-002**: Un encaissement de deux mois, reçu compris, se fait en moins de 1 minute au téléphone.
- **SC-003**: Pour tout exercice de cotisation, la somme des montants imputés aux mois, plus les excédents repris de la SPEC 014, égale la somme des recettes « Cotisations » non annulées liées à ces paiements, quelle que soit leur date (contrôle automatisé).
- **SC-004**: 0 membre exempté pour l'exercice consulté, ou « montant à confirmer », compté en retard dans cet exercice (contrôle automatisé).
- **SC-005**: 0 mois déjà dû ou payé change de montant après une modification ordinaire du barème, et 0 mois payé ou partiel après une correction d'erreur (contrôle automatisé).
- **SC-006**: 100 % des encaissements enregistrés avec cette spec ont un numéro de reçu unique (contrôle automatisé).

## Assumptions

- La maquette fait foi sur la spec 014 d'origine (décision du 2026-12-06) ; la cotisation est **mensuelle**. Le choix « Annuelle » de la planche Barème n'est pas proposé tant que le bureau n'a pas tranché (point ouvert n° 21).
- Exercice de septembre à août ; fuseau Africa/Nouakchott. Délai de paiement par défaut 30 jours `[À CONFIRMER]`.
- **Révision du 2026-12-19** : la version du 2026-12-06 appliquait un nouveau barème à tous les mois non payés. La planche Barème et la SPEC 014.2 disent le contraire (« les périodes déjà dues ou payées gardent l'ancien montant ») : elles sont suivies. L'action « Corriger une erreur » n'est pas sur la planche : elle la complète (décision du 2026-12-19).
- Le périmètre de la SPEC 014.2 (écran Barème) est entièrement couvert par l'US3 ; il n'y a pas lieu de la développer à part.
- Les catégories sont les quatre de la maquette. Aucune planche ne prévoit de les gérer : la « liste paramétrable » de la version précédente est abandonnée.
- Le reçu numéroté est décrit dans la spécification fonctionnelle de la caisse (SPEC 013, US7) mais n'a pas été livré : la 022 le livre pour les cotisations, avec une numérotation que les reçus de don pourront prolonger. Le format vient de la SPEC 013 ; celui de la planche (`2026-27/…`) est un exemple.
- Le reçu PDF est en français ; seul le message WhatsApp suit la langue du membre. Version arabe du reçu : `[À CONFIRMER]` (question ouverte de la SPEC 013).
- WhatsApp ne permet pas de joindre le PDF depuis un lien prérempli : le message cite le numéro du reçu, et le PDF est partagé à part par le trésorier.
- Les écrans Cotisations, Barème et Encaisser proposent l'exercice en cours et le précédent ; l'API accepte les plus anciens.
- Corriger la date d'adhésion d'un membre recalcule les mois qui le concernent : c'est la correction d'une erreur de saisie, pas un changement de montant (FR-006 ne s'y applique pas).
- L'exemption est saisie par le Trésorier ou l'Administrateur, comme la mensualité particulière de la 014. Elle dure jusqu'à son retrait, d'un exercice à l'autre, et ne modifie pas les exercices passés.

## Dependencies

- SPEC 001 (rôles), SPEC 011 (tableau de bord), SPEC 013 (caisse), SPEC 014 (registre et cotisations livrés), SPEC 015 (rapports), SPEC 021 (cartes, qui lisent le statut de cotisation).
- À faire suivre : SPEC 014.1 et 014.3, qui s'appuient sur la langue, l'exemption et les mois dus définis ici.
