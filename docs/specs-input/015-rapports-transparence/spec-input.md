### SPEC 015 — Rapports, subventions et transparence

**Branche** `015-rapports-transparence` · **Priorité** P2 (Finances) · **Dépend de** 013, 014, 008 (006 pour le rattachement à une action)

Module Finances : produire les bilans demandés par l'assemblée générale et par les bailleurs, suivre les subventions, et publier si le bureau le souhaite une synthèse chiffrée sur le site. La publication est **toujours volontaire** et **agrégée**.

#### User Scenarios & Testing

**US1 — Suivre une subvention ou un don d'un bailleur (P2, trésorier)**
*Test indépendant* : créer la subvention « Bailleur X » de 500 000 MRU, y rattacher une recette de 250 000 MRU et une dépense de 80 000 MRU ; l'écran affiche reçu 250 000, utilisé 80 000.

1. **Quand** je crée une subvention (bailleur, intitulé, montant accordé, période, référence de la convention, action concernée facultative), **alors** elle apparaît dans la liste avec reçu, utilisé et reste.
2. **Quand** je saisis ou ouvre une opération de la caisse (SPEC 013), **alors** je peux la rattacher à une subvention et/ou à une action (SPEC 006) ; une opération validée peut être rattachée après coup sans être modifiée sur ses autres champs.
3. **Étant donné** des dépenses rattachées qui dépassent le montant accordé, **alors** un avertissement « Dépassement de N MRU » s'affiche.
4. **Quand** je joins la convention (PDF), **alors** elle est stockée dans l'espace privé (SPEC 003) et lisible seulement par l'administrateur et le trésorier.

**US2 — Produire le bilan de l'exercice (P2, trésorier et administrateur)**
*Test indépendant* : sur un jeu d'opérations connu, le total des recettes, des dépenses et le solde final correspondent à ceux calculés à la main.

1. **Quand** j'ouvre « Rapports › Bilan d'exercice » et choisis un exercice, **alors** je vois : soldes d'ouverture et de clôture par compte, recettes et dépenses par catégorie, résultat de l'exercice (recettes − dépenses), nombre d'opérations.
2. **Étant donné** des dépenses « À valider » dans l'exercice, **alors** elles sont signalées et exclues des totaux.
3. **Quand** j'exporte, **alors** je télécharge un CSV, et je peux imprimer une version mise en page (CSS d'impression) pour l'assemblée générale ; l'export est inscrit au journal d'activité.

**US3 — Produire un rapport pour un bailleur (P2)**
1. **Quand** je choisis une subvention, **alors** je vois la liste des opérations rattachées avec leurs justificatifs, les totaux par catégorie et le solde de la subvention.
2. **Quand** j'exporte, **alors** je télécharge un CSV et une version imprimable avec la liste des justificatifs référencés.

**US4 — État des cotisations de l'exercice (P2)**
1. **Quand** j'ouvre « Rapports › Cotisations », **alors** je vois le nombre de membres à jour / partiels / en retard, le total encaissé et attendu, sans les noms si je choisis « Version publique ».

**US5 — Publier une synthèse sur le site (P2, administrateur)**
*Test indépendant* : publier le bilan, ouvrir `/fr` et `/ar`, voir la section « Transparence » ; la dépublier, elle disparaît.

1. **Quand** je prépare la synthèse publique d'un exercice, **alors** elle reprend des chiffres **agrégés** (total des recettes et des dépenses, répartition par grande catégorie en pourcentage, nombre de membres) et un texte d'explication FR / AR modifiable.
2. **Quand** je clique « Aperçu », **alors** j'ouvre la section avec la version de travail, signalée par un bandeau « Aperçu — non publié ».
3. **Quand** je clique « Publier », **alors** la section « Transparence » apparaît dans la minute sur le site, sur le cycle Enregistrer / Aperçu / Publier du §3.4.
4. **Étant donné** que le site n'a aucune synthèse publiée, **alors** la section n'apparaît pas et aucun lien n'y mène.
5. **Étant donné** qu'une synthèse est publiée, **quand** les opérations de l'exercice changent ensuite, **alors** la synthèse publiée **ne change pas** tant qu'on ne la republie pas.
6. **Étant donné** une synthèse sans texte AR, **alors** elle est masquée sur le site arabe (comme le reste du site, SPEC 008).

