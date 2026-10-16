### SPEC 006 — Actions

**Branche** `006-actions` · **Priorité** P1 · **Dépend de** 001, 003

#### User Scenarios & Testing

**US1 — Créer une action au téléphone (P1, éditeur)**
*Pourquoi* : c'est le contenu le plus souvent mis à jour, après chaque activité.
*Test indépendant* : créer « Journée d'orientation », photo, titre FR/AR, publier ; elle apparaît dans l'onglet 2025-2026 du site.

1. **Quand** je touche « Nouvelle action », **alors** un formulaire s'ouvre avec : photo, date, année scolaire, lieu, titre, description, mention courte, résultats chiffrés, en onglets FR / AR.
2. **Quand** j'enregistre sans titre FR, **alors** l'erreur « Le titre est obligatoire » s'affiche sur le champ.
3. **Quand** je publie, **alors** l'action apparaît sur le site dans son année scolaire, à sa place dans l'ordre.

**US2 — Ordonner et mettre en avant (P2)**
1. **Quand** je coche « Mettre en avant », **alors** l'action s'affiche en premier dans son année, en grand format.
2. **Quand** je réordonne les actions d'une année, **alors** le site suit l'ordre.

**US3 — Résultats chiffrés d'une action (P2)**
1. **Quand** j'ajoute un résultat (admis / total + libellé FR/AR), **alors** il s'affiche sur la carte de l'action.
2. **Étant donné** aucun résultat, **alors** la mention courte s'affiche à la place.

**US4 — Suivre les traductions (P1)**
1. **Étant donné** une action dont la description AR est vide, **alors** la liste affiche la pastille « AR incomplet » et l'onglet AR « 3 / 4 champs ».

**US5 — Dépublier ou supprimer (P2)**
1. **Quand** je dépublie, **alors** l'action disparaît du site et redevient brouillon.
2. **Quand** un administrateur supprime une action, **alors** une confirmation est demandée ; un éditeur ne peut que dépublier.

#### Edge Cases
- Année scolaire sans action publiée : son onglet n'apparaît pas sur le site.
- Années scolaires : générées automatiquement (année en cours et précédentes depuis 2024-2025) ; changement d'année au 1er septembre `[NEEDS CLARIFICATION: date de bascule — 1er septembre ou 1er octobre ?]`.
- Deux personnes modifient la même action : la seconde à enregistrer reçoit « Cette action a été modifiée par Salou à 18:40. Recharger ? » (verrou optimiste).

#### Requirements
- **FR-001** : Les éditeurs et administrateurs DOIVENT pouvoir créer, modifier, publier et dépublier une action ; seuls les administrateurs DOIVENT pouvoir la supprimer.
- **FR-002** : Une action DOIT avoir : photo (3:2), date, année scolaire, lieu FR/AR, titre FR/AR, description FR/AR, mention courte FR/AR, 0 à 4 résultats chiffrés, « mise en avant », ordre.
- **FR-003** : Pour publier, le titre FR, le titre AR, la photo et sa description FR DOIVENT être renseignés.
- **FR-004** : Le système DOIT suivre le cycle Enregistrer / Aperçu / Publier et afficher « Modifications non publiées » quand la version de travail diffère.
- **FR-005** : La liste DOIT être groupée par année scolaire (avec compteur), filtrable par statut, et afficher statut, complétude AR, auteur et date de dernière modification.
- **FR-006** : Le système DOIT détecter les modifications concurrentes (verrou optimiste).

**Key Entities**
- **Action** : champs ci-dessus, statut, versions, `version` (verrou), créée/modifiée par/le.
- **Résultat d'action** : admis, total, libellé FR/AR, ordre.

#### Success Criteria
- **SC-001** : Un éditeur publie une action complète (photo, FR, AR) au téléphone en moins de 5 minutes.
- **SC-002** : Aucune action publiée n'a de titre AR vide (contrainte vérifiée par test).
