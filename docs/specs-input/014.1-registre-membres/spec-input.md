### SPEC 014.1 — Registre des membres et fiche

**Spec parente** SPEC 014 (US1, FR-001, FR-005) · **Branche** `014.1-registre-membres` · **Priorité** P1 · **Dépend de** 014

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Registre (liste, recherche, filtres) | `BO-Mobile-Registre` (depuis Plus) | `BO-PC-Registre` (liste + fiche à droite) |
| Fiche d'un membre | `BO-Mobile-Membre` | panneau de `BO-PC-Registre` |

### User Scenarios & Testing

**US1 — Tenir le registre (P1, trésorier)**<br>*Test indépendant* : ajouter un membre, le retrouver par son téléphone, l'encaisser depuis sa fiche.

1. **Quand** j'ouvre le registre, **alors** je vois les membres actifs (anciens à part), avec numéro CJD, catégorie et statut de cotisation ; je peux rechercher par nom, téléphone ou numéro.
2. **Quand** j'ajoute ou modifie une fiche (nom, téléphone, e-mail, langue préférée, adhésion, catégorie, statut, exemption), **alors** elle est enregistrée et inscrite au journal.
3. **Depuis** la fiche, **quand** je touche « Encaisser » ou « Relancer », **alors** j'ouvre l'encaissement ou la relance pour ce membre.

### Edge Cases

- Même téléphone qu'un membre existant : avertissement « Doublon possible » (SPEC 014, Edge Cases).

### Requirements

- **FR-001** : L'export du registre DOIT être réservé aux administrateurs.
