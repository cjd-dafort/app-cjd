# Feature Specification: Qualité multi-formats

**Feature Branch**: `019-qualite-multi-formats`

**Created**: 2026-10-10

**Status**: Draft

**Input**: User description: "docs/specs-input/019-qualite-multi-formats/spec-input.md (SPEC 019 — priorité P1, dépend des SPEC 004 et 016). Origine : spec fonctionnelle v1.2, NFR-01, NFR-03, NFR-07, constitution II et IX."

## Maquettes de référence

Aucun nouvel écran : cette spec vérifie les écrans existants dans leurs deux versions (mobile 390 px, desktop 1440 px). Les planches de référence restent celles de l'artifact des maquettes (`BO-Mobile-*`, `BO-PC-*`, `Mobile`, `Desktop`, versions FR et AR).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tout parcours prioritaire est vérifié dans les deux formats (Priority: P1)

Une personne qui livre une évolution lance la vérification automatique et sait si chaque parcours prioritaire (P1) fonctionne aussi bien au téléphone que sur ordinateur.

**Why this priority**: la v1.2 exige que mobile et desktop soient livrés, testés et acceptés ensemble ; sans cela, la parité n'est qu'une intention.

**Independent Test**: lancer la vérification complète sur la pile de développement ; chaque parcours P1 existant est exécuté en format mobile (390×844, tactile) puis desktop (1440×900) et le rapport indique le résultat par format.

**Acceptance Scenarios**:

1. **Given** la pile de développement démarrée, **When** je lance la vérification des parcours, **Then** chaque parcours P1 s'exécute dans les deux formats et le rapport distingue mobile et desktop.
2. **Given** un parcours qui échoue dans un seul format, **When** la vérification se termine, **Then** l'échec est attribué à ce format et la vérification est en échec.
3. **Given** les parcours de navigation de la coque (spec 016), **When** je lance la vérification, **Then** ils s'exécutent réellement et passent, y compris : « Aller au contenu », pastille « N à compléter », bascule du desktop vers le mobile sans perte de la page courante, affichage à 1440 px.

---

### User Story 2 - Aucun écran ne défile horizontalement (Priority: P1)

Une personne qui livre une évolution est alertée si un écran déborde en largeur sur un téléphone étroit ou un grand écran.

**Why this priority**: NFR-07 s'applique à chaque écran ; un débordement est invisible en test fonctionnel mais gênant pour les utilisateurs.

**Independent Test**: ouvrir chaque écran livré aux largeurs 360, 390, 768, 1024, 1440 et 1920 px ; la largeur du contenu ne dépasse jamais celle de la fenêtre.

**Acceptance Scenarios**:

1. **Given** un écran livré du backoffice, **When** je l'ouvre à chacune des six largeurs, **Then** il n'y a aucun défilement horizontal de la page.
2. **Given** le même contrôle sur `/fr` et `/ar` du site public, **When** je l'ouvre aux six largeurs, **Then** il n'y a aucun défilement horizontal, en français comme en arabe (droite à gauche).
3. **Given** une page qui déborde, **When** la vérification s'exécute, **Then** elle échoue en nommant l'écran et la largeur.

---

### User Story 3 - Le site public est testé de bout en bout (Priority: P1)

Une personne qui livre une évolution du site public vérifie automatiquement l'accueil en français et en arabe, au téléphone et sur ordinateur.

**Why this priority**: le site public n'a aujourd'hui aucun test de bout en bout alors que c'est la vitrine du club.

**Independent Test**: ouvrir `/fr` et `/ar` dans les deux formats ; l'accroche, la photo et les boutons d'action sont visibles sans défilement, la direction de lecture est correcte, l'accessibilité automatique ne signale aucune violation.

**Acceptance Scenarios**:

1. **Given** `/fr` en mobile puis en desktop, **When** la page s'affiche, **Then** l'accroche, la photo et les deux boutons sont visibles sans défilement.
2. **Given** `/ar`, **When** la page s'affiche, **Then** la mise en page est de droite à gauche et le contenu est en arabe.
3. **Given** chacune de ces pages, **When** le contrôle d'accessibilité s'exécute, **Then** il ne signale aucune violation.

---

### User Story 4 - Les performances sont mesurées dans deux profils (Priority: P1)

Une personne qui livre une évolution voit, à chaque intégration, les mesures de performance et d'accessibilité de la page d'accueil en profil « mobile 4G lente » et en profil « desktop ».

**Why this priority**: NFR-01 à NFR-03 sont aujourd'hui vérifiés à la main et jamais en profil desktop.

**Independent Test**: lancer la mesure ; elle produit un rapport pour chaque profil et échoue si un seuil n'est pas tenu.

**Acceptance Scenarios**:

1. **Given** la page d'accueil du site, **When** la mesure s'exécute dans les deux profils, **Then** le plus grand élément s'affiche en moins de 2,5 s et le poids au premier chargement est inférieur à 1 Mo.
2. **Given** les pages publiques et les écrans du backoffice, **When** la mesure d'accessibilité s'exécute, **Then** le score est d'au moins 95.
3. **Given** un seuil non tenu, **When** l'intégration s'exécute, **Then** elle échoue et conserve le rapport.

