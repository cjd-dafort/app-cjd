# Feature Specification: Mon compte (enfant de la SPEC 001)

**Feature Branch**: `001.2-mon-compte`

**Created**: 2026-12-19

**Status**: Draft

**Input**: User description: "SPEC 001.2" — `docs/specs-input/001.2-mon-compte/spec-input.md` (SPEC 001.2 — Mon
compte, enfant de la 001 US4, priorité P2, dépend de 001)

**Spec parente** : SPEC 001 — Authentification et utilisateurs (`specs/001-auth-utilisateurs/`), User Story 4. La
SPEC 001 a livré la connexion, les sessions et le mot de passe ; la présente spec en fait un écran « Mon compte »
à part entière, accessible à tout membre du bureau connecté, quel que soit son rôle.

## Maquettes de référence *(mandatory for UI features)*

Une planche mobile (390 px) ET une planche desktop (1440 px) par écran ; même priorité, acceptées ensemble ; aucun
défilement horizontal de 360 à 1920 px.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Mon compte (identité, mot de passe, sessions) | `BO-Mobile-Compte` (depuis Plus) | `BO-PC-Compte` (menu Réglages) |

## Clarifications

### Session 2026-12-19

- Q: Faut-il saisir l'ancien mot de passe pour en changer ? → A: (hypothèse, tranchée par la SPEC 001 US2 : le lien
  « Mot de passe oublié » mène directement au formulaire de changement sans ancien mot de passe) non ; la session
  ouverte fait foi.
- Q: Le changement de mot de passe ferme-t-il aussi la session courante ? → A: non, seules les autres sont fermées
  (SPEC 001 US4).
- Q: Que fait la fermeture de la session courante depuis la liste ? → A: (hypothèse) équivalent à « Se déconnecter » ;
  l'écran ne propose pas de bouton de fermeture sur la session courante, seulement « Se déconnecter ».
- Q: Longueur maximale du nom affiché ? → A: (hypothèse) 100 caractères après suppression des espaces de bord ; au-delà,
  refus avec message clair.
- Q: Le nom modifié est-il visible aux autres administrateurs ? → A: oui, il s'agit du nom du compte (liste des
  utilisateurs, journal d'activité) ; les entrées passées du journal gardent le nom d'origine consigné à l'époque.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Gérer mon mot de passe et mes sessions (Priority: P2)

Un membre du bureau connecté ouvre « Mon compte » pour consulter son identité, définir ou changer son mot de passe,
repérer les appareils connectés à son compte et en fermer, puis se déconnecter.

**Why this priority**: la connexion par lien suffit au quotidien ; cet écran apporte le contrôle de sa propre
sécurité (mot de passe, appareils perdus ou partagés) sans dépendre d'un administrateur.

**Independent Test**: définir un mot de passe, voir les sessions ouvertes, en fermer une, puis se déconnecter.

**Acceptance Scenarios**:

1. **Given** un membre connecté, **When** il ouvre « Mon compte », **Then** il voit son nom, son e-mail, son rôle
   (en lecture seule) et la liste de ses sessions ouvertes, la session courante étant marquée.
2. **Given** l'écran « Mon compte », **When** il définit ou change son mot de passe avec au moins 10 caractères,
   **Then** le mot de passe est enregistré et toutes ses autres sessions sont fermées (la session courante reste
   ouverte) ; avec moins de 10 caractères, **Then** le changement est refusé avec un message clair.
3. **Given** plusieurs sessions ouvertes, **When** il ferme l'une d'elles ou touche « Fermer les autres »,
   **Then** l'appareil concerné est déconnecté à sa prochaine requête.
4. **Given** l'écran « Mon compte », **When** il touche « Se déconnecter », **Then** sa session est détruite et il
   revient à l'écran de connexion.
5. **Given** l'écran « Mon compte », **When** il modifie son nom affiché et enregistre, **Then** le nouveau nom
   apparaît partout où son compte est affiché.

### Edge Cases

- Changer d'adresse e-mail : impossible soi-même ; un autre administrateur le fait (SPEC 001, FR-006).
- Le rôle n'est pas modifiable ici.
- La session courante n'a pas de bouton « Fermer » : seule l'action « Se déconnecter » la termine.
- Une session déjà expirée ou déjà fermée par ailleurs : la fermer de nouveau ne provoque pas d'erreur visible et la
  liste est rafraîchie.
