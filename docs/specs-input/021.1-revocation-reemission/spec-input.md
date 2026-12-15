### SPEC 021.1 — Révoquer ou réémettre une carte

**Spec parente** SPEC 021 (US4, FR-008) · **Branche** `021.1-revocation-reemission` · **Priorité** P1 · **Dépend de** 021

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Révoquer (motif obligatoire) | feuille dans `BO-Mobile-Carte` | dialogue dans `BO-PC-Cartes` |
| Réémettre | feuille dans `BO-Mobile-Carte` | dialogue dans `BO-PC-Cartes` |

### User Scenarios & Testing

**US1 — Réagir à une carte perdue (P1)**

1. **Quand** je touche « Révoquer », **alors** je choisis un motif (perdue ou volée, membre exclu ou démissionnaire, erreur) ; au prochain scan, la page affiche « Carte révoquée ».
2. **Quand** je touche « Réémettre », **alors** une nouvelle carte est créée avec un nouveau code ; l'ancienne affiche « Carte remplacée » ; le numéro de membre ne change pas.

### Requirements

- **FR-001** : La révocation DOIT être réservée aux administrateurs ; la réémission aux trésoriers et administrateurs (SPEC-021/FR-008).
