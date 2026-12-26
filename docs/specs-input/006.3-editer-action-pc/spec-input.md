### SPEC 006.3 — Modifier une action avec aperçu en direct

**Spec parente** SPEC 006 (US1 à US4) · **Branche** `006.3-editer-action-pc` · **Priorité** P1 · **Dépend de** 006, 003.1, 011.3

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Éditeur d’une action (textes FR / AR, statut, photo, aperçu de la carte) | `BO-Mobile-Action` | `BO-PC-Action` |
| Fiche d’une action (à la une, ordre, historique, suppression) | `BO-Mobile-Actions` | panneau de `BO-PC-Actions` |

### User Scenarios & Testing

**US1 — Écrire une action et la voir comme sur le site (P1, éditeur)** *Test indépendant* : ouvrir une action, changer le titre ; la carte d’aperçu change pendant la saisie ; publier ; le site suit.

1. **Quand** je clique « Modifier » dans la fiche d’une action, **alors** l’éditeur s’ouvre sur cette action, avec ses textes, sa photo et son statut.
2. **Quand** je saisis un texte, **alors** l’aperçu montre la carte du site dans la langue en cours (FR ou AR).
3. **Quand** je choisis « Brouillon », **alors** le bouton devient « Enregistrer le brouillon » ; avec « Publié », il devient « Publier » ou « Publier les modifications ».
4. **Étant donné** un titre, une description ou une photo qui manque en français, **alors** la publication est bloquée et la raison s’affiche à côté du bouton.
5. **Quand** la version arabe est incomplète, **alors** un avertissement précise qu’elle ne sera pas publiée ; la version française peut l’être `[NEEDS CLARIFICATION: SPEC-006/FR-003 exige le titre arabe ; point ouvert n° 35]`.

**US2 — Ajouter une mention et des chiffres sur la carte (P2)**

1. **Quand** je saisis une mention courte, **alors** elle apparaît en bas de la carte.
2. **Quand** je saisis jusqu’à trois chiffres avec leur libellé FR et AR (ex. « 34 candidats »), **alors** ils apparaissent sur la carte.

**US3 — Mettre une action à la une (P2)**

1. **Quand** j’active « Mettre en avant », **alors** l’action passe en tête de son année, en grand format (SPEC 008.3).
2. **Étant donné** une autre action déjà à la une cette année-là, **alors** la fiche nomme celle qui sera remplacée ; elle redevient une carte normale.

### Edge Cases

- Nouvelle action fermée sans enregistrer : elle n’est pas créée.
- Action déplacée dans une autre année : elle quitte la une de l’ancienne année.

### Requirements

- **FR-001** : Il DOIT y avoir au plus une action à la une par année scolaire.
- **FR-002** : Une action DOIT pouvoir porter 0 à 3 chiffres (valeur, libellé FR, libellé AR) et une mention courte FR / AR.
- **FR-003** : L’aperçu DOIT utiliser le même composant que le site public.
- **FR-004** : « Publier » depuis la liste DOIT ouvrir l’éditeur si un élément français obligatoire manque.
