# Feature Specification: Menu latéral repliable

**Feature Branch**: `026-menu-lateral-repliable`

**Created**: 2026-12-17

**Status**: Clarifiée (2026-12-17)

**Input**: Spécification fonctionnelle v1.4, SPEC 011, US4 « Naviguer avec le menu latéral sur ordinateur », FR-005 et
FR-006 (non livrés avec la SPEC 011) ; maquettes `BoSidebar` (props `active`, `collapsed`), `BoSidebar-Reduit`,
`BO-PC-Caisse-Reduit`. Évolution de la SPEC 016 (coque du backoffice) : remplace le rendu des groupes du menu latéral
(US2 de la 016) ; tout le reste de la 016 s'applique toujours. Numéro 026 : 024 et 025 sont déjà prises.

## Clarifications

### Session 2026-12-17

Réponses prises en autonomie (CLAUDE.md, « Autonomie ») à partir de la maquette, de la spécification fonctionnelle et
de la SPEC 016.

- Q: Quelles entrées dans chaque menu ? → A: Celles de la définition unique de la SPEC 016 (`navigation.ts`), filtrées
  par rôle et par écran livré, dans les quatre menus de la maquette. Les entrées de la maquette dont l'écran n'existe
  pas encore (« Membres », « Cartes de membre », « Mon compte ») n'apparaissent pas (SPEC 016, FR-004).
- Q: Quels « éléments à traiter » comptent dans le total d'un menu fermé ? → A: La somme des pastilles **numériques**
  de ses entrées : messages « Nouveau » (SPEC 009) et dépenses à valider (SPEC 013), comme la liste « À faire » de la
  SPEC 011. La pastille « N à compléter » des paramètres n'est pas un nombre d'éléments à traiter : elle reste sur son
  entrée et n'entre pas dans le total de « Réglages ».
- Q: Qui voit la pastille des dépenses à valider ? → A: L'administrateur, qui les valide (même règle que l'élément
  « Dépenses à valider » de la SPEC 011). Le trésorier ne la voit pas.
- Q: Que montre le pied du menu réduit ? → A: La maquette masque la carte de la personne en mode réduit, ce qui
  supprimerait « Se déconnecter » et « Voir le site » (SPEC 016, FR-007). On garde, en icônes seules avec infobulle :
  l'avatar (vers « Mon mot de passe »), « Voir le site » et « Se déconnecter ». Écart assumé avec la maquette.
- Q: Quel menu est ouvert au départ ? → A: Celui qui contient la page affichée ; sur le tableau de bord, aucun. Ouvrir
  une autre page d'un autre menu (par un lien du contenu) ouvre ce menu.
- Q: Comment se ferme le panneau flottant du mode réduit ? → A: Par un nouveau clic sur l'icône, la touche Échap (le
  focus revient sur l'icône), un clic hors du panneau, ou le choix d'une page.
- Q: Où l'état réduit est-il gardé ? → A: Dans le stockage local du navigateur, sous la clé `cjd-bo-sidebar-collapsed`
  (la spécification fonctionnelle écrit `cjd-bo-menu-reduit` ; identifiant en anglais, ADR-0008). Aucune donnée
  personnelle. Stockage indisponible : menu déplié, sans erreur.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Menus principaux en accordéon (Priority: P1)

Sur ordinateur, le menu latéral montre « Tableau de bord » puis quatre menus principaux avec une icône : Contenu du
site, Échanges, Finances, Réglages. Un seul est ouvert à la fois.

**Why this priority**: avec quinze écrans, la liste à plat de la SPEC 016 devient longue ; l'accordéon garde le menu
lisible sur un écran de 768 px de haut.

**Independent Test**: ouvrir la caisse : seul « Finances » est ouvert ; cliquer « Réglages » : il s'ouvre, « Finances »
se ferme.

**Acceptance Scenarios**:

1. **Given** j'ouvre une page du backoffice sur ordinateur, **Then** le menu montre « Tableau de bord » puis les menus
   principaux visibles pour mon rôle, chacun avec une icône ; seul le menu de la page affichée est ouvert.
2. **Given** je clique sur un autre menu principal, **Then** il s'ouvre et le précédent se ferme ; les sous-menus n'ont
   pas d'icône ; la page affichée est marquée.
3. **Given** un menu fermé contient des éléments à traiter (messages nouveaux, dépenses à valider), **Then** son titre
   affiche leur total (ex. « Finances 2 ») ; ouvert, chaque entrée garde sa pastille.
4. **Given** je navigue au clavier, **Then** chaque menu principal est un bouton qui annonce s'il est ouvert et quel
   panneau il commande, et le total à traiter est lu avec son nom.

---

### User Story 2 - Menu réduit aux icônes (Priority: P1)

Un bouton à côté du logo réduit le menu à une colonne de 72 px ; la page gagne cette largeur. L'état choisi est gardé.

**Why this priority**: les écrans de finances (tableaux larges) ont besoin de place sur un portable de 1280 px.

**Independent Test**: sur la caisse, réduire le menu, ouvrir une autre page, recharger : le menu reste réduit.

