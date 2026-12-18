# Feature Specification: Recadrer une photo (enfant de la SPEC 003)

**Feature Branch**: `003.1-recadrage`

**Created**: 2026-12-17

**Status**: Implemented

**Input**: User description: "docs/specs-input/003.1-recadrage/spec-input.md (SPEC 003.1 — Recadrer une photo, enfant de la 003 US3, priorité P2, dépend des SPEC 003, 004, 010)"

**Spec parente** : SPEC 003 — Gestion des médias (`specs/003-gestion-medias/`), User Story 3 « Recadrer ». La SPEC 003 a
livré un recadrage simple (cadre au ratio de l'emplacement, déplacement, zoom, flèches, retour au recadrage
automatique). La présente spec **étend** cet écran, elle ne le remplace pas.

## Maquettes de référence *(mandatory for UI features)*

Une planche mobile (390 px) ET une planche desktop (1440 px) par écran ; même priorité, acceptées ensemble ; aucun
défilement horizontal de 360 à 1920 px.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Recadrage d'une photo de page d'accueil (16:9) ou d'actualité (3:2) | `BO-Mobile-Recadrage` | `BO-PC-Recadrage` |
| Recadrage d'une action (carte 3:2 et mise en avant 16:9) | dialogue dans `BO-Mobile-Action` | dialogue dans `BO-PC-Actions` |

L'artifact de maquette n'a pas pu être lu le 2026-12-17 (lecture soumise à l'accord de l'utilisateur) : les planches ont
été lues dans la copie de secours `docs/design/sources/` (copie du 2026-12-15).

## Clarifications

### Session 2026-12-17

- Q: Format de la photo de la page d'accueil : 16:9 (spec-input, planche Recadrage) ou 3:2 (SPEC 003 FR-006, planche
  Page, site public actuel) ? → A: **16:9 partout** : le cadre du backoffice et l'affichage public de la bannière
  d'accueil passent en 16:9 ; un recadrage 3:2 déjà enregistré sur une photo d'accueil revient au recadrage centré
  automatique. Remplace, pour l'accueil, le ratio 3:2 de la SPEC 003 FR-006.
- Q: Une photo d'action a-t-elle deux cadrages (carte 3:2 et mise en avant 16:9) ? → A: **Oui** : une photo d'action
  garde un cadrage 3:2 pour sa carte et un cadrage 16:9 pour l'affichage « mise en avant » ; le site public utilise le
  16:9 pour l'action mise en avant.
- Q: Le recadrage est-il un écran ou une fenêtre ? → A: (hypothèse, maquettes) pleine page sur mobile, fenêtre sur
  desktop, avec les mêmes commandes ; pour une action, la fenêtre propose un sélecteur « Carte · 3:2 » / « Mise en
  avant · 16:9 » (le second seulement si l'action est mise en avant).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Cadrer l'image comme elle s'affichera (Priority: P2)

Un membre du bureau ouvre « Recadrer » sur une photo. Le cadre prend le format de l'emplacement. Il zoome, déplace
l'image au doigt, à la souris ou avec les flèches, voit tout de suite le résultat dans deux aperçus de tailles
différentes, puis applique. Le site affiche le nouveau cadrage ; la photo d'origine est conservée.

**Why this priority**: c'est le cœur de la spec : maîtriser ce qui est visible (visages, sujet) sur le site.

**Independent Test**: depuis la page d'accueil, toucher « Recadrer », zoomer à 200 %, déplacer, appliquer ; le site
affiche le nouveau cadrage en 16:9 ; rouvrir le recadrage restitue le zoom et la position.

**Acceptance Scenarios**:

1. **Given** une photo de page d'accueil, **When** j'ouvre « Recadrer », **Then** le cadre est au format 16:9 et
   l'indication dit « Bannière d'accueil · 16:9 » ; pour une actualité, le cadre est au format 3:2 (« Image d'une
   actualité · 3:2 »).
2. **Given** le recadrage ouvert, **When** je règle le zoom entre 100 % et 300 % ou que je déplace l'image (glisser,
   touches fléchées ou boutons de direction), **Then** la valeur du zoom affichée et les deux aperçus se mettent à jour
   aussitôt.
3. **Given** un cadrage choisi, **When** j'applique, **Then** seule la zone choisie est enregistrée, l'original n'est
   pas modifié (SPEC 003 FR-005) et le site public affiche le nouveau cadrage.
4. **Given** un cadrage enregistré, **When** je rouvre « Recadrer », **Then** le zoom et la position enregistrés sont
   restitués.
5. **Given** le recadrage ouvert, **When** je touche « Annuler » (ou Échap sur desktop), **Then** rien n'est enregistré.