#### Edge Cases
- Subvention en plusieurs versements : plusieurs recettes rattachées, le « reçu » est leur somme.
- Une opération annulée (SPEC 013, US7) et sa contre-passation se neutralisent dans tous les rapports ; l'originale reste listée avec la mention « Annulée ».
- Exercice en cours : le bilan est provisoire et le dit (« Exercice non clôturé »). `[NEEDS CLARIFICATION: la clôture d'un exercice est-elle un acte explicite qui verrouille la saisie ? — hypothèse : non en V1, bilan toujours recalculable]`
- Un montant en MRU très élevé : affichage avec séparateur de milliers (« 1 250 000 MRU »), en chiffres occidentaux sur les deux langues `[NEEDS CLARIFICATION: chiffres arabes orientaux ou occidentaux sur /ar ? — hypothèse : occidentaux, comme dans le reste du site]`.
- Le texte d'explication ne doit jamais contenir de nom de donateur ou de membre : un avertissement rappelle la règle à l'enregistrement.

#### Requirements
- **FR-001** : L'accès aux rapports et aux subventions DOIT être réservé aux rôles Administrateur et Trésorier ; seul l'administrateur DOIT publier ou dépublier la synthèse publique. Un Éditeur reçoit 403.
- **FR-002** : Le système DOIT gérer des subventions (bailleur, intitulé, montant accordé, période, référence, convention privée, action facultative) et calculer reçu, utilisé et reste à partir des opérations validées rattachées.
- **FR-003** : Le rattachement d'une opération à une subvention ou à une action DOIT pouvoir être ajouté ou changé sans modifier le montant, la date, le compte ni le justificatif d'une opération validée (la règle d'immuabilité de la SPEC 013 reste respectée) et DOIT être tracé.
- **FR-004** : Le système DOIT fournir : le bilan d'exercice, le rapport par subvention, l'état des cotisations ; chacun exportable en CSV (UTF-8 avec BOM, séparateur `;`) et imprimable.
- **FR-005** : Les totaux des rapports DOIVENT être calculés uniquement à partir des opérations validées et non annulées.
- **FR-006** : La synthèse publique DOIT suivre le cycle version de travail / version publiée du §3.4 ; son contenu publié est une copie figée (chiffres agrégés + texte FR / AR), indépendante des opérations ultérieures.
- **FR-007** : La synthèse publique NE DOIT contenir aucune donnée nominative (membres, donateurs, bénéficiaires de dépenses) ni aucun justificatif ; elle NE DOIT PAS exposer de montant individuel d'une opération.
- **FR-008** : L'API publique DOIT exposer la synthèse publiée par `GET /api/public/transparence?lang=` (cache 60 s) ; elle renvoie 404 lorsqu'aucune synthèse n'est publiée.
- **FR-009** : Chaque création, modification et rattachement de subvention, chaque export et chaque publication ou dépublication DOIT être inscrit au journal d'activité.

**Key Entities**
- **Subvention** : bailleur, intitulé, montant accordé (entier MRU), début, fin, référence de convention, convention (fichier privé), action (facultative), statut (`EN_COURS`, `CLOTUREE`).
- **Rattachement d'opération** : opération, subvention (facultative), action (facultative), modifié par, le.
- **Synthèse publique** : exercice, chiffres agrégés figés, texte FR / AR, version de travail, version publiée, statut.

#### Success Criteria
- **SC-001** : Le bilan d'un exercice de 500 opérations se génère en moins de 3 s et ses totaux sont égaux à la somme des opérations validées (contrôle automatisé).
- **SC-002** : Un administrateur publie la synthèse publique au téléphone en moins de 3 minutes une fois le texte rédigé.
- **SC-003** : Aucune réponse de `/api/public/**` ni aucune page publique ne contient de nom de membre, de donateur ou de justificatif (test automatisé sur le HTML rendu et le JSON).
- **SC-004** : Sans synthèse publiée, le site ne contient ni section « Transparence » ni entrée dans le `sitemap.xml` (test automatisé).

#### Points ouverts
- `[NEEDS CLARIFICATION: format du rapport pour les bailleurs — CSV + impression suffisent-ils, ou faut-il un PDF généré par le serveur (nouvelle dépendance à justifier) ? — hypothèse : CSV et impression en V1]`
- `[NEEDS CLARIFICATION: les bailleurs imposent-ils un modèle de rapport financier propre ? — hypothèse : non, rapport générique]`
