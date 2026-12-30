# Feature Specification: Nouvelle recette (SPEC 013.4)

**Feature Branch**: `013.4-recette-transfert`

**Created**: 2026-12-29

**Status**: Draft

**Input**: User description: "docs/specs-input/013.4-recette-transfert/spec-input.md" (spec parente : SPEC 013, US2 ; dépend de 013.6 et 011.3, livrées).

La vue couvre **la recette seule** : le transfert (013.5) et la dépense (013.7) sont livrés par la SPEC 035 et ne changent
pas. La saisie existe déjà (SPEC 013) ; cette spec l'aligne sur les planches et ajoute le choix du donateur.

## Maquettes de référence

- Téléphone (390 px) : `BO-Mobile-Operation` (type « Recette »).
- Ordinateur (1440 px) : `BO-PC-Recette`.

Les deux formats sont acceptés ensemble ; aucun défilement horizontal de 360 à 1920 px.

## Clarifications

### Session 2026-12-29 (réponses prises d'après la spec, la maquette et la spec parente)

- Q: Sur quelles recettes proposer « Don anonyme » et « Nom cité dans le bilan public » ? → A: Sur la seule catégorie « Don » (spec-input, « à limiter aux dons » ; spec fonctionnelle, SPEC 013 US2-3). Le champ « Donateur » reste proposé, facultatif, sur toute recette, comme sur la planche.
- Q: « Nom cité » publie-t-il le nom sur le site ? → A: Non. La saisie recueille et conserve l'accord ; la citation des donateurs sur la page Transparence sera une spec ultérieure (SPEC 015.2, qui attend cet accord).
- Q: Peut-on citer un donateur sans nom ? → A: Non. Avec « Nom cité » activé, l'enregistrement est bloqué tant que « Donateur » est vide, avec la raison « Indiquez le nom du donateur ».
- Q: Que devient un nom déjà saisi quand on active « Don anonyme » ? → A: Le champ disparaît et le nom n'est pas enregistré ; le système refuse toute recette anonyme portant un nom.
- Q: Choix de la subvention, encaissement d'une cotisation, reçu après un don (non dessinés) ? → A: Hors périmètre. Le rattachement se fait depuis la subvention (SPEC 015.1) ; « Cotisation » reste absente des catégories proposées (SPEC 013, réservée à l'encaissement d'un membre).
- Q: Doublon possible, date future, mois clôturé (non dessinés) ? → A: Les règles déjà livrées restent : avertissement de doublon à confirmer, date future et mois clôturé refusés.

## User Scenarios & Testing

### User Story 1 - Saisir une recette et voir son effet sur le compte (Priority: P1)

Le trésorier saisit une recette (montant, date, compte, catégorie, donateur, libellé, justificatif facultatif), voit le
solde du compte avant et après, puis enregistre.

**Why this priority**: c'est le geste courant de la caisse ; sans lui les soldes sont faux.

**Independent Test**: enregistrer un don de 10 000 MRU sur Bankily ; le solde de Bankily augmente de 10 000 MRU.

**Acceptance Scenarios**:

1. **Given** le formulaire de recette avec un montant et un compte, **When** je le regarde, sur téléphone comme sur ordinateur, **Then** « Effet sur le compte » montre « {compte} aujourd'hui », « Recette » et « {compte} après ».
2. **Given** une saisie commencée, **When** je change de type, **Then** le montant et la date sont gardés.
3. **Given** un montant ou un libellé manquant, **When** je regarde le bouton « Enregistrer la recette », **Then** il est désactivé et la raison (« Indiquez un montant », « Indiquez un libellé ») est affichée.
4. **Given** une recette complète, **When** j'enregistre, **Then** je lis « Opération enregistrée » et le solde a augmenté.
5. **Given** un justificatif (image ou PDF) glissé ou choisi, **When** il est joint, **Then** je peux le remplacer ou le retirer (« Reprendre » au téléphone).

---

### User Story 2 - Choisir le traitement du donateur (Priority: P1)

Pour un don, le trésorier indique que le donateur est anonyme, ou note son accord pour que son nom soit cité.

**Why this priority**: sans cet accord recueilli à la saisie, aucun donateur ne pourra jamais être cité.

**Independent Test**: enregistrer un don anonyme, puis un don avec nom cité ; relire les deux dans la fiche de l'opération.

**Acceptance Scenarios**:

1. **Given** un don, **When** j'ouvre le formulaire, **Then** les deux choix sont désactivés.
2. **Given** un don, **When** j'active « Don anonyme », **Then** le champ « Donateur » disparaît et « Nom cité dans le bilan public » se désactive.
3. **Given** « Don anonyme » activé, **When** j'active « Nom cité dans le bilan public », **Then** « Don anonyme » se désactive et le champ « Donateur » revient.
4. **Given** « Nom cité » activé et « Donateur » vide, **When** je regarde le bouton, **Then** il est désactivé avec « Indiquez le nom du donateur ».
5. **Given** une catégorie autre que « Don », **When** je regarde le formulaire, **Then** les deux choix sont absents et rien n'en est enregistré.
6. **Given** un don enregistré, **When** j'ouvre sa fiche, **Then** je lis « Anonyme » ou le nom, et s'il peut être cité.

