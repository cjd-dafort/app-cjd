### SPEC 014.3 — Relance WhatsApp

**Spec parente** SPEC 014 (FR-006) · **Branche** `014.3-relance-whatsapp` · **Priorité** P2 · **Dépend de** 014.1

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Relance d'un membre (message FR / AR) | `BO-Mobile-Relance` | `BO-PC-Relance` (liste des retards + message) |

### User Scenarios & Testing

**US1 — Relancer sans recopier (P2, trésorier)**

1. **Quand** je touche « Relancer » sur un membre en retard, **alors** un message prérempli (nom, mois dus, montant, moyens de paiement) s'affiche dans sa langue préférée, modifiable.
2. **Quand** je touche « Ouvrir WhatsApp », **alors** WhatsApp s'ouvre avec ce message ; je l'envoie moi-même. La relance est notée (date) sur la fiche et dans le journal.
3. **Sur ordinateur**, **quand** je sélectionne plusieurs membres en retard, **alors** les messages s'ouvrent l'un après l'autre (« Passer au suivant »).

### Requirements

- **FR-001** : Aucun message NE DOIT partir sans action de l'utilisateur dans WhatsApp.
