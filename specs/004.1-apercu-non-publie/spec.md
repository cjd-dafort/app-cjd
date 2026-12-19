# Feature Specification: Aperçu de la version non publiée (page d'accueil)

**Feature Branch**: `004.1-apercu-non-publie`

**Created**: 2026-12-19

**Status**: Draft

**Input**: User description: "docs/specs-input/004.1-apercu-non-publie/spec-input.md (SPEC 004.1 — priorité P2, spec parente SPEC 004 US3 scénario 3, dépend des SPEC 004 et 008)"

## Clarifications

### Session 2026-12-19

- Q: Que voit une personne qui ouvre l'adresse d'aperçu sans lien valide (non connectée, lien expiré ou altéré) ? → A: La version publiée, sans bandeau ni message d'erreur (comportement de la SPEC 004 conservé) ; le lien d'aperçu n'est délivré qu'à un utilisateur connecté. Révisé au plan (R-01) : le site et le backoffice étant deux origines, la session n'est pas lisible par le rendu serveur.
- Q: Que montre l'aperçu quand il n'y a aucune version de travail distincte ? → A: La version publiée, avec le bandeau (mention dédiée reportée).
- Q: L'aperçu est-il propre à un utilisateur ? → A: Oui, il s'appuie sur la session de l'utilisateur connecté (tout rôle autorisé à éditer le contenu) ; aucun lien partageable (hors périmètre).
- Q: Où s'ouvre l'aperçu et que fait « Retour » ? → A: Le backoffice l'ouvre dans une nouvelle fenêtre ; « Retour » revient en arrière dans l'historique s'il existe, sinon ferme la fenêtre d'aperçu (le backoffice reste ouvert).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Voir avant de publier (Priority: P2)

Un membre du bureau connecté a modifié le contenu de la page d'accueil (par exemple l'accroche) sans le publier. Depuis l'écran de contenu, il touche « Aperçu » et voit le site public tel qu'il serait avec la version de travail, clairement signalé comme non publié, puis revient à l'édition ou, sur ordinateur, publie directement.

**Why this priority**: permet de vérifier le rendu réel (mobile et desktop, FR et AR) avant de mettre en ligne, sans risque pour le site public. Le cycle Enregistrer / Aperçu / Publier existe déjà côté édition ; cette spec en fait une expérience complète et sûre.

**Independent Test**: modifier l'accroche sans publier, toucher « Aperçu » ; le site s'affiche avec la version de travail et le bandeau « Aperçu — non publié ».

**Acceptance Scenarios**:

1. **Given** une version de travail non publiée et un utilisateur connecté, **When** il touche « Aperçu » dans un écran de contenu, **Then** la page d'accueil s'ouvre avec la version de travail et un bandeau orange « Aperçu — non publié ».
2. **Given** l'aperçu ouvert, **When** il touche « Retour », **Then** il revient à l'écran d'édition d'où il venait.
3. **Given** l'aperçu ouvert sur ordinateur, **When** le bandeau s'affiche, **Then** une action « Publier » y est aussi proposée ; sur mobile, seule « Retour » est proposée.
4. **Given** l'aperçu ouvert, **When** la page défile, **Then** le bandeau reste visible en permanence.
5. **Given** l'aperçu ouvert, **When** l'utilisateur change de langue (FR/AR), **Then** l'aperçu reste un aperçu (bandeau, version de travail), dans la langue choisie et avec la direction d'écriture correspondante.

---

### User Story 2 - Aperçu réservé et jamais indexé (Priority: P2)

Un visiteur ou un moteur de recherche ne doit jamais pouvoir voir une version non publiée ni la retrouver dans un index.

**Why this priority**: protège le contenu non validé par le bureau (constitution, principe VI) ; c'est la contrepartie de sécurité de l'US1.

**Independent Test**: ouvrir l'adresse de l'aperçu sans être connecté : la version non publiée n'est pas montrée ; les réponses d'aperçu portent l'interdiction d'indexer et de mettre en cache.

**Acceptance Scenarios**:

