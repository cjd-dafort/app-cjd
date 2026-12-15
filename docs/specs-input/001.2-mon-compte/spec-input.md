### SPEC 001.2 — Mon compte

**Spec parente** SPEC 001 (US4) · **Branche** `001.2-mon-compte` · **Priorité** P2 · **Dépend de** 001

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Mon compte (identité, mot de passe, sessions) | `BO-Mobile-Compte` (depuis Plus) | `BO-PC-Compte` (menu Réglages) |

### User Scenarios & Testing

**US1 — Gérer mon mot de passe et mes sessions (P2)**<br>*Test indépendant* : définir un mot de passe, voir les sessions ouvertes, en fermer une, se déconnecter.

1. **Quand** j'ouvre « Mon compte », **alors** je vois mon nom, mon e-mail, mon rôle (lecture seule) et mes sessions ouvertes.
2. **Quand** je définis ou change mon mot de passe, **alors** il fait au moins 10 caractères et mes autres sessions sont fermées.
3. **Quand** je ferme une session ou « Fermer les autres », **alors** l'appareil concerné est déconnecté à sa prochaine requête.
4. **Quand** je touche « Se déconnecter », **alors** je reviens à la connexion.

### Edge Cases

- Changer d'adresse e-mail : impossible soi-même ; un autre administrateur le fait (SPEC-001/FR-006).
- Le rôle n'est pas modifiable ici.

### Requirements

- **FR-001** : L'écran DOIT lister les sessions actives (appareil, navigateur, dernière activité) et marquer la session courante.
- **FR-002** : Le nom affiché DOIT être modifiable par l'utilisateur ; l'e-mail et le rôle NE DOIVENT PAS l'être.