---

### Edge Cases

- Les parcours partagent une seule base : ils ne s'exécutent pas en parallèle (contrainte existante) ; la durée totale doublée par les deux formats doit rester acceptable.
- Un écran dont le contenu est volontairement défilant (tableau large) : le défilement est interne au composant, jamais celui de la page.
- Ports de développement déjà pris par un autre projet (rencontré en spec 016) : la vérification signale clairement l'absence de la pile au lieu d'échouer sans explication.
- Une mesure de performance varie d'une exécution à l'autre : le seuil est évalué sur la médiane de plusieurs exécutions.
- Écran nécessitant une session : les contrôles de largeur s'exécutent avec un compte de test déjà connecté.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le système de vérification DOIT exécuter chaque parcours P1 existant en format mobile (390×844, tactile) et en format desktop (1440×900), et rapporter les résultats par format.
- **FR-002**: Il DOIT contrôler l'absence de défilement horizontal de la page à 360, 390, 768, 1024, 1440 et 1920 px sur chaque écran livré du backoffice et sur `/fr` et `/ar` du site public.
- **FR-003**: Il DOIT couvrir le site public (`/fr`, `/ar`) dans les deux formats : contenu visible sans défilement, direction de lecture, accessibilité automatique.
- **FR-004**: Il DOIT couvrir les cas de navigation de la spec 016 restés sans test exécuté (« Aller au contenu », pastille « N à compléter », bascule descendante, 1440 px) et exécuter réellement les parcours de navigation existants.
- **FR-005**: Il DOIT mesurer `/fr` et `/ar` en profils « mobile 4G lente » (réseau et processeur bridés, déclarés explicitement) et « desktop » avec une configuration versionnée dans le dépôt, avec seuils : affichage principal < 2,5 s, poids < 1 Mo, accessibilité ≥ 95 sur les pages publiques et les écrans du backoffice.
- **FR-006**: Les rapports de mesure DOIVENT être conservés à chaque intégration.
- **FR-007**: La vérification DOIT échouer si la pile de développement est absente, avec un message qui indique quoi lancer.
- **FR-008**: Le guide d'exécution du front DOIT documenter la commande unique, les formats, les largeurs balayées et le cas des ports occupés.

### Key Entities

- **Format** : couple nom + dimensions + mode tactile (mobile 390×844, desktop 1440×900).
- **Largeur balayée** : une des six largeurs de contrôle du débordement.
- **Seuil de performance** : valeur limite par profil (affichage principal, poids, accessibilité).
- **Rapport** : résultat par parcours et par format, ou par profil de mesure.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100 % des parcours P1 existants passent dans les deux formats, à une exception actée : le premier parcours de la spec 004 (publication de l'accroche) est désactivé (`test.fixme`) tant que l'identifiant `accroche-photo` de l'écran n'est pas renommé en `hero-photo` (ADR-0008) ; ce renommage relève du code applicatif, hors périmètre de cette spec.
- **SC-002**: 0 défilement horizontal non référencé aux six largeurs, en français et en arabe ; chaque écart connu (écran sans version desktop) est marqué comme attendu et renvoie à la spec 017, qui le résorbe.
- **SC-003**: Les pages publiques (`/fr`, `/ar`) mesurent au moins 95 en accessibilité à la mesure de performance, et tous les écrans du backoffice, connexion comprise, sont contrôlés par le contrôle d'accessibilité automatique des parcours ; la page d'accueil s'affiche en moins de 2,5 s dans les deux profils.
- **SC-004**: Une personne qui livre une évolution sait en moins de 15 minutes si elle a cassé la version mobile ou desktop d'un écran.
- **SC-005**: Toute régression de largeur ou de performance bloque l'intégration (0 régression fusionnée sans alerte).

## Assumptions

- Les écrans à couvrir sont ceux déjà livrés (specs 001 à 004 et 016) ; les écrans des specs suivantes rejoignent la vérification à leur livraison.
- La spec 017 (parité desktop des écrans) suit celle-ci : les contrôles de largeur peuvent échouer tant que 017 n'est pas livrée, et c'est le comportement attendu (filet de sécurité).
- Les écrans du backoffice sont balayés avec un compte Administrateur de test (vue la plus large) ; les autres rôles rejoignent le balayage quand leurs écrans sont livrés.
- Le contrôle de performance du backoffice (écran de connexion) attend un serveur statique du backoffice (spec 012) ; d'ici là, l'accessibilité de tous les écrans, connexion comprise, est contrôlée par les parcours.
- Pas de résorption des écarts dans cette spec : un parcours ou un écran cassé en 1440 px est marqué comme attendu avec renvoi à la 017, le code applicatif n'est pas modifié ici.
- La mesure de performance concerne la page d'accueil (NFR-01, NFR-02) ; la mesure d'accessibilité concerne les pages publiques et les écrans du backoffice (NFR-03).
- Le format desktop passe de 1280 à 1440 px de large, conforme à la maquette desktop.
- Détail d'outillage et choix de dépendances renvoyés au `plan.md` (voir `docs/specs-input/019-qualite-multi-formats/plan-input.md`).