---

### User Story 2 - Recadrer sans geste de glisser (Priority: P2)

Une personne qui ne peut pas faire glisser (clavier seul, lecteur d'écran, motricité réduite) recadre la photo avec
les boutons de direction, le curseur de zoom et les touches du clavier.

**Why this priority**: exigence d'accessibilité (constitution IV, WCAG 2.5.7) : sans elle l'écran exclut des membres.

**Independent Test**: au clavier seul, ouvrir « Recadrer », déplacer le cadrage avec les boutons « Déplacer à gauche /
vers le haut / vers le bas / à droite », zoomer avec le curseur, appliquer.

**Acceptance Scenarios**:

1. **Given** le recadrage ouvert, **When** j'active « Déplacer à gauche » (ou une autre direction), **Then** l'image
   se déplace d'un pas dans ce sens et les aperçus se mettent à jour.
2. **Given** le recadrage ouvert, **When** j'active « Centrer », **Then** le cadrage est centré sans changer le zoom.
3. **Given** un cadrage modifié, **When** j'active « Réinitialiser », **Then** on revient au cadrage centré par défaut
   (zoom 100 %).
4. **Given** le recadrage ouvert, **When** j'utilise les boutons de direction, **Then** « à gauche » et « à droite »
   gardent leur sens visuel (l'image va vers la gauche de l'écran), quel que soit le sens d'écriture de la page.

---

### User Story 3 - Deux cadrages pour une action (Priority: P2)

Pour une action, la même photo sert à la carte de la liste (3:2) et, si l'action est mise en avant, au grand format
(16:9). Le membre du bureau règle les deux cadrages dans la même fenêtre.

**Why this priority**: sans cadrage propre au grand format, la photo d'une action mise en avant est mal cadrée sur le
site (clarification 2026-12-17).

**Independent Test**: sur une action mise en avant, ouvrir « Recadrer », régler « Carte · 3:2 » puis « Mise en avant ·
16:9 » différemment, appliquer ; le site montre la carte en 3:2 et l'action mise en avant en 16:9 avec chacun son
cadrage.

**Acceptance Scenarios**:

1. **Given** une action mise en avant, **When** j'ouvre « Recadrer », **Then** je peux passer de « Carte · 3:2 » à
   « Mise en avant · 16:9 », chacun avec son propre zoom et sa propre position.
2. **Given** une action non mise en avant, **When** j'ouvre « Recadrer », **Then** seul le format « Carte · 3:2 » est
   proposé, avec la mention qu'il faut « Mettre en avant » l'action pour régler le grand format.
3. **Given** les deux cadrages réglés, **When** j'applique, **Then** les deux sont enregistrés en une fois ; l'original
   n'est pas modifié.
4. **Given** une action mise en avant dont le grand format n'a jamais été recadré, **When** le site l'affiche,
   **Then** il utilise un cadrage 16:9 par défaut, centré dans la zone de la carte 3:2 (revue sécurité : rien d'écarté ne devient public).

---

### Edge Cases

- **Image plus petite que le cadre** : si la zone visible fait moins de 960 px de large (FR-010), le message « Image
  trop petite, elle peut paraître floue » s'affiche ; le zoom maximal est limité pour que la zone garde au moins la
  largeur minimale admise (SPEC 003, 32 px), et l'enregistrement reste possible.
- **« Réinitialiser »** revient au cadrage centré par défaut (zoom 100 %).
- **Photo d'accueil recadrée en 3:2 avant cette spec** : son ancien cadrage est abandonné ; elle est affichée en 16:9
  centré automatique jusqu'au prochain recadrage ; l'original n'est pas touché.
- **Photo d'action envoyée avant cette spec** : son cadrage 3:2 existant est conservé pour la carte ; le grand format
  part du cadrage 16:9 par défaut, centré dans la zone de la carte.
- **Logo vectoriel (SVG)** : pas de bouton « Recadrer » (inchangé, SPEC 003).
- **Quelqu'un d'autre a recadré entre-temps** : l'enregistrement est refusé avec le message de conflit existant ; rien
  n'est écrasé.
- **Image très haute ou très large** : le cadre reste entièrement dans l'image à tout zoom et toute position.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** : Le recadrage DOIT être accessible depuis chaque emplacement de photo recadrable : page d'accueil,
  actualité, action, portrait du bureau (et logo de partenaire non vectoriel, déjà couvert par la SPEC 003).
- **FR-002** : Les boutons de direction (gauche, haut, bas, droite), « Centrer » et « Réinitialiser » DOIVENT permettre
  de recadrer sans geste de glisser ; le déplacement au clavier (flèches) et au pointeur reste disponible.
- **FR-003** : Le cadre DOIT suivre le format de l'emplacement : **16:9** pour la bannière d'accueil, **3:2** pour une
  actualité et pour la carte d'une action, **16:9** pour le grand format d'une action mise en avant, **1:1** pour un
  portrait ou un logo. L'indication sous le cadre nomme l'emplacement et le format.
- **FR-004** : Le zoom DOIT se régler de 100 % à 300 % (curseur gradué avec la valeur affichée en pourcentage), centré
  sur le milieu du cadrage ; 100 % = la plus grande zone au bon format qui tient dans l'image.
- **FR-005** : L'écran DOIT montrer en direct deux aperçus du cadrage (grand et petit) au format de l'emplacement.
- **FR-006** : Appliquer DOIT enregistrer seulement la zone choisie ; l'original n'est jamais modifié et les versions
  publiques sont refaites à partir de lui (SPEC 003 FR-005, FR-007).
- **FR-007** : Une photo d'action DOIT avoir deux cadrages indépendants (carte 3:2, mise en avant 16:9), enregistrés
  ensemble ; le site public DOIT afficher le cadrage 16:9 pour l'action mise en avant et le 3:2 pour les autres cartes.
- **FR-008** : La bannière d'accueil DOIT s'afficher au format 16:9 sur le site public (FR et AR, mobile et desktop) ;
  le repère affiché en l'absence de photo prend le même format.
- **FR-009** : Un cadrage DOIT être restitué (zoom et position) à la réouverture ; sans cadrage enregistré, le
  cadrage est centré au zoom 100 %.
- **FR-010** : Si la zone visible est plus étroite que la largeur de l'image servie par défaut sur le site, l'écran DOIT afficher « Image trop petite, elle peut paraître floue » sans bloquer l'enregistrement.
- **FR-011** : L'écran DOIT suivre la langue du backoffice (français, comme ses autres écrans), utiliser des
  propriétés de mise en page indépendantes du sens d'écriture, et offrir des zones tactiles d'au moins 44 px ; pleine
  page sur mobile, fenêtre sur desktop (bascule à 1024 px). Le site public qui affiche le résultat reste FR et AR.
- **FR-012** : Les droits restent ceux de la SPEC 003 (FR-012) : seuls les utilisateurs authentifiés du backoffice
  autorisés à modifier le contenu peuvent recadrer ; chaque recadrage est tracé dans le journal d'activité.

### Key Entities

- **Média** (SPEC 003) : gagne, pour les photos d'action, un **second cadrage** (grand format 16:9) et les versions
  publiques correspondantes, à côté du cadrage principal.
- **Cadrage** : zone visible d'une photo dans un format donné (position et taille dans l'original) ; absent = centré par
  défaut. Le zoom affiché s'en déduit.
- **Emplacement** (SPEC 003) : la bannière d'accueil passe au format 16:9 ; l'action porte deux formats (3:2 et 16:9).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** : Un membre du bureau recadre une photo et voit le résultat sur le site en moins d'une minute, sur mobile
  comme sur desktop.
- **SC-002** : 100 % des recadrages laissent l'original identique (même empreinte avant et après).
- **SC-003** : Un recadrage complet (ouvrir, déplacer, zoomer, appliquer) est faisable au clavier seul, sans geste de
  glisser ; l'écran n'a aucune violation d'accessibilité automatique détectée.
- **SC-004** : Les aperçus suivent chaque changement de zoom ou de position sans délai perceptible.
- **SC-005** : Sur le site public, la bannière d'accueil est en 16:9 et l'action mise en avant utilise son cadrage
  16:9, dans les deux langues et les deux formats d'écran ; aucun défilement horizontal de 360 à 1920 px.

## Assumptions

- La largeur de référence pour le message « Image trop petite » est 960 px, largeur de l'image servie par défaut sur le
  site : hypothèse, le texte ne la chiffre pas.
- Le pas d'un bouton de direction est de 1 % de l'image (10 % avec Maj au clavier), comme dans la SPEC 003.
- « Centrer » garde le zoom ; « Réinitialiser » revient au zoom 100 % centré (maquettes).
- L'écran de recadrage reste celui ouvert depuis le sélecteur de photo de chaque formulaire (pas de page séparée
  « Recadrer » dans le menu) ; le sélecteur « Page d'accueil / Actualité » de la planche illustre deux cas, il n'est
  pas un choix offert à l'utilisateur.
- Les photos d'accueil déjà recadrées en 3:2 sont remises au centrage automatique par une migration ; leurs versions
  publiques sont refaites en 16:9.
- Le portrait du bureau et le logo de partenaire restent en 1:1 (SPEC 003, SPEC 007).