---

### User Story 3 - Enchaîner les saisies (Priority: P2)

Le trésorier saisit plusieurs recettes à la suite, par exemple après une collecte.

**Independent Test**: enregistrer avec « Enregistrer et saisir une autre », puis saisir la suivante sans quitter la page.

**Acceptance Scenarios**:

1. **Given** une recette complète, **When** je choisis « Enregistrer et saisir une autre » (téléphone ou ordinateur), **Then** la recette est enregistrée, le formulaire se vide en gardant le type « Recette » et la date, et je lis « Enregistrée, saisissez la suivante ».
2. **Given** la saisie suivante, **When** elle s'ouvre, **Then** les deux choix du donateur sont de nouveau désactivés et le solde affiché tient compte de la recette précédente.

### Edge Cases

- Changement de catégorie ou de type après avoir activé un choix du donateur : les choix reviennent à désactivé.
- Recette anonyme ou « nom cité » envoyée pour une autre catégorie, une dépense ou un transfert : refusée.
- Les deux choix activés en même temps : refusés.
- Annulation (contre-passation) d'un don : la ligne d'annulation reprend les mêmes choix que l'originale.
- Recettes enregistrées avant cette spec : ni anonymes ni citables (aucun accord recueilli).
- Envoi du justificatif en échec : la saisie est conservée et l'envoi peut être relancé (comportement existant).

## Requirements

### Functional Requirements

- **FR-001**: « Don anonyme » et « Nom cité dans le bilan public » DOIVENT être désactivés au départ et s'exclure.
- **FR-002**: Ils DOIVENT n'être proposés et acceptés que pour une recette de catégorie « Don ».
- **FR-003**: Une recette anonyme NE DOIT porter aucun nom ; une recette au nom citable DOIT en porter un.
- **FR-004**: Le choix DOIT être conservé avec l'opération, immuable comme elle, et visible dans sa fiche.
- **FR-005**: La saisie d'une recette DOIT suivre les deux planches : textes, ordre des champs, actions, justificatif « Conseillé » (téléphone : « capture du transfert »), phrases « Le montant d'un don n'est jamais publié, même si le nom est cité. » (ordinateur), « Le montant n'est jamais publié » (téléphone) et « Seulement avec l'accord du donateur. ».
- **FR-006**: « Effet sur le compte » et « Enregistrer et saisir une autre » DOIVENT exister sur ordinateur et au téléphone.
- **FR-007**: Le champ du tiers d'une recette DOIT s'intituler « Donateur » et rester facultatif (sauf FR-003).
- **FR-008**: L'accès reste réservé aux rôles Administrateur et Trésorier (403 pour un Éditeur, 401 sans session).
- **FR-009**: Aucune donnée de donateur NE DOIT être exposée publiquement ; le nom NE DOIT PAS apparaître dans le journal d'activité.
- **FR-010**: Les règles de la dépense et du transfert NE DOIVENT PAS changer ; leur présentation, partagée, suit les planches (décision du porteur de projet après la revue de maquette).

### Key Entities

- **Opération de recette** (existante) : reçoit deux indications, « don anonyme » et « nom citable », toutes deux fausses par défaut. Le nom du donateur est le tiers déjà enregistré.

## Success Criteria

- **SC-001**: Un don complet est saisi en moins d'une minute sur téléphone.
- **SC-002**: 100 % des dons saisis portent un choix non ambigu : anonyme, citable avec nom, ou ni l'un ni l'autre.
- **SC-003**: Aucune page publique ne contient le nom d'un donateur.
- **SC-004**: Les 6 scénarios du donateur et les 3 du spec-input passent sur téléphone et sur ordinateur.

## Assumptions

- Les noms de catégories affichés restent ceux enregistrés (« Don », « Autre »), modifiables par l'administrateur, et non les libellés de la planche (« Dons », « Autres recettes »).
- Le backoffice est en français seulement ; aucun texte public n'est ajouté.
- La saisie protégée du modèle commun (SPEC 011.3) s'applique à la recette : quitter une saisie commencée demande confirmation.
- « Anonyme » signifie jamais cité ni enregistré comme tiers : le bureau peut encore reconnaître le donateur par le justificatif.
- Pour la future publication des noms (SPEC 015.2) : exclure les opérations annulées et leurs contre-passations (`reversal_of_id`) ; le retrait d'un accord demandera un mécanisme à part.
