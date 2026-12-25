# Feature Specification: Écrans fiables sur connexion lente

**Feature Branch**: `029-connexion-lente`

**Created**: 2026-12-25

**Status**: Implémentée et fusionnée le 2026-12-25 (PR #79, #83) ; contrôle sur iPhone validé par l'utilisateur (T017)

**Input**: User description: "docs/specs-input/029-connexion-lente/spec-input.md (SPEC 029 — corriger trois défauts visibles sur connexion lente : montants du barème effacés pendant le chargement, premier appui perdu sur le menu mobile du site, clic ignoré sur « Historique » d'une action)"

## Maquettes de référence *(mandatory for UI features)*

Aucun nouvel écran et aucune planche modifiée. Une fois chargés, les écrans gardent leur aspect actuel.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Barème des cotisations | `BO-Mobile-Bareme` | `BO-PC-Bareme` |
| En-tête du site | `Main`, `Mobile-AR` | sans objet : le menu y est toujours affiché |
| Fiche d'une action | `BO-Mobile-Action` | `BO-PC-Actions` |

Chaque correction est acceptée sur mobile et desktop ensemble, sauf le menu du site, dont le bouton n'existe que sous 1024 px.

## Clarifications

### Session 2026-12-25

Réponses prises par l'assistant (CLAUDE.md, « Autonomie ») : l'option recommandée découle de la constitution et de l'existant.

- Q: Pendant le chargement du barème, faut-il garder la saisie ou l'empêcher ? → A: L'empêcher. Garder un montant tapé sans voir
  le montant enregistré ferait risquer un barème faux.
- Q: Un appui sur le menu avant que la page soit prête doit-il l'ouvrir tout de suite ? → A: Tout de suite si possible, sinon dès
  que la page est prête ; jamais de second appui nécessaire.
- Q: Pendant le chargement d'une action, faut-il masquer « Historique » ou le faire fonctionner ? → A: Le faire fonctionner :
  l'action est déjà connue par l'adresse de la page, et masquer le lien ferait bouger l'en-tête.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Saisir le barème sans perdre un montant (Priority: P1)

Un administrateur ouvre le barème sur une connexion lente. Il ne peut taper un montant qu'une fois les montants enregistrés
affichés ; ce qu'il tape n'est jamais effacé à son insu.

**Why this priority**: Il s'agit de montants d'argent. La saisie disparaît sans message, et l'administrateur peut enregistrer
autre chose que ce qu'il croit avoir tapé.

**Independent Test**: Retarder l'arrivée des montants, essayer de taper pendant l'attente, puis saisir et enregistrer : le
barème enregistré est celui affiché.

**Acceptance Scenarios**:

1. **Given** les montants ne sont pas encore arrivés, **When** j'essaie de taper dans un champ, **Then** le champ n'accepte pas la
   saisie et un message indique que le barème se charge.
2. **Given** les montants viennent d'arriver, **When** je tape un montant, **Then** il reste affiché tel que je l'ai tapé jusqu'à
   ce que j'enregistre.
3. **Given** un enregistrement en cours, **When** j'essaie de changer un montant, **Then** le champ n'accepte pas la saisie
   jusqu'à la réponse.
4. **Given** un enregistrement refusé, **When** l'erreur s'affiche, **Then** ma saisie est intacte et de nouveau modifiable.
5. **Given** le chargement échoue, **When** l'erreur s'affiche, **Then** les champs restent non modifiables et rien ne peut être
   enregistré.

---

### User Story 2 - Ouvrir le menu du site du premier coup (Priority: P1)

Une personne ouvre le site au téléphone sur une connexion lente et appuie sur le menu dès qu'elle le voit. Il s'ouvre.

**Why this priority**: Les visiteurs sont souvent sur réseau mobile lent (constitution III). Un bouton visible qui ne répond pas
fait croire que le site est en panne.

**Independent Test**: Retarder le chargement de la page au téléphone, appuyer une seule fois sur le menu, en français puis en
arabe : le menu est ouvert, au plus tard quand la page est prête.

**Acceptance Scenarios**:

1. **Given** la page est affichée mais pas encore prête, **When** j'appuie une fois sur le bouton du menu, **Then** le menu
   s'ouvre, au plus tard dès que la page est prête, sans nouvel appui.
2. **Given** le menu ouvert par un appui fait trop tôt, **When** j'appuie de nouveau une fois la page prête, **Then** il se ferme.
3. **Given** le menu ouvert par un appui fait trop tôt, **When** un lecteur d'écran lit le bouton une fois la page prête, **Then**
   il annonce que le menu est ouvert.
4. **Given** une page sur laquelle je n'ai appuyé sur rien, **When** elle finit de se charger, **Then** le menu reste fermé.
5. **Given** la page prête, **When** j'utilise le menu, **Then** il se comporte comme aujourd'hui.

---

### User Story 3 - Ouvrir l'historique d'une action sans attendre (Priority: P2)

Un éditeur crée ou ouvre une action sur ordinateur et clique aussitôt sur « Historique ». L'historique s'ouvre.

**Why this priority**: Rien n'est perdu, mais une confirmation sans objet s'affiche (« Quitter sans enregistrer ? ») et « Quitter »
ne mène nulle part : le lien paraît cassé.

**Independent Test**: Retarder le chargement d'une action, cliquer une seule fois sur « Historique » : la page d'historique de
cette action s'ouvre.

**Acceptance Scenarios**:

1. **Given** une action en cours de chargement, **When** je clique une fois sur « Historique », **Then** l'historique de cette
   action s'ouvre, sans confirmation.
2. **Given** une action que je viens de créer, **When** je clique aussitôt sur « Historique », **Then** son historique s'ouvre avec
   sa première version.
3. **Given** une action chargée et modifiée sans enregistrement, **When** je clique sur « Historique », **Then** la confirmation
   « Quitter sans enregistrer ? » s'affiche comme aujourd'hui.
4. **Given** l'historique ouvert pendant le chargement de l'action, **When** ce chargement se termine, **Then** je reste sur
   l'historique.

### Edge Cases

- Changement d'exercice pendant le chargement du barème : seuls les montants du dernier exercice choisi s'affichent, et l'erreur
  d'un exercice abandonné ne s'affiche pas.
- Changement d'exercice avec une saisie non enregistrée : comportement actuel, hors de cette spec.
- Plusieurs appuis sur le menu avant que la page soit prête : un nombre pair laisse le menu fermé, un nombre impair l'ouvre.
- Appui sur le menu, puis passage à une largeur d'ordinateur : le menu d'ordinateur s'affiche une seule fois.
- Page du site qui ne finit jamais de se charger (réseau coupé) : le contenu reste lisible ; l'ouverture du menu n'est pas
  garantie.
- Sans JavaScript : la navigation reste celle de la SPEC 027.
- « Historique » ouvert dans un nouvel onglet : fonctionne déjà pendant le chargement, ne change pas.
- Action introuvable ou supprimée entre-temps : la page d'historique affiche son message habituel.

## Requirements *(mandatory)*

### Functional Requirements

**Barème des cotisations**

- **FR-001**: Les champs du barème NE DOIVENT accepter aucune saisie tant que les montants de l'exercice choisi ne sont pas
  affichés, y compris si leur chargement échoue.
- **FR-002**: Pendant ce chargement, l'écran DOIT l'indiquer par un texte visible et annoncé aux lecteurs d'écran.
- **FR-003**: Pendant un enregistrement, les champs NE DOIVENT accepter aucune saisie ; si l'enregistrement échoue, la saisie DOIT
  être intacte et de nouveau modifiable.
- **FR-004**: Une fois les montants affichés, aucune saisie NE DOIT être remplacée sans un geste de l'administrateur (enregistrer,
  corriger un montant, changer d'exercice).
- **FR-005**: Bloquer puis débloquer les champs NE DOIT PAS faire perdre la position au clavier.

**Menu du site au téléphone**

- **FR-006**: Un appui sur le bouton du menu, fait dès que ce bouton est visible, DOIT être pris en compte sans second appui, en
  français comme en arabe, au toucher comme au clavier.
- **FR-007**: Une fois la page prête, l'état annoncé du bouton DOIT correspondre au menu affiché.
- **FR-008**: Le menu NE DOIT PAS s'ouvrir sans appui, et son comportement une fois la page prête NE DOIT PAS changer.
- **FR-009**: La correction NE DOIT PAS assouplir les règles de sécurité appliquées aux pages du site (SPEC 012).

**Historique d'une action**

- **FR-010**: Tant que le lien « Historique » est affiché, un clic simple DOIT ouvrir l'historique de l'action désignée par
  l'adresse de la page, que l'action soit chargée ou non.
- **FR-011**: La confirmation « Quitter sans enregistrer ? » DOIT rester demandée dès qu'une saisie non enregistrée existe
  (SPEC 006.2, FR-011).

**Contrôles**

- **FR-012**: Chaque défaut corrigé DOIT être couvert par un contrôle automatique qui ralentit volontairement le chargement et
  échoue si le défaut revient.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Avec des montants retardés de 1,5 s, 0 montant tapé est effacé sans geste de l'administrateur, sur mobile et
  desktop.
- **SC-002**: Avec une page retardée de 400 ms, 8 premiers appuis sur 8 ouvrent le menu, dans chaque langue (mesure avant
  correction : 0 sur 8).
- **SC-003**: Avec une action retardée de 1,5 s, 100 % des premiers clics sur « Historique » ouvrent l'historique.
- **SC-004**: L'accueil garde ses seuils au téléphone en 4G lente : contenu principal affiché en moins de 2,5 s, accessibilité
  d'au moins 95, moins de 1 Mo au premier chargement.
- **SC-005**: Le contrôle automatique d'accessibilité ne signale aucun défaut sur les trois écrans, pendant et après le
  chargement.

## Assumptions

- Les trois défauts, et la perte de saisie pendant l'enregistrement du barème, ont été reproduits le 2026-12-25 en ralentissant
  les réponses (mesures : research.md).
- « Page prête » : moment où les boutons de la page répondent.
- Les autres écrans du backoffice qui remplissent un formulaire après un chargement n'ont pas été vérifiés : hors périmètre.
- Les autres boutons du site (copier un numéro ou un lien, imprimer) sont hors périmètre ; le formulaire de contact fonctionne
  déjà pendant le chargement.
- Les parcours automatiques stabilisés par les SPEC 011.1 et 027 gardent leurs attentes ; les contrôles de FR-012 s'y ajoutent.
- Aucune donnée ni règle d'accès ne change. Aucun texte nouveau n'est prévu sur le site public.
