### SPEC 013.2 — Visionneuse de justificatif

**Spec parente** SPEC 013 (FR-005, FR-012) · **Branche** `013.2-justificatif` · **Priorité** P1 · **Dépend de** 013, 003

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Justificatif en plein écran | `BO-Mobile-Justificatif` | `BO-PC-Justificatif` (avec l'opération liée) |

### User Scenarios & Testing

**US1 — Lire un reçu avant de valider (P1)**

1. **Quand** je touche la vignette d'un justificatif (validation, détail d'opération, subvention), **alors** il s'ouvre en plein écran, sur fond sombre.
2. **Quand** je zoome, pivote ou télécharge, **alors** l'image ou le PDF suit ; « Fermer » me ramène à l'écran d'origine.

### Requirements

- **FR-001** : Le justificatif NE DOIT être servi qu'à un trésorier ou un administrateur (SPEC-013/FR-012).
- **FR-002** : Plusieurs justificatifs d'une même opération DOIVENT être parcourables (« 1 sur N »).
