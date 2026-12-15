### SPEC 008.1 — Pages secondaires du site en arabe

**Spec parente** SPEC 008 · **Branche** `008.1-pages-secondaires-ar` · **Priorité** P1 · **Dépend de** 008, 010, 015, 021

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Section Actualités (AR) | `Site-Actualites-AR` | `Site-Actualites-Desktop-AR` |
| Page d'une actualité (AR) | `Site-Article-AR` | `Site-Article-Desktop-AR` |
| Section Transparence (AR) | `Site-Transparence-AR` | `Site-Transparence-Desktop-AR` |
| Vérification d'une carte (AR) | `Site-Verification-AR` | `Site-Verification-Desktop-AR` |

### User Scenarios & Testing

**US1 — Lire tout le site en arabe (P1)**<br>*Test indépendant* : depuis chaque page française, toucher « عربي » ; la même page s'ouvre en arabe, de droite à gauche.

1. **Quand** je touche « عربي » sur une page secondaire, **alors** j'arrive sur la même page en arabe, et non sur l'accueil.
2. **Quand** je touche « FR » sur une page arabe, **alors** je reviens à la même page en français.
3. **Étant donné** la page de vérification en arabe, **alors** le statut s'affiche d'abord en arabe, puis en français.

### Edge Cases

- Contenu sans traduction AR : élément masqué (point ouvert n° 6).
- Montants : chiffres occidentaux et devise « أوقية » ; noms propres non traduits.

### Requirements

- **FR-001** : Chaque page publique DOIT exister en FR et en AR, avec un sélecteur de langue qui garde la page courante.
- **FR-002** : Les textes arabes des maquettes DOIVENT être relus par un arabophone avant la mise en ligne `[NEEDS CLARIFICATION: qui relit ?]`.
