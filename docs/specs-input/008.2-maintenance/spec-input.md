### SPEC 008.2 — Page « Site en maintenance »

**Spec parente** SPEC 008 (Edge Cases : API indisponible) · **Branche** `008.2-maintenance` · **Priorité** P2 · **Dépend de** 008, 012

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Site en maintenance (FR + AR sur la même page) | `Site-Maintenance` | `Site-Maintenance-Desktop` |

### User Scenarios & Testing

**US1 — Garder un contact quand le site est indisponible (P2)**

1. **Étant donné** l'API indisponible et aucune page en cache, **quand** un visiteur ouvre le site, **alors** il voit « Le site revient dans quelques minutes » en FR et en AR, avec le bouton WhatsApp du club.

### Requirements

- **FR-001** : La page DOIT être statique (servie par le reverse proxy, sans API) et répondre `503` avec `Retry-After`.
