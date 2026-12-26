### SPEC 014.4 — Encaisser et relancer depuis la fiche

**Spec parente** SPEC 014 (US2, US3) · **Branche** `014.4-encaisser-relancer-fiche` · **Priorité** P1 · **Dépend de** 014, 014.1, 014.3, 011.2

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Encaisser dans la fiche | `BO-Mobile-Encaissement` (ouvert depuis `BO-Mobile-Membre`) | fiche de `BO-PC-Cotisations` et de `BO-PC-Registre` |
| Relancer dans la fiche | `BO-Mobile-Relance` | fiche de `BO-PC-Cotisations` et de `BO-PC-Registre` |
| Formulaires complets | `BO-Mobile-Encaissement`, `BO-Mobile-Relance` | `BO-PC-Encaissement`, `BO-PC-Relance` |

### User Scenarios & Testing

**US1 — Encaisser le bon membre en deux clics (P1, trésorier)** *Pourquoi* : changer d’écran ferait courir le risque d’encaisser un autre membre. *Test indépendant* : ouvrir la fiche d’un membre en retard, encaisser ; son statut passe « À jour » et les totaux de l’écran changent.

1. **Quand** je clique « Encaisser » dans une fiche, **alors** les mois dus de ce membre sont déjà cochés, avec le total et le compte à choisir.
2. **Quand** j’ajoute un mois à venir, **alors** il compte comme une avance.
3. **Quand** je confirme, **alors** la recette est créée, la ligne et les totaux sont à jour, et je peux annuler pendant 8 secondes.
4. **Quand** le montant est partiel ou la date différente, **alors** un lien mène au formulaire complet.

**US2 — Enchaîner une sélection (P2)**

1. **Quand** je coche plusieurs membres et choisis « Encaisser » ou « Relancer », **alors** ils se présentent un par un (« Membre 1 sur 3 ») ; « Passer » saute un membre.
2. **Étant donné** des membres à jour dans la sélection, **alors** ils sont ignorés.

**US3 — Relancer dans la bonne langue (P2)**

1. **Quand** je clique « Relancer », **alors** le message est prêt en FR ou en AR, modifiable ; WhatsApp s’ouvre et c’est moi qui l’envoie.

### Requirements

- **FR-001** : L’encaissement depuis une fiche DOIT porter sur le membre affiché, sans nouvelle sélection.
- **FR-002** : Chaque encaissement d’une sélection DOIT être une opération distincte, avec son reçu.
- **FR-003** : Annuler un encaissement DOIT rouvrir les mois et créer la contre-opération en caisse.

### Success Criteria

- **SC-001** : Le trésorier encaisse trois membres en retard en moins d’une minute.