**Acceptance Scenarios**:

1. **Given** je clique sur le bouton à côté du logo, **Then** le menu se réduit à 72 px avec le logo et les icônes
   seules, et la zone de contenu s'élargit d'autant ; le bouton dit « Déplier le menu ».
2. **Given** le menu réduit, **When** je survole une icône ou y place le focus au clavier, **Then** son nom apparaît
   dans une infobulle ; les totaux restent visibles en pastille sur l'icône.
3. **Given** le menu réduit, **When** je clique sur l'icône d'un menu principal, **Then** un panneau flottant s'ouvre à
   côté avec ses sous-menus ; la page affichée y est mise en valeur ; Échap le ferme et rend le focus à l'icône.
4. **Given** je change de page ou reviens plus tard dans le même navigateur, **Then** le menu garde l'état choisi.
5. **Given** un écran de moins de 1024 px, **Then** rien ne change : barre d'onglets et écran « Plus » de la SPEC 016.

### Edge Cases

- Menu avec une seule entrée visible (ex. « Échanges » : « Messages ») : même comportement que les autres.
- Rôle sans aucune entrée dans un menu (ex. trésorier : ni Contenu, ni Échanges, ni Réglages) : le menu n'apparaît pas.
- Stockage local indisponible ou valeur inconnue : menu déplié, sans erreur ni message.
- Écriture de droite à gauche : panneaux flottants et infobulles s'ouvrent du côté du contenu (propriétés logiques).
- `prefers-reduced-motion` : ni animation de largeur ni rotation du chevron.
- Hauteur d'écran faible (768 px) : le menu déplié défile seul ; le menu réduit n'a pas de défilement horizontal.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le menu latéral DOIT afficher « Tableau de bord » puis les menus principaux Contenu du site, Échanges,
  Finances, Réglages, chacun avec une icône, limités aux entrées livrées et autorisées (SPEC 016, FR-003 et FR-004).
- **FR-002**: Un seul menu principal DOIT être ouvert à la fois ; au chargement et à chaque changement de page, c'est
  celui qui contient la page affichée.
- **FR-003**: Un menu fermé DOIT afficher le total des pastilles numériques de ses entrées ; une entrée garde sa
  pastille. Le compteur des dépenses à valider DOIT venir de l'API (`/api/admin/counters`), pour l'administrateur
  seulement.
- **FR-004**: Un bouton à côté du logo DOIT réduire le menu à 72 px (logo et icônes seules) et le déplier ; la zone de
  contenu s'élargit d'autant.
- **FR-005**: En mode réduit, chaque icône DOIT montrer son nom en infobulle au survol et au focus, et porter son total
  en pastille ; un clic sur un menu principal DOIT ouvrir un panneau flottant de ses sous-menus.
- **FR-006**: L'état réduit / déplié DOIT être gardé dans le navigateur et appliqué dès l'affichage suivant.
- **FR-007**: Le pied du menu réduit DOIT garder l'accès à « Mon mot de passe », « Voir le site » et « Se déconnecter »
  (SPEC 016, FR-007).
- **FR-008**: Accessibilité : boutons `aria-expanded` / `aria-controls`, page courante `aria-current="page"`, nom
  accessible complet de chaque icône (avec son total), zones d'au moins 44 px, Échap ferme le panneau flottant,
  `prefers-reduced-motion` respecté, propriétés CSS logiques seulement.
- **FR-009**: Sous 1024 px, la barre d'onglets et l'écran « Plus » de la SPEC 016 restent inchangés.

### Key Entities

- **Menu principal** (`NavGroup`) : titre, icône, entrées ; total à traiter calculé.
- **État du menu** (`SidebarState`) : réduit ou déplié (navigateur), menu ouvert, panneau flottant ouvert.
- **Compteurs** (`Counters`) : messages non lus, dépenses à valider (administrateur).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Depuis n'importe quelle page, n'importe quel écran est atteint en deux clics au plus, menu déplié ou
  réduit.
- **SC-002**: Menu réduit, la zone de contenu gagne 192 px (264 → 72).
- **SC-003**: L'état choisi survit à 100 % des changements de page et rechargements dans le même navigateur.
- **SC-004**: Aucune violation axe sur le menu, déplié, réduit et panneau flottant ouvert.
- **SC-005**: Aucun défilement horizontal de 1024 à 1920 px dans les deux états.

## Assumptions

- Icônes des menus : document (Contenu), enveloppe (Échanges), portefeuille (Finances), réglages (Réglages), et
  l'icône « panneau » du bouton de réduction, ajoutées à `UiIcon` si absentes.
- « Qui sommes-nous » reste dans « Contenu du site » (écran livré, absent de la planche).
- Le panneau flottant reprend les couleurs claires de la maquette (fond blanc, page courante sur fond bleu clair).

## Dependencies

- SPEC 016 (coque, définition unique de la navigation), SPEC 009 (compteur de messages), SPEC 013 (dépenses à valider,
  `CashTodoApi` de la SPEC 011).
