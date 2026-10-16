### SPEC 005 — Constat et résultats

**Branche** `005-constat-resultats` · **Priorité** P1 · **Dépend de** 001

#### User Scenarios & Testing

**US1 — Modifier les chiffres de départ (P1, administrateur)**
*Test indépendant* : passer « 14 % » à « 15 % », publier, le grand chiffre du site change.

1. **Quand** je modifie la valeur ou le libellé FR/AR d'un chiffre de départ et publie, **alors** le site affiche le nouveau chiffre en grand.
2. **Étant donné** 2 chiffres de départ, **quand** j'essaie d'en ajouter un troisième, **alors** le bouton est désactivé avec le message « 2 maximum ».

**US2 — Gérer les premiers résultats (P1)**
1. **Quand** j'ajoute un résultat « 11 admis sur 34 » avec libellés FR/AR, **alors** il apparaît sur le site avec une animation de comptage.
2. **Quand** je fais glisser un résultat (ou utilise les boutons Monter / Descendre au téléphone), **alors** l'ordre du site suit.
3. **Étant donné** un nombre d'admis supérieur au nombre de candidats, **quand** j'enregistre, **alors** l'erreur « Le nombre d'admis ne peut pas dépasser le total » s'affiche.

**US3 — Signaler un chiffre à confirmer (P1)**
1. **Quand** je coche « À confirmer » sur un résultat, **alors** le site l'affiche entre crochets (ex. `[57] / 73`), le backoffice le surligne en orange et le tableau de bord le compte.
2. **Quand** je publie avec un chiffre à confirmer, **alors** une confirmation m'avertit avant de publier.

#### Edge Cases
- Résultat sans libellé AR : la publication avertit ; sur le site AR, le résultat est masqué.
- Zéro résultat : la sous-section « Les premiers résultats » est masquée sur le site.
- Valeurs en pourcentage ou en nombre : champ « valeur » libre pour les chiffres de départ (ex. `0 %`), entiers pour les résultats.

#### Requirements
- **FR-001** : Seul un administrateur DOIT pouvoir modifier cette section.
- **FR-002** : La section DOIT comporter : un titre FR/AR, un texte d'explication FR/AR, 0 à 2 chiffres de départ (valeur, libellé FR/AR), 0 à 8 résultats (admis, total, libellé FR/AR, ordre, « à confirmer »).
- **FR-003** : Le système DOIT suivre le cycle Enregistrer / Aperçu / Publier.
- **FR-004** : Le système DOIT vérifier `0 ≤ admis ≤ total`.

**Key Entities**
- **Constat** (singleton) : titre, texte, statut, versions.
- **Chiffre de départ** : valeur, libellé FR/AR, ordre.
- **Résultat** : admis, total, libellé FR/AR, ordre, à confirmer.

#### Success Criteria
- **SC-001** : Les chiffres affichés sur le site correspondent à 100 % aux valeurs publiées (test E2E).
