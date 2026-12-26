### SPEC 021.2 — Photo de la carte de membre

**Spec parente** SPEC 021 (US1, scénario 4) · **Branche** `021.2-photo-carte` · **Priorité** P2 · **Dépend de** 021, 003.1

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Ajouter ou modifier la photo | `BO-Mobile-Carte` avec `PhotoMembre` (appareil photo ou galerie) | clic sur la photo dans la fiche de `BO-PC-Cartes`, puis recadrage |

### User Scenarios & Testing

**US1 — Mettre la photo d’un membre sur sa carte (P2, trésorier)** *Test indépendant* : sur une carte sans photo, cliquer « Ajouter une photo », cadrer ; la carte et la liste affichent la photo.

1. **Étant donné** un membre sans photo, **alors** l’emplacement de la carte affiche « Ajouter une photo ».
2. **Quand** je clique sur une photo existante, **alors** le recadrage s’ouvre au format 4:5 avec la carte entière en aperçu.
3. **Quand** je retire la photo, **alors** la carte affiche les initiales ; je peux annuler pendant 8 secondes.

### Edge Cases

- Carte déjà imprimée : elle reste valable avec l’ancienne photo ; le code de vérification ne change pas.

### Requirements

- **FR-001** : Changer la photo NE DOIT PAS créer de nouvelle carte ni de nouveau code `[NEEDS CLARIFICATION: SPEC-021/US4.2 citait « changement de photo » comme motif de réémission]`.
- **FR-002** : La photo DOIT rester dans l’espace privé (SPEC-021/FR-010).
