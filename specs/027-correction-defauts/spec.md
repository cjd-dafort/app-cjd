# Feature Specification: Correction de défauts d'usage et d'accessibilité

**Feature Branch**: `027-correction-defauts`

**Created**: 2026-12-24

**Status**: Implémentée le 2026-12-24, PR à relire

**Input**: User description: "docs/specs-input/027-correction-defauts/spec-input.md (SPEC 027 — corriger les défauts relevés pendant la SPEC 008.1 : site sans JavaScript, confirmations risquées, clavier et lecteur d'écran dans le backoffice, deux parcours automatiques en échec)"

## Maquettes de référence *(mandatory for UI features)*

Aucun nouvel écran et aucune planche modifiée. Les écrans touchés gardent leur aspect, sauf la navigation du site sans
JavaScript, qu'aucune planche ne décrit.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| En-tête du site | `Main`, `Mobile-AR` | `Desktop`, `Desktop-AR` |
| Suppression d'une action | `BO-Mobile-Action` | `BO-PC-Actions` |
| Historique d'une action | `BO-Mobile-Action-Historique` | `BO-PC-Action-Historique` |

Chaque correction est acceptée sur mobile et desktop ensemble, sauf le menu latéral, qui n'existe que sur ordinateur.

## Clarifications

### Session 2026-12-24

Réponses prises par l'assistant (CLAUDE.md, « Autonomie ») : l'option recommandée découle de la spec et de la constitution.

- Q: Sans JavaScript, où s'affichent les liens du menu au téléphone ? → A: Dans l'en-tête, sous le nom de l'association, dans le
  flux de la page ; l'en-tête ne reste alors pas collé en haut pendant le défilement, pour ne pas cacher le contenu.
- Q: Quel est le « texte visible » du lien vers le compte dans le menu réduit ? → A: Les initiales affichées en permanence ; le nom
  annoncé contient donc le nom de la personne, « mon compte » et ces initiales.
- Q: Que voit une personne sans JavaScript dont le navigateur, antérieur à 2024, ne sait pas signaler cette absence ? → A: Une page
  lisible et sans code affiché, mais le menu du téléphone reste fermé, comme aujourd'hui.
