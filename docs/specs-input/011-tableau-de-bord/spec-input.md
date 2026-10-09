### SPEC 011 — Tableau de bord et journal d'activité

**Branche** `011-tableau-de-bord` · **Priorité** P2 · **Dépend de** 001 à 010

#### User Scenarios & Testing

**US1 — Voir ce qui demande mon attention (P1 de la spec)**
*Test indépendant* : avec 3 messages nouveaux et 1 traduction manquante, le tableau de bord affiche « 4 choses demandent votre attention ».

1. **Quand** j'ouvre le backoffice, **alors** la liste « À faire » montre, chacun avec un lien direct :
   - les nouveaux messages ;
   - les contenus publiés avec traduction AR incomplète ;
   - les brouillons et modifications non publiées ;
   - les paramètres manquants (repères provisoires) ;
   - les chiffres « à confirmer » ;
   - pour l'administrateur : les dépenses à valider (SPEC 013) ;
   - pour le trésorier : les dépenses rejetées à corriger et les cotisations en retard (SPEC 014).
2. **Étant donné** que je suis Éditeur, **alors** je ne vois pas les éléments réservés à l'administrateur (paramètres) ni ceux de la finance.
   **Étant donné** que je suis Trésorier, **alors** je ne vois que les éléments de finance (SPEC 013 à 015).
3. **Étant donné** rien à faire, **alors** le message « Tout est à jour » s'affiche.

**US2 — Suivre l'activité de l'équipe (P2)**
1. **Quand** j'ouvre le tableau de bord, **alors** je vois les 10 dernières activités : « Dialla a publié « Soutien aux candidats au baccalauréat » · il y a 2 h ».

**US3 — Raccourcis (P2)**
1. **Quand** je touche « Nouvelle action » ou « Actualité », **alors** le formulaire de création s'ouvre.

#### Requirements
- **FR-001** : Le tableau de bord DOIT calculer la liste « À faire » à partir de l'état réel des données, filtrée selon le rôle.
- **FR-002** : Le tableau de bord PC DOIT afficher en plus : actions de l'année en cours (statut, langues, date de modification) et messages récents.
- **FR-003** : Le journal DOIT conserver toutes les activités 24 mois et être consultable par l'administrateur. Les activités financières (opérations, validations, exports) ne sont pas purgées à 24 mois `[NEEDS CLARIFICATION: durée de conservation des écritures financières — hypothèse : 10 ans, à confirmer par le bureau]`.
- **FR-004** : Les dates relatives DOIVENT être en français : « il y a 2 h », « hier à 18:40 », « lundi », puis date complète au-delà de 7 jours.

#### Success Criteria
- **SC-001** : Le tableau de bord se charge en moins de 1 s sur mobile (une seule requête API agrégée).
