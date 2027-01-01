# Feature Specification: Modifier une actualité avec aperçu en direct

**Feature Branch**: `010.2-editer-actualite-pc`

**Created**: 2026-12-30

**Status**: Clarifiée

**Input**: `docs/specs-input/010.2-editer-actualite-pc/spec-input.md` (enfant de la SPEC 010, US1 et US2 ; priorité P2 ; dépend des SPEC 010.3, 006.4 et 011.3).

## Maquettes de référence *(mandatory for UI features)*

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Éditeur d'une actualité | `BO-Mobile-Actualite` | `BO-PC-Actualite` (vue « éditeur ») |

Planches lues dans l'artifact le 2026-12-30. Les textes et dates dessinés sont des exemples, jamais recopiés.

## Existant réutilisé

La SPEC 010 a livré la saisie, les statuts, la programmation et le partage ; la 010.3 le tableau sur ordinateur ; la
006.4 le recadrage ; la 011.3 la garde de sortie. Cette spec refait **l'écran d'édition** selon les deux planches.

## Clarifications

### Session 2026-12-30

Réponses prises par défaut, appuyées sur l'entrée de spec, les planches et la SPEC 006.3.

- Q: Choisir « Brouillon » pour une actualité en ligne la retire-t-elle du site ? → A: Non, comme la SPEC 006.3 : la version de travail est enregistrée, « Dépublier » reste explicite.
- Q: La photo devient-elle obligatoire côté serveur aussi ? → A: Oui, pour publier ou programmer (entrée de spec) ; les actualités déjà en ligne ou programmées sans photo ne sont pas touchées.
- Q: Qu'ouvre « Aperçu », faute de page d'aperçu non publié pour les actualités ? → A: L'article rendu dans le backoffice, avec l'aperçu de partage, sans changer le site.
- Q: Date et programmation sur ordinateur : remplacement (scénario 1 de l'entrée) ou ajout (planche PC) ? → A: La planche fait foi : ajout sur ordinateur, remplacement au téléphone.
- Q: L'avertissement arabe s'affiche-t-il en brouillon ? → A: Non (planches).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Écrire une actualité et la voir comme sur le site (Priority: P1)

Un éditeur rédige ou corrige une actualité en voyant la carte du site changer pendant la saisie.

**Why this priority**: c'est le geste principal de la rubrique.

**Independent Test**: ouvrir une actualité, changer le titre ; la carte change pendant la saisie ; publier.

**Acceptance Scenarios**:

1. **Given** l'éditeur, **When** je saisis le titre ou le résumé, **Then** la carte du site (date, titre, résumé, photo) change aussitôt, dans la langue en cours.
2. **Given** un brouillon, **Then** le titre français suffit pour enregistrer ; sans lui, le bouton est bloqué avec « Titre manquant ».
3. **Given** « Programmé » ou « Publié », **Then** le titre, le résumé, le texte et la photo sont exigés en français ; la raison « Français incomplet » ou « Photo manquante » s'affiche à côté du bouton bloqué.
4. **Given** une version arabe incomplète et un statut autre que « Brouillon », **Then** « La version arabe est incomplète : elle ne sera pas publiée. » s'affiche.
5. **Given** une actualité enregistrée et non modifiée, **Then** le bouton est bloqué avec « Aucune modification » (sauf modifications en attente de publication, statut « Publié »).
6. **Given** l'éditeur, **When** je clique « Aperçu », **Then** je vois l'article (photo, date, titre, résumé, texte mis en forme) dans la langue en cours et l'aperçu de partage WhatsApp / Facebook.

---

### User Story 2 - Enregistrer, programmer ou publier (Priority: P1)

**Why this priority**: sans le bon bouton, rien n'arrive sur le site, ou trop tôt.

**Independent Test**: programmer une actualité ; elle se publie seule à l'heure dite.

**Acceptance Scenarios**:

1. **Given** l'éditeur, **When** je choisis « Programmé », **Then** « Date et heure de publication » est demandée (au téléphone à la place de « Date affichée » ; sur ordinateur en dessous, planche) et le bouton devient « Programmer » ; « Publication programmée » confirme.
2. **Given** le statut « Brouillon », **Then** le bouton est « Enregistrer le brouillon » (ordinateur) ou « Enregistrer » (téléphone) ; « Brouillon enregistré » confirme.
3. **Given** le statut « Publié », **Then** le bouton est « Publier », ou « Publier les modifications » sur ordinateur si l'actualité est déjà en ligne ; « Actualité publiée » confirme.
4. **Given** une actualité en ligne, **When** je choisis « Brouillon » et j'enregistre, **Then** le site garde la version publiée ; « Dépublier » reste l'action explicite, confirmée.
5. **Given** une actualité programmée, **When** je choisis « Brouillon » et j'enregistre, **Then** la programmation est annulée.
6. **Given** une date de programmation passée, **Then** elle est refusée avec un message sous le champ et rien n'est programmé.

---

### User Story 3 - Ne pas perdre sa saisie (Priority: P1)

**Why this priority**: un texte perdu se retape.

**Independent Test**: changer le titre puis « Fermer » ; l'avertissement propose « Continuer » ou « Abandonner ».

**Acceptance Scenarios**:

1. **Given** des changements non enregistrés, **When** je ferme (Fermer, Retour, menu, navigateur), **Then** l'avertissement de la SPEC 011.3 s'affiche.
2. **Given** aucun changement, **When** je ferme, **Then** rien ne m'arrête.

### Edge Cases

- Actualité non chargée : ni formulaire ni boutons, « Réessayer » (SPEC 010).
- Actualité en ligne sans photo (règle précédente) : elle reste affichée ; il faut une photo pour republier.
- Actualité déjà programmée sans photo (règle précédente) : elle sera publiée à l'heure dite.
- « Publier » depuis le tableau (ordinateur) avec un manque : l'éditeur s'ouvre et le bouton donne la raison.
- Enregistrement refusé (conflit, champ invalide) : la saisie reste.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Publier ou programmer DOIT exiger en français le titre, le résumé, le texte et une photo ; l'API applique la même règle que l'écran. L'arabe n'est pas exigé. Remplace SPEC-010/FR-001 « image facultative » pour la publication.
- **FR-002**: Enregistrer un brouillon DOIT n'exiger que le titre français.
- **FR-003**: Le bouton principal bloqué DOIT afficher sa raison, reliée au bouton : « Titre manquant », « Français incomplet », « Photo manquante », « Aucune modification ».
- **FR-004**: La carte d'aperçu DOIT utiliser le même composant que la carte du site.
- **FR-005**: L'écran DOIT avoir au téléphone : langues en onglets, statut, date, image de couverture (« Recadrer », « Changer »), titre, résumé, texte, carte d'aperçu, et en bas « Aperçu » et le bouton principal, sans barre d'onglets ; sur ordinateur : en-tête (titre, fil « Actualités › titre », raison, « Aperçu », « Fermer », bouton principal), textes à gauche avec langue et complétude, à droite statut, dates, photo et carte.
- **FR-006**: Sur ordinateur, l'éditeur DOIT tenir dans l'écran sans défilement de page (les colonnes défilent) ; aucun défilement horizontal de 360 à 1920 px.
- **FR-007**: Quitter avec des changements non enregistrés DOIT demander confirmation.
- **FR-008**: Les actions existantes non dessinées (dépublier, abandonner les modifications, supprimer le brouillon, description de la photo) DOIVENT rester disponibles.

## Success Criteria *(mandatory)*

- **SC-001**: La carte reflète la saisie en moins d'une seconde.
- **SC-002**: 0 actualité publiée ou programmée sans photo ni texte français après la livraison.
- **SC-003**: Une actualité programmée est publiée dans la minute qui suit l'heure dite.
- **SC-004**: 0 saisie perdue sans avertissement.

## Assumptions

- « Aperçu » montre l'article dans le backoffice : il n'existe pas de page d'aperçu non publié pour les actualités sur le site (la 004.1 ne couvre pas cette rubrique). `[À CONFIRMER]`
- Au téléphone, programmer donne à « Date affichée », masquée, le jour de la publication.
- La description de la photo reste facultative pour publier une actualité (non citée parmi les raisons de blocage).
- L'aperçu de partage (SPEC 010, US3), absent des planches de l'éditeur, est placé dans « Aperçu ».
