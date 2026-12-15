### SPEC 011.1 — Journal d'activité

**Spec parente** SPEC 011 (US2, FR-003) · **Branche** `011.1-journal-activite` · **Priorité** P2 · **Dépend de** 011

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Journal d'activité | `BO-Mobile-Journal` (depuis Plus) | `BO-PC-Journal` (menu Réglages) |

### User Scenarios & Testing

**US1 — Savoir qui a fait quoi (P2, administrateur)**<br>*Test indépendant* : changer le rôle d'un utilisateur, ouvrir le journal ; la ligne apparaît en tête avec l'ancienne et la nouvelle valeur.

1. **Quand** j'ouvre le journal, **alors** les activités sont listées de la plus récente à la plus ancienne : qui, quoi, détail, domaine, quand (dates relatives, SPEC-011/FR-004).
2. **Quand** je filtre par personne, domaine ou période, ou que je recherche un mot, **alors** la liste se met à jour.
3. **Quand** j'exporte, **alors** j'obtiens un fichier CSV des lignes filtrées, et l'export est lui-même inscrit au journal.

### Requirements

- **FR-001** : Le journal DOIT être réservé aux administrateurs.
- **FR-002** : Une modification DOIT montrer l'ancienne et la nouvelle valeur.
