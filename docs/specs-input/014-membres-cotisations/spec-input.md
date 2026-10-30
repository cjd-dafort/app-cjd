### SPEC 014 — Membres et cotisations

**Branche** `014-membres-cotisations` · **Priorité** P1 (Finances) · **Dépend de** 001, 013

Module Finances : le trésorier tient le registre des membres du club et suit le paiement de leur cotisation. Les membres **ne se connectent pas** (pas d'espace membre ; les cartes de membre sont traitées à part, en SPEC 021) : ce registre est un outil interne du bureau.

#### User Scenarios & Testing

**US1 — Tenir le registre des membres (P1, trésorier)**
*Test indépendant* : ajouter « Aminetou » avec son téléphone ; elle apparaît dans la liste des membres actifs.

1. **Quand** j'ajoute un membre (nom, téléphone, e-mail facultatif, date d'adhésion), **alors** il apparaît dans la liste avec le statut « Actif ».
2. **Étant donné** un téléphone ou un e-mail déjà utilisé par un autre membre, **quand** j'enregistre, **alors** un avertissement de doublon propose d'ouvrir la fiche existante.
3. **Quand** je recherche par nom ou par téléphone, **alors** la liste est filtrée sans recharger la page.
4. **Quand** je marque un membre « Ancien », **alors** il sort des cotisations à venir et reste dans l'historique.
5. **Étant donné** un membre qui a des paiements, **quand** je tente de le supprimer, **alors** c'est refusé (on le passe en « Ancien »).

**US2 — Fixer le barème de cotisation (P1, administrateur)**
1. **Quand** je définis, pour un exercice, le montant de la cotisation en MRU `[À CONFIRMER]`, **alors** il s'applique à tous les membres actifs de l'exercice.
2. **Étant donné** qu'aucun montant n'est défini pour l'exercice, **alors** l'écran Cotisations affiche le repère `[MONTANT DE LA COTISATION À CONFIRMER]` et aucun statut « en retard » n'est calculé.
3. **Étant donné** une cotisation différente pour un membre (réduction, exonération), **quand** je la saisis avec un motif, **alors** elle remplace le barème pour ce membre.

**US3 — Enregistrer le paiement d'une cotisation (P1, trésorier)**
*Test indépendant* : enregistrer un paiement complet pour un membre ; son statut passe à « À jour » et le solde du compte choisi augmente.

1. **Quand** j'enregistre un paiement (membre, exercice, montant, date, compte de trésorerie), **alors** une recette de catégorie « cotisation » est créée dans la caisse (SPEC 013) et rattachée au membre.
2. **Étant donné** un paiement inférieur au montant dû, **alors** le statut du membre est « Partiel » et le reste à payer est affiché.
3. **Étant donné** un paiement supérieur au montant dû, **alors** un avertissement propose de le lier à l'exercice suivant (paiement d'avance).
4. **Quand** j'annule un paiement, **alors** la contre-passation de la caisse est créée (SPEC 013, US7) et le statut du membre est recalculé.

**US4 — Suivre qui est à jour et relancer (P1, trésorier)**
*Test indépendant* : avec 10 membres actifs dont 3 sans paiement, l'écran affiche « 7 à jour · 3 en retard ».

1. **Quand** j'ouvre l'écran Cotisations, **alors** je vois pour l'exercice courant : le nombre de membres à jour, partiels et en retard, le total encaissé et le total attendu, et la liste filtrable.
2. **Quand** je touche « Relancer » à côté d'un membre en retard, **alors** WhatsApp s'ouvre vers son numéro avec un message prérempli (en français), sans envoi automatique.
3. **Quand** j'exporte, **alors** je télécharge un CSV (membre, statut, montant dû, payé, reste), et l'export est inscrit au journal d'activité.

**US5 — Consulter l'historique d'un membre (P2)**
1. **Quand** j'ouvre la fiche d'un membre, **alors** je vois ses paiements par exercice, avec leur lien vers l'opération de caisse.

#### Edge Cases
- Un membre qui rejoint en cours d'exercice : cotisation due en totalité `[NEEDS CLARIFICATION: ou au prorata ? — hypothèse : en totalité]`.
- Numéro de téléphone saisi avec espaces, tirets ou indicatif : normalisé (8 chiffres, comme la SPEC 002) ; pour un numéro étranger, saisie libre avec indicatif.
- Nom avec accents ou écriture arabe : accepté, recherche insensible à la casse et aux accents.
- Un membre ajouté, puis retiré par erreur : suppression possible tant qu'il n'a aucun paiement.
- Changement de barème après des paiements : les paiements déjà enregistrés ne changent pas, seul le reste à payer est recalculé.

#### Requirements
- **FR-001** : Le système DOIT gérer un registre de membres : nom, téléphone, e-mail (facultatif), date d'adhésion, statut (`ACTIF`, `ANCIEN`), notes internes (facultatif).
- **FR-002** : L'accès au registre et aux cotisations DOIT être réservé aux rôles Administrateur et Trésorier ; seul l'administrateur DOIT fixer le barème. Un Éditeur reçoit 403.
- **FR-003** : Le système DOIT gérer une cotisation par membre et par exercice, avec un montant par défaut (barème) et une exception motivée possible.
- **FR-004** : Tout paiement de cotisation DOIT créer une recette dans la caisse de la SPEC 013 ; il NE DOIT PAS exister de paiement de cotisation sans opération de caisse.
- **FR-005** : Le système DOIT calculer le statut de chaque membre pour chaque exercice : « À jour » (payé ≥ dû), « Partiel » (0 < payé < dû), « En retard » (payé = 0 après la date limite du barème) `[NEEDS CLARIFICATION: date limite de paiement de la cotisation — hypothèse : 30 jours après le début de l'exercice]`.
- **FR-006** : La relance DOIT passer par un lien WhatsApp prérempli ; le système NE DOIT PAS envoyer de message automatiquement.
- **FR-007** : Les données des membres sont des données personnelles : elles DOIVENT être limitées au strict nécessaire, ne jamais apparaître sur le site public ni dans les journaux applicatifs, et être exportables ou supprimables sur demande d'un membre `[NEEDS CLARIFICATION: durée de conservation d'un ancien membre — hypothèse : 3 ans après son départ]`.
- **FR-008** : Chaque ajout, modification, paiement, annulation et export DOIT être inscrit au journal d'activité.

**Key Entities**
- **Membre** : nom, téléphone, e-mail (facultatif), date d'adhésion, statut, notes, créé par, le.
- **Barème de cotisation** : exercice, montant (entier MRU), date limite.
- **Cotisation** : membre, exercice, montant dû (barème ou exception), motif d'exception.
- **Paiement de cotisation** : cotisation, opération de caisse (SPEC 013), montant, date.

#### Success Criteria
- **SC-001** : Un trésorier enregistre un paiement de cotisation au téléphone en moins de 1 minute.
- **SC-002** : Le total « encaissé » de l'écran Cotisations est égal à la somme des recettes de catégorie « cotisation » de l'exercice dans la caisse (contrôle automatisé).
- **SC-003** : 100 % des routes `/api/admin/membres/**` et `/api/admin/cotisations/**` refusent un Éditeur (403) ; aucune donnée de membre n'est présente dans `/api/public/**` (test automatisé).
- **SC-004** : Le registre de 200 membres se charge et se filtre en moins de 1 s sur mobile.

#### Points ouverts
- `[NEEDS CLARIFICATION: le club a-t-il plusieurs catégories de membres (étudiant, actif, bienfaiteur) avec des cotisations différentes ? — hypothèse : une seule cotisation par exercice, exceptions au cas par cas]`