- Tenter de fermer la session d'un autre compte : refusé, sans révéler qu'elle existe.
- Un compte sans mot de passe (connexion par lien uniquement) peut en définir un ; il garde la connexion par lien.
- Nom affiché vide, composé d'espaces ou de plus de 100 caractères : refusé.
- Utilisateur non connecté ou session expirée : l'accès à l'écran et à ses actions est refusé (retour à la
  connexion).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: L'écran DOIT lister les sessions actives du compte connecté (appareil, navigateur, dernière activité)
  et marquer la session courante.
- **FR-002**: Le nom affiché DOIT être modifiable par l'utilisateur ; l'e-mail et le rôle NE DOIVENT PAS l'être.
- **FR-003**: L'écran DOIT afficher l'e-mail et le rôle de l'utilisateur en lecture seule.
- **FR-004**: L'utilisateur DOIT pouvoir définir ou changer son mot de passe ; le mot de passe DOIT faire de 10 à 128
  caractères (borne haute alignée sur la SPEC 001), et toutes les autres sessions du compte DOIVENT être fermées à l'enregistrement.
- **FR-005**: L'utilisateur DOIT pouvoir fermer une session précise, ou toutes les autres d'un coup ; l'appareil
  concerné DOIT être déconnecté au plus tard à sa prochaine requête.
- **FR-006**: L'utilisateur DOIT pouvoir se déconnecter ; sa session DOIT être détruite et il DOIT revenir à
  l'écran de connexion.
- **FR-007**: Un utilisateur NE DOIT voir et ne pouvoir agir que sur son propre compte et ses propres sessions,
  quel que soit son rôle (administrateur, éditeur, trésorier).
- **FR-008**: Le changement de mot de passe, la fermeture de sessions et la modification du nom DOIVENT être
  inscrits au journal d'activité (SPEC 001, FR-010), sans jamais y consigner le mot de passe.
- **FR-009**: L'écran DOIT être accessible depuis l'écran Plus (mobile) et le menu Réglages (desktop), disponible
  en français et en arabe (y compris lecture de droite à gauche), conforme aux maquettes mobile et desktop.
- **FR-010**: Toute action de l'écran DOIT être refusée à un visiteur non connecté.

### Key Entities *(include if feature involves data)*

- **Compte utilisateur** : membre du bureau ; nom affiché (modifiable par lui-même), e-mail et rôle (non modifiables
  ici), mot de passe optionnel.
- **Session** : connexion ouverte d'un appareil ; appareil et navigateur, dernière activité, indicateur « session
  courante » ; révocable par son propriétaire.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un membre définit son mot de passe en moins d'une minute depuis l'ouverture de « Mon compte », sur
  mobile comme sur desktop.
- **SC-002**: 100 % des sessions fermées par leur propriétaire sont refusées à la requête suivante de l'appareil
  concerné.
- **SC-003**: Après un changement de mot de passe, 100 % des autres sessions du compte sont fermées et la session
  courante reste active.
- **SC-004**: 100 % des actions de l'écran refusent une requête sans session valide, et aucun utilisateur ne peut
  voir ou fermer les sessions d'un autre compte (tests automatisés).
- **SC-005**: L'écran ne provoque aucun défilement horizontal de 360 à 1920 px et respecte l'accessibilité
  (score ≥ 95) en mobile et en desktop.

## Assumptions

- Les comptes, la connexion par lien, le mot de passe et les sessions existent déjà (SPEC 001) ; cette spec les
  expose dans un écran et **étend** l'existant sans le dupliquer.
- Tous les rôles (administrateur, éditeur, trésorier) ont accès à « Mon compte ».
- « Appareil » et « navigateur » sont déduits des informations envoyées par le navigateur à la connexion ; si
  elles manquent, un libellé générique est affiché (rien d'inventé).
- La modification de l'adresse e-mail et du rôle relève de la SPEC 001.3 (administrateur).
- Le changement de mot de passe ne demande pas l'ancien mot de passe : la session ouverte fait foi.
- Un compte qui a un mot de passe conserve la connexion par lien.


## Hypothèses d'implémentation (SPEC 001.2)

- Le backoffice existant n'a ni Transloco ni dictionnaire arabe : l'écran « Mon compte » est en français (FR-009 et T002 appliqués ainsi) ; les textes sans maquette restent `[À CONFIRMER]`.
- Accès via l'avatar du menu latéral et la carte de l'écran Plus (pas d'entrée dans le groupe Réglages de `navigation.ts`).
- Ville de la session courante : `[À CONFIRMER]`, non fournie par l'API.