1. **Given** une personne non connectée (ou dont la session a expiré), **When** elle ouvre l'adresse de l'aperçu, **Then** elle ne voit jamais la version de travail : elle voit la version publiée, sans bandeau ni fuite d'information (le lien valide n'est délivré qu'à un utilisateur connecté).
2. **Given** une page d'aperçu affichée, **When** un moteur de recherche ou un cache intermédiaire la lit, **Then** elle porte l'interdiction d'indexation et de mise en cache.
3. **Given** un aperçu ouvert, **When** la version de travail est modifiée puis l'aperçu rechargé, **Then** la dernière version enregistrée s'affiche (jamais une version périmée).

---

### Edge Cases

- Aucune version de travail distincte : l'aperçu affiche la version publiée avec le bandeau (mention dédiée reportée, hors périmètre de cette livraison).
- Version de travail incomplète (champs arabes manquants) : l'aperçu montre les repères `[À CONFIRMER]` comme le ferait la publication.
- Lien expiré (10 min) pendant l'aperçu : au rechargement la version publiée s'affiche sans bandeau ; « Publier » sur 401/403 invite à se reconnecter au backoffice.
- Lien d'aperçu valide partagé : l'autorisation est portée par le lien signé de courte durée (SPEC 004, scénario 6) ; à ne partager qu'avec soin.
- Écrans de 360 à 1920 px, FR et AR : le bandeau ne masque pas le contenu et n'ajoute aucun défilement horizontal.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: L'aperçu NE DOIT être visible que par un utilisateur connecté ET NE DOIT PAS être indexé par les moteurs de recherche.
- **FR-002**: Le bandeau « Aperçu — non publié » DOIT rester visible pendant le défilement.
- **FR-003**: Depuis un écran de contenu, « Aperçu » DOIT ouvrir la page d'accueil du site avec la version de travail et le bandeau orange.
- **FR-004**: Le bandeau DOIT proposer « Retour » (retour à l'écran d'édition) ; sur ordinateur, il DOIT aussi proposer « Publier ».
- **FR-005**: Les réponses d'aperçu DOIVENT être exclues de tout cache partagé ou navigateur.
- **FR-006**: Le bandeau, ses libellés et ses actions DOIVENT exister en français et en arabe (RTL), accessibles au clavier et aux lecteurs d'écran, sur mobile (390 px) et desktop (1440 px) livrés ensemble.
- **FR-007**: Le site public non connecté DOIT continuer d'afficher uniquement la version publiée.

### Key Entities

- **Version de travail** : brouillon du contenu de la page d'accueil (accroche), propriété de la SPEC 004 ; lue en lecture seule par l'aperçu.
- **Session d'administration** : l'identité connectée qui autorise l'aperçu (SPEC 001).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un membre du bureau voit sa version de travail dans le site en un seul geste depuis l'écran d'édition, en moins de 3 secondes sur mobile en 4G lente.
- **SC-002**: 100 % des pages d'aperçu portent le bandeau et les interdictions d'indexation et de cache ; 0 version non publiée n'est visible par une personne non connectée.
- **SC-003**: Le bandeau reste visible sur 100 % du défilement, de 360 à 1920 px, en FR et en AR, sans défilement horizontal.
- **SC-004**: Les parcours Aperçu → Retour et Aperçu → Publier (desktop) sont réussis dans les deux formats lors des tests de bout en bout.

## Assumptions

- Le code d'aperçu de la SPEC 004 (jeton signé de courte durée, bandeau de base) est déjà livré ; cette spec l'étend sans dupliquer. Le choix technique entre session et jeton signé, et les chemins/noms en anglais (ADR-0008), sont tranchés au plan.
- L'aperçu concerne la page d'accueil (accroche) ; les autres blocs suivront avec la SPEC 008 et les specs de contenu, par réutilisation du même mécanisme.
- « Publier » dans le bandeau réutilise l'action de publication existante (mêmes contrôles, mêmes messages).
- Hors périmètre : aperçu public partageable, aperçu multi-pages, historique de versions.
