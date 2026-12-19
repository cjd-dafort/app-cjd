# Feature Specification: Mot de passe oublié (enfant de la SPEC 001)

**Feature Branch**: `001.1-mot-de-passe-oublie`

**Created**: 2026-12-19

**Status**: Draft

**Input**: User description: "SPEC 001.1" — `docs/specs-input/001.1-mot-de-passe-oublie/spec-input.md` (SPEC 001.1 —
Mot de passe oublié, enfant de la 001 US2 scénario 4, priorité P1, dépend de 001)

**Spec parente** : SPEC 001 — Authentification et utilisateurs (`specs/001-auth-utilisateurs/`), User Story 2
(connexion), scénario 4. La SPEC 001 a livré la connexion par lien à usage unique et le mot de passe facultatif ; la
présente spec ajoute le parcours autonome « Mot de passe oublié ? » sur l'écran de connexion.

## Maquettes de référence *(mandatory for UI features)*

Une planche mobile (390 px) ET une planche desktop (1440 px) par écran ; même priorité, acceptées ensemble ; aucun
défilement horizontal de 360 à 1920 px.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Mot de passe oublié (3 étapes : demande, lien envoyé, nouveau mot de passe) | `BO-Mobile-MotDePasse` | `BO-PC-MotDePasse` |

## Clarifications

### Session 2026-12-19

- Q: Le lien de réinitialisation est-il distinct du lien de connexion de la SPEC 001, et plusieurs demandes à la suite ? → A: (hypothèse, SPEC 001 tranche) même mécanisme : à usage unique, seul le dernier lien demandé est valable, jeton stocké haché.
- Q: Un compte sans mot de passe défini peut-il utiliser le parcours ? → A: (hypothèse) oui ; le parcours définit alors le mot de passe pour la première fois.
- Q: Un administrateur est-il prévenu (e-mail ou journal) d'une réinitialisation ? → A: (hypothèse) inscription au journal d'activité uniquement (FR-003) ; pas d'e-mail de notification supplémentaire dans cette spec.
- Q: Que se passe-t-il si l'utilisateur ouvre le lien mais quitte l'écran « Nouveau mot de passe » sans enregistrer ? → A: (hypothèse) il reste connecté (le lien l'a connecté) et son mot de passe est inchangé ; le lien est consommé.
- Q: L'indicateur de solidité bloque-t-il l'enregistrement ? → A: (hypothèse) non, seul le minimum de 10 caractères bloque (déjà en Assumptions).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Retrouver l'accès sans aide (Priority: P1)

Un membre du bureau qui ne se souvient plus de son mot de passe demande un lien depuis l'écran de connexion, l'ouvre
depuis sa boîte e-mail, choisit un nouveau mot de passe et arrive sur le tableau de bord, sans solliciter un
administrateur.

**Why this priority**: sans ce parcours, un mot de passe oublié bloque le membre jusqu'à l'intervention d'un
administrateur ; c'est la seule voie de récupération autonome.

**Independent Test**: depuis « Mot de passe oublié ? », demander un lien, l'ouvrir, choisir un nouveau mot de passe,
arriver sur le tableau de bord.

**Acceptance Scenarios**:

1. **Given** l'écran de connexion, **When** je saisis mon e-mail et touche « Recevoir le lien », **Then** l'écran
   « Vérifiez votre boîte e-mail » s'affiche, que l'adresse ait un compte ou non.
2. **Given** un lien reçu, **When** je l'ouvre dans les 15 minutes, **Then** je suis connecté et j'arrive sur
   « Nouveau mot de passe ».
3. **Given** l'écran « Nouveau mot de passe », **When** j'enregistre un mot de passe d'au moins 10 caractères, confirmé
   à l'identique, **Then** mes autres sessions sont fermées et j'arrive sur le tableau de bord.

---

### Edge Cases

- Plus de 3 demandes en 15 minutes pour la même adresse : même écran « lien envoyé », aucun e-mail de plus
  (SPEC 001, FR-004).
- Lien expiré ou déjà utilisé : message « Ce lien n'est plus valable » et bouton « Recevoir un nouveau lien ».
- Les deux champs diffèrent : message sous le second champ, rien n'est enregistré.
- Mot de passe de moins de 10 caractères : refusé avec un message, rien n'est enregistré.
- Adresse saisie avec majuscules ou espaces : normalisée avant comparaison (comme en SPEC 001).
- Compte désactivé ou invitation non acceptée : même écran « lien envoyé », mais aucun lien n'est émis.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: L'écran DOIT afficher le même message de confirmation, qu'un compte existe ou non (SPEC 001, FR-003).
- **FR-002**: Le nouveau mot de passe DOIT faire au moins 10 caractères ; un indicateur de solidité DOIT
  l'accompagner.
- **FR-003**: L'enregistrement DOIT fermer toutes les autres sessions et être inscrit au journal d'activité
  (SPEC 001, FR-010) sous l'action `PASSWORD_CHANGED` (le FR-010 parent ne la liste pas ; confirmé par l'utilisateur), avec le libellé « Réinitialisation du mot de passe » lorsque la session vient d'un lien de réinitialisation.
