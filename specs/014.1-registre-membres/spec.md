# Feature Specification: Registre des membres et fiche

**Feature Branch**: `014.1-registre-membres`

**Created**: 2026-12-24

**Status**: Draft

**Input**: `docs/specs-input/014.1-registre-membres/spec-input.md` (enfant de la SPEC 014, US1, FR-001, FR-005).

## Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Registre (liste, recherche, filtres) | `BO-Mobile-Registre` (depuis « Plus ») | `BO-PC-Registre` (liste + fiche à droite) |
| Fiche d'un membre | `BO-Mobile-Membre` | panneau de `BO-PC-Registre` |

## Existant réutilisé

Les SPEC 014, 021 et 022 ont livré le CRUD du registre, le journal, l'avertissement de doublon, la fiche avec
cotisation et historique, l'encaissement et la relance. Cette spec **complète** cet existant sans le dupliquer.

## Clarifications

### Session 2026-12-24 (réponses recommandées, hypothèses à confirmer)

- Q: Quand un membre reçoit-il son numéro CJD ? → A: À sa première carte, comme le fixe la SPEC 021 (FR-001). Sans carte, le registre affiche « Sans numéro » ; aucun numéro n'est inventé.
- Q: Qui peut exporter le registre ? → A: L'Administrateur seul (FR-001 de cette spec). Le Trésorier voit le bouton désactivé avec l'explication.
- Q: Que contient l'export ? → A: Numéro, nom, téléphone, e-mail, catégorie, statut, date d'adhésion, langue, statut de cotisation. Ni notes internes ni motif d'exemption (minimisation).
- Q: L'export suit-il la recherche tapée à l'écran ? → A: Il suit les filtres de statut et de catégorie ; le texte cherché n'est pas placé dans l'adresse de téléchargement (un téléphone n'entre pas dans les journaux d'accès).
- Q: L'export figure-t-il sur téléphone ? → A: Non : seule la planche PC le prévoit.
- Q: Les éléments de la fiche absents des planches (mois de l'exercice, mensualité particulière, historique, suppression, anonymisation, export des données d'un membre) sont-ils retirés ? → A: Non, ils viennent des SPEC 014 et 022 et restent, sous les informations.
- Q: « Passer Ancien » et « Modifier » ? → A: Remplacés par la planche : les informations se modifient directement dans la fiche, le champ « Statut » porte Actif / Ancien.

### Session 2026-12-25 (demande de l'utilisateur : écran tel que dans la maquette)

- Panneau PC : une seule pastille « statut · mois dus · montant » remplace le bloc N° / Cotisation / Carte ; l'état de la carte et son lien passent sous le formulaire (FR-004). Filtres dans la carte du tableau, statut en liste déroulante.
- Conforme à la planche PC : la mention « Coordonnées visibles par les trésoriers et les administrateurs seulement » ne figure que sur téléphone.
- Écarts gardés : fiche ouverte sur ordinateur, le numéro et le téléphone passent sous le nom (la planche coupe « Ouvrir » à 1440 px) ; croix « Fermer la fiche » ; onglets conservés sur la fiche au téléphone ; notes internes, historique et détail de la cotisation sous les informations.

## User Scenarios & Testing

### User Story 1 - Tenir le registre (Priority: P1)

Le trésorier ouvre le registre depuis « Plus » (téléphone) ou le menu (ordinateur), retrouve un membre, tient sa
fiche à jour et l'encaisse ou le relance depuis celle-ci.

**Independent Test**: ajouter un membre, le retrouver par son téléphone, ouvrir l'encaissement depuis sa fiche.

**Acceptance Scenarios**:

1. **Quand** j'ouvre le registre, **alors** je vois les membres actifs (les anciens à part), chacun avec son numéro CJD, sa catégorie et son statut de cotisation ; je peux chercher par nom, téléphone ou numéro.
2. **Quand** j'ajoute ou modifie une fiche (nom, téléphone, e-mail, langue préférée, date d'adhésion, catégorie, statut, exemption), **alors** elle est enregistrée et inscrite au journal.
3. **Depuis** la fiche, **quand** je touche « Encaisser » ou « Relancer », **alors** j'ouvre l'encaissement ou la relance de ce membre.
4. **Quand** je suis administrateur et que j'exporte le registre, **alors** je télécharge un classeur `.xlsx` et l'export est inscrit au journal ; un trésorier ou un éditeur est refusé.

### Edge Cases

- Même téléphone ou e-mail qu'un membre existant : avertissement « Doublon possible » avec la fiche existante ; l'enregistrement reste possible après confirmation.
- Membre anonymisé : sa fiche ne se modifie plus.
- Nom commençant par `=`, `+`, `-` ou `@` : écrit comme texte dans le classeur, jamais comme formule.
- Recherche d'un numéro « CJD-0014 », « cjd 14 » ou « 0014 » : le membre portant ce numéro est trouvé.

## Requirements

### Functional Requirements

- **FR-001**: L'export du registre DOIT être réservé aux administrateurs et inscrit au journal d'activité, sans nom ni coordonnées dans le libellé.
- **FR-002**: Le registre DOIT afficher pour chaque membre le numéro CJD (ou « Sans numéro »), la catégorie et le statut de cotisation ; les actifs sont montrés par défaut, les anciens à part, avec leurs effectifs.
- **FR-003**: La recherche DOIT porter sur le nom (sans casse ni accents), le téléphone et le numéro CJD ; sur ordinateur, un filtre par catégorie DOIT être proposé.
- **FR-004**: La fiche DOIT montrer le numéro, la cotisation de l'exercice et l'état de la carte, proposer « Encaisser » et « Relancer », et permettre de modifier les informations sur place.
- **FR-005**: Sur ordinateur large, la fiche DOIT s'ouvrir à droite de la liste ; sur téléphone, à sa place. Aucun défilement horizontal de 360 à 1920 px.
- **FR-006**: L'entrée « Membres » DOIT figurer dans le menu latéral (Finances) et dans « Plus », pour les administrateurs et les trésoriers.
- **FR-007**: Toute route du registre DOIT répondre 401 sans session et 403 à un éditeur ; aucune donnée de membre dans les journaux applicatifs ni sur le site public (SPEC 014, FR-007).

## Success Criteria

- **SC-001**: Un membre est retrouvé par son téléphone ou son numéro sans rechargement de la liste, en moins d'une seconde pour 200 membres.
- **SC-002**: Les parcours du registre et de la fiche passent au téléphone et à l'ordinateur.
- **SC-003**: 100 % des demandes d'export d'un non-administrateur sont refusées.

## Assumptions

- Le backoffice est en français (comme les autres écrans) ; la langue préférée ne concerne que les messages envoyés.
- Deux colonnes à partir de 1280 px ; de 1024 à 1279 px la fiche remplace la liste, faute de place pour le tableau.