- Q: Les liens de section du site rechargent la page et peuvent changer de langue, avec ou sans JavaScript (découvert pendant
  l'implémentation) : dans cette spec ? → A: Oui. FR-002 ne peut pas être tenue sans cela et la cause est la même pour tous les
  visiteurs (FR-014).
- Q: Un test unitaire de la page de maintenance échoue sur `main` : dans cette spec ? → A: Oui, avec les contrôles fiables (US5),
  comme le parcours de la synthèse de transparence, qui ne passait que sur une base déjà remplie.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Lire le site sans JavaScript (Priority: P1)

Une personne ouvre le site alors que son navigateur bloque JavaScript. Elle lit une page propre et passe d'une section à
l'autre.

**Why this priority**: Aujourd'hui, un morceau de code s'affiche en haut de chaque page, dans les deux langues, et le menu
reste caché au téléphone. La SPEC 008 (FR-014) promet une page lisible.

**Independent Test**: Désactiver JavaScript, ouvrir l'accueil en français puis en arabe, sur mobile et sur ordinateur : aucun
code visible, menu utilisable.

**Acceptance Scenarios**:

1. **Given** JavaScript est désactivé, **When** j'ouvre une page du site en français ou en arabe, **Then** aucun morceau de
   code ne s'affiche.
2. **Given** JavaScript est désactivé sur un téléphone, **When** j'ouvre l'accueil, **Then** les liens du menu sont visibles et
   chacun mène à sa section.
3. **Given** JavaScript est désactivé sur un téléphone, **When** j'arrive sur l'accueil, **Then** le menu ne cache ni le titre de
   la page ni son texte.
4. **Given** JavaScript est désactivé sur un téléphone, **When** je regarde l'en-tête, **Then** aucun bouton sans effet n'est
   proposé pour ouvrir le menu.
5. **Given** JavaScript est actif, **When** j'ouvre une page, **Then** l'en-tête et le menu sont identiques à aujourd'hui, sans
   menu qui apparaît puis disparaît au chargement.
6. **Given** une page du site en arabe et un navigateur réglé en français, avec ou sans JavaScript, **When** je suis un lien vers
   une section de cette page ou « Aller au contenu », **Then** je reste sur la page arabe, sans rechargement.

---

### User Story 2 - Ne rien perdre par une touche Entrée réflexe (Priority: P1)

Un membre du bureau ouvre une confirmation puis appuie sur Entrée sans lire. Rien n'est perdu ni retiré du site.

**Why this priority**: Sept confirmations ouvrent sur le bouton qui supprime, anonymise, dépublie ou abandonne la saisie.
Plusieurs de ces effets sont irréversibles.

**Independent Test**: Ouvrir chacune des neuf confirmations concernées et appuyer sur Entrée : la boîte se ferme, tout est
intact.

**Acceptance Scenarios**:

1. **Given** une action modifiée et non enregistrée, **When** je demande à partir vers l'historique et appuie sur Entrée,
   **Then** je reste sur la page avec ma saisie.
2. **Given** la confirmation de suppression d'un membre, d'un membre du bureau, d'un message ou d'un brouillon d'actualité,
   **When** j'appuie sur Entrée dès son ouverture, **Then** rien n'est supprimé.
3. **Given** la confirmation d'anonymisation d'un membre, **When** j'appuie sur Entrée dès son ouverture, **Then** ses données
   sont intactes.
4. **Given** la confirmation de dépublication d'une actualité, **When** j'appuie sur Entrée dès son ouverture, **Then**
   l'actualité reste en ligne.
5. **Given** l'une de ces confirmations, **When** je choisis volontairement le bouton de confirmation, à la souris, au toucher ou
   au clavier, **Then** l'opération se fait comme aujourd'hui.
6. **Given** la suppression d'une action ou d'un partenaire, **When** j'avance avec Tab, **Then** les boutons sont parcourus dans
   leur ordre à l'écran, de gauche à droite, sur mobile comme sur ordinateur.

---

### User Story 3 - Consulter l'historique d'une action au clavier et au lecteur d'écran (Priority: P2)

Une personne qui n'utilise pas la souris parcourt les versions d'une action sans perdre sa place, avec des libellés
corrects.

**Why this priority**: L'écran reste utilisable, mais il faut repartir du haut de la page après chaque dernier chargement.

**Independent Test**: Avec une action qui a plus d'une page de versions, tout charger au clavier, puis écouter le nom des
boutons « Restaurer ».

**Acceptance Scenarios**:

1. **Given** des versions plus anciennes à charger, **When** j'active « Voir les versions précédentes », **Then** ma position au
   clavier est sur la première version ajoutée, qu'il reste ou non des versions à charger.
2. **Given** une version d'aujourd'hui, d'hier ou d'un autre jour, **When** le lecteur d'écran lit son bouton « Restaurer »,
   **Then** la phrase est correcte dans les trois cas.
3. **Given** une version issue de la restauration d'une version d'hier, **When** je lis son résumé, **Then** la phrase est
   correcte.
4. **Given** un chargement qui échoue, **When** le message d'erreur s'affiche, **Then** ma position reste sur « Voir les versions
   précédentes », pour réessayer.

---

### User Story 4 - Atteindre son compte depuis le menu réduit (Priority: P3)

Une personne qui pilote son ordinateur à la voix dit ce qu'elle voit dans le menu réduit et ouvre son compte.

**Why this priority**: Un seul lien est concerné, et le compte reste accessible par le menu déplié.

**Independent Test**: Réduire le menu et lancer le contrôle automatique d'accessibilité : aucun signalement.

**Acceptance Scenarios**:

1. **Given** le menu réduit, **When** le contrôle automatique d'accessibilité est lancé, **Then** il ne signale rien.
2. **Given** le menu réduit, **When** un lecteur d'écran lit le lien, **Then** il annonce le nom de la personne et « mon
   compte », puis ses initiales.

---

### User Story 5 - Des contrôles automatiques fiables (Priority: P3)

La personne qui livre une version lit le résultat des contrôles sans devoir écarter de faux échecs.

**Why this priority**: Trois parcours échouent sur une base neuve sans que l'application soit en cause ; ils finiraient par
cacher un vrai défaut.

**Independent Test**: Sur une base neuve, lancer trois fois de suite les trois parcours : ils réussissent à chaque fois.

**Acceptance Scenarios**:

1. **Given** une base neuve, **When** le parcours « À faire » du tableau de bord s'exécute sur mobile et desktop, **Then** il
   réussit et vérifie toujours qu'un message lu disparaît de la liste.
2. **Given** un menu réduit dont un groupe n'a rien à traiter, **When** le parcours du menu latéral s'exécute, **Then** il réussit
   et vérifie toujours l'infobulle et le nom annoncé.
3. **Given** une base neuve, donc sans aucune dépense, **When** le parcours de la synthèse de transparence s'exécute, **Then** il
   réussit et vérifie toujours la part versée aux élèves.
4. **Given** le test de la page de maintenance, **When** les tests du site s'exécutent, **Then** il réussit et vérifie toujours le
   titre et le statut d'indisponibilité.

### Edge Cases

- Navigateur antérieur à 2024 et sans JavaScript : aucun code affiché ; le menu du téléphone peut rester fermé.
- JavaScript activé mais qui ne se charge pas (réseau coupé) : hors de cette spec ; la page garde son comportement actuel.
- Sans JavaScript et avec un écran d'ordinateur : le menu est déjà visible, il ne doit pas apparaître deux fois.
- Sans JavaScript, sur la page introuvable, une actualité, Transparence ou la vérification d'une carte : mêmes règles que
  sur l'accueil.
- Confirmation fermée par Échap : même effet que le bouton d'annulation, comme aujourd'hui.
- Confirmations de publication (« Publier quand même ») : elles gardent leur bouton de départ actuel, car elles ne font rien
  perdre.
- Historique d'une seule page : « Voir les versions précédentes » n'est pas affiché, rien ne change.

## Requirements *(mandatory)*

### Functional Requirements

**Site sans JavaScript**

- **FR-001**: Sans JavaScript, aucune page du site NE DOIT afficher de code ou de règle de style, en français comme en arabe.
- **FR-002**: Sans JavaScript, les liens de navigation DOIVENT être visibles et utilisables à toute largeur de 360 à 1920 px, sans
  défilement horizontal et sans recouvrir le contenu de la page, y compris pendant le défilement (navigateurs de 2024 et après).
- **FR-003**: Sans JavaScript, le bouton d'ouverture du menu NE DOIT PAS être affiché.
- **FR-004**: Avec JavaScript, l'aspect et le comportement de l'en-tête NE DOIVENT PAS changer, y compris pendant le chargement,
  à l'exception de FR-014.
- **FR-014**: Avec ou sans JavaScript, un lien vers une section de la page affichée (menu, logo, « Aller au contenu », boutons de
  l'accueil, pied de page) DOIT y mener sans recharger la page, sans changer de langue et sans quitter l'aperçu.

**Confirmations du backoffice**

- **FR-005**: Toute boîte de confirmation dont la validation supprime, anonymise, dépublie ou abandonne une saisie DOIT s'ouvrir
  avec la position au clavier sur le bouton qui ne change rien.
- **FR-006**: FR-005 s'applique aux neuf confirmations existantes : quitter sans enregistrer (action), dépublier une actualité ;
  supprimer une action, un partenaire, un membre du bureau, un membre, un message, un brouillon d'actualité ; anonymiser un
  membre.
- **FR-007**: Dans une boîte de confirmation, l'ordre de parcours au clavier DOIT suivre l'ordre visuel des boutons, sur mobile
  et sur ordinateur.
- **FR-008**: L'aspect des confirmations (textes, couleurs, place des boutons) NE DOIT PAS changer.

**Historique d'une action**

- **FR-009**: Après le chargement de versions plus anciennes, la position au clavier DOIT être sur la première version ajoutée ;
  si le chargement échoue, elle reste sur le bouton.
- **FR-010**: Les phrases qui citent la date d'une version DOIVENT être correctes en français pour aujourd'hui, hier et toute
  autre date, à l'écran comme au lecteur d'écran.

**Menu latéral et contrôles**

- **FR-011**: Dans le menu réduit, le nom annoncé du lien vers le compte DOIT contenir son texte visible (les initiales), le nom de
  la personne et « mon compte ».
- **FR-012**: Les parcours automatiques du tableau de bord, du menu latéral et de la transparence DOIVENT réussir sur une base neuve, et le test de la
  page de maintenance à chaque passage, sans perdre aucune de leurs vérifications actuelles.
- **FR-013**: Chaque défaut corrigé DOIT être couvert par un contrôle automatique qui échoue si le défaut revient.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Sans JavaScript, 0 page du site affiche du code, et 100 % des liens du menu mènent à leur section, dans les deux
  langues et les deux formats.
- **SC-002**: Entrée à l'ouverture de chacune des 9 confirmations concernées : 0 donnée perdue, 0 contenu retiré du site.
- **SC-003**: Dans l'historique d'une action, 0 perte de position au clavier après un chargement.
- **SC-004**: Le contrôle automatique d'accessibilité ne signale aucun défaut sur les écrans touchés.
- **SC-005**: Sur une base neuve, les trois parcours concernés réussissent 3 fois sur 3.
- **SC-006**: Pour les visiteurs avec JavaScript, l'accueil garde ses seuils : contenu principal affiché en moins de 2,5 s au
  téléphone et note d'accessibilité d'au moins 95.

## Assumptions

- Les défauts viennent d'une lecture du code de `main` et des contrôles lancés le 2026-12-24. L'affichage du code et le menu
  caché ont été constatés à l'écran pendant la SPEC 008.1.
- Dépublier une actualité est réversible, mais compte comme une perte : ses liens déjà partagés cessent de fonctionner.
- Les confirmations affichées dans la page (désactiver un utilisateur, supprimer une subvention) et les boîtes de formulaire
  sont hors périmètre.
- Barre d'actions de la fiche partenaire au téléphone : hors périmètre, car une marge évite déjà qu'elle cache l'élément actif.
- Écarts de mise en page avec les planches (SPEC 008.1) : hors périmètre, prévus dans une autre spec.
- Aucune donnée, règle d'accès ni texte arabe ne change.
