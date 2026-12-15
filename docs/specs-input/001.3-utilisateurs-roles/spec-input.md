### SPEC 001.3 — Utilisateurs et rôles

**Spec parente** SPEC 001 (US3, FR-005 à FR-008) · **Branche** `001.3-utilisateurs-roles` · **Priorité** P1 · **Dépend de** 001

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Utilisateurs et rôles (onglets Comptes, Rôles et permissions) | `BO-Mobile-Utilisateurs` | `BO-PC-Utilisateurs` |

### User Scenarios & Testing

**US1 — Inviter et gérer les comptes (P1, administrateur)**<br>*Test indépendant* : inviter un éditeur, changer son rôle, le désactiver puis le réactiver ; essayer de retirer le dernier administrateur.

1. **Quand** j'ouvre « Utilisateurs et rôles », **alors** je vois chaque compte : nom, e-mail, rôle, statut (Actif, Invitation envoyée, Désactivé), méthode de connexion, dernière activité ; je peux filtrer par rôle ou par invitation.
2. **Quand** j'invite un membre (nom, e-mail, rôle), **alors** il reçoit un lien valable 7 jours ; il n'y a pas d'inscription libre.
3. **Quand** je touche « Gérer » sur un compte, **alors** je peux changer son rôle, renvoyer l'invitation, fermer toutes ses sessions, le désactiver ou le réactiver.
4. **Étant donné** le seul administrateur actif, **alors** son rôle ne peut pas changer et son compte ne peut pas être désactivé ; un message explique pourquoi.
5. **Quand** j'ouvre l'onglet « Rôles et permissions », **alors** je vois la matrice des trois rôles par fonction.

### Requirements

- **FR-001** : L'écran DOIT être une page à part entière, accessible depuis le menu Réglages (PC) et l'écran Plus (mobile) ; les Paramètres du site n'affichent plus qu'un lien vers elle.
- **FR-002** : Les rôles DOIVENT rester fixes en V1 (Administrateur, Éditeur, Trésorier) : on choisit le rôle d'une personne, pas ses permissions une à une `[NEEDS CLARIFICATION: des rôles personnalisables sont-ils voulus plus tard ?]`.