- **FR-004**: Le lien reçu DOIT être à usage unique et valable 15 minutes ; un lien expiré ou déjà utilisé DOIT
  mener à un message « Ce lien n'est plus valable » et à la possibilité d'en demander un nouveau.
- **FR-005**: Les demandes DOIVENT respecter la limite de SPEC 001 (3 demandes de lien par 15 minutes et par adresse),
  sans que l'écran ne révèle le dépassement pour une adresse (202 neutre). **Exception acceptée** : la limite par IP de la SPEC 001 renvoie un 429 visible ; elle ne dépend pas de l'existence d'un compte.
- **FR-006**: L'écran DOIT être disponible en français et en arabe (écriture de droite à gauche), sur mobile et sur
  desktop, avec les mêmes fonctions.
- **FR-007**: Le message d'erreur sur des champs différents DOIT apparaître sous le second champ et DOIT
  empêcher tout enregistrement.

### Key Entities

- **Lien de réinitialisation**: jeton à usage unique lié à un compte, avec une échéance de 15 minutes ; invalide une
  fois utilisé ou remplacé par un lien plus récent.
- **Compte**: membre du bureau existant (SPEC 001) dont le mot de passe est défini ou remplacé.
- **Session**: connexion ouverte d'un compte ; toutes les autres sessions sont fermées à l'enregistrement.
- **Entrée du journal d'activité**: trace de la réinitialisation du mot de passe (qui, quand).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un membre retrouve l'accès à son compte, de la demande au tableau de bord, en moins de 3 minutes sans
  aide extérieure.
- **SC-002**: L'écran de confirmation est identique pour 100 % des adresses saisies, avec ou sans compte (aucune
  différence observable dans le contenu).
- **SC-003**: 100 % des liens expirés ou déjà utilisés sont refusés avec le message prévu.
- **SC-004**: Après un enregistrement, 100 % des autres sessions du compte sont fermées.
- **SC-005**: Le parcours complet est utilisable sans défilement horizontal de 360 à 1920 px, en français et en
  arabe.

## Assumptions

- Le lien de réinitialisation réutilise le mécanisme de lien à usage unique de la SPEC 001 (même durée, mêmes
  limites) ; la présente spec n'en change pas les règles.
- Ouvrir le lien connecte l'utilisateur (comportement de la SPEC 001, sur l'appareil qui l'ouvre) ; il n'est donc pas
  demandé d'ancien mot de passe.
- Le compte concerné peut ne pas avoir de mot de passe auparavant (le mot de passe est facultatif en SPEC 001) ;
  le parcours le définit alors pour la première fois.
- Les règles de solidité se limitent à la longueur minimale de 10 caractères ; l'indicateur de solidité est
  informatif et ne bloque pas au-delà de ce minimum.
- Un compte désactivé ou une invitation non acceptée ne reçoit pas de lien, sans que l'écran le révèle.
- Le texte exact de l'e-mail et des messages est repris de la maquette ; toute donnée absente s'affiche en repère
  `[À CONFIRMER]`.
- Hors périmètre : changement de mot de passe depuis un compte connecté (SPEC 001, US4), écran de consultation du
  journal d'activité.
