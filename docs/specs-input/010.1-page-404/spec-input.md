### SPEC 010.1 — Page introuvable (404)

**Spec parente** SPEC 010 (Edge Cases : actualité dépubliée) · **Branche** `010.1-page-404` · **Priorité** P2 · **Dépend de** 010

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Page 404 | `Site-404` | `Site-404-Desktop` |

### User Scenarios & Testing

**US1 — Ne pas laisser le visiteur sans issue (P2)**

1. **Quand** j'ouvre une actualité dépubliée ou un lien incomplet, **alors** je vois « Cette page n'existe plus » (FR, avec une ligne en AR) et deux boutons : « Voir les actualités » et « Page d'accueil ».

### Requirements

- **FR-001** : La page DOIT répondre avec le code HTTP 404 (point ouvert n° 13) et suivre la langue de l'URL demandée.
