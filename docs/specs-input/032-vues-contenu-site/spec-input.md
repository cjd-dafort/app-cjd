### SPEC 032 — Vues PC : Contenu du site

**Type** lot de vues du backoffice · **Branche** `032-vues-contenu-site` · **Priorité** P1 · **Dépend de** 011.2, 011.3, 006.3

Mettre les vues PC de ce domaine en conformité avec la maquette du 27 décembre 2026 (version `1798353991-c599`) et avec les specs de vues de la spec fonctionnelle v1.9. Le contenu, les scénarios et les exigences de chaque vue sont dans son propre `spec-input.md` ; ils font partie de cette spec et ne sont pas recopiés ici.

### Vues du lot, dans l'ordre de réalisation

| Vue | Nom | Priorité | Nature | Entrées | Planches PC |
|---|---|---|---|---|---|
| 004.2 | « Page d'accueil » | P1 | nouvelle spec | `docs/specs-input/004.2-editer-accueil/` | BO-PC-Page |
| 004.3 | « Recadrer la photo d'accueil » | P2 | nouvelle spec | `docs/specs-input/004.3-recadrer-accueil/` | BO-PC-Page-Recadrage |
| 005.1 | « Constat et résultats » | P1 | nouvelle spec | `docs/specs-input/005.1-editer-constat/` | BO-PC-Constat |
| 006.1 | « Actions » | P1 | mise à jour | `docs/specs-input/006.1-liste-actions-mobile/` | BO-PC-Actions |
| 006.2 | « Historique d'une action » | P2 | mise à jour | `docs/specs-input/006.2-historique-suppression-action/` | BO-PC-Action-Historique |
| 006.4 | « Recadrer la photo d'une action ou d'une actualité » | P2 | nouvelle spec | `docs/specs-input/006.4-recadrer-action/` | BO-PC-Action-Recadrage |
| 010.3 | « Actualités » | P2 | nouvelle spec | `docs/specs-input/010.3-liste-actualites/` | BO-PC-Actualites |

### Ce qui change sur les planches PC depuis le 26 décembre

Relevé d'après les textes des planches ; les changements purement visuels sont à lire dans la planche.

- **004.2** : Sous-titre avec la date de modification (« modifiée le … ») ; boutons de déplacement de la photo (gauche, haut, bas, droite).
- **004.3** : Boutons de déplacement de la photo (gauche, haut, bas, droite), en plus du glisser.
- **005.1** : Résultats à déplacer par une poignée : souris, doigt ou flèches haut et bas.
- **006.1** : Ordre par poignée (« Ordre mis à jour sur le site ») ; « Modifié par » ; pastille « Modifications non publiées ».
- **006.2** : Écran redessiné dans la coque PC (menu latéral, en-tête).
- **006.4** : Boutons de déplacement de la photo (gauche, haut, bas, droite).
- **010.3** : « Enregistrer sans publier » ; boutons de déplacement de la photo dans le recadrage.

### User Scenarios & Testing

**US1 — Retrouver chaque vue conforme à la maquette (P1)** *Test indépendant* : ouvrir chaque vue du lot en 1440 px et la comparer à sa planche.

1. **Quand** j'ouvre une vue du lot sur ordinateur, **alors** ses textes, ses actions et ses états sont ceux de sa planche PC et de son `spec-input.md`.
2. **Étant donné** les scénarios d'acceptation du `spec-input.md` de chaque vue, **alors** chacun est couvert par un test.
3. **Quand** j'ouvre la même vue au téléphone (390 px), **alors** rien n'a régressé par rapport à l'existant.

### Requirements

- **FR-001** : Chaque vue du lot DOIT respecter les exigences `FR-xxx` de son `spec-input.md`, citées sous la forme `SPEC-NNN.x/FR-xxx`.
- **FR-002** : Les listes suivent la SPEC 011.2, la saisie et les confirmations la SPEC 011.3, le recadrage la SPEC 003.1 ; ces règles NE DOIVENT PAS être redéfinies dans le lot.
- **FR-003** : Sur une règle métier, la spec parente fait foi ; sur l'écran, la maquette fait foi.

### Écarts entre téléphone et ordinateur (hors lot)

Le périmètre retenu est le PC : les planches mobiles n'ont pas changé. Les ajouts au téléphone demandés par la Doc sont listés ici sans être planifiés `[NEEDS CLARIFICATION: les livrer dans ce lot, ou dans une spec mobile à part une fois les écrans dessinés ?]`.

- **004.2** : Manquent au téléphone : « Enregistrer », « Annuler », la description de l'image, le compteur et l'aperçu en direct. À ajouter.
- **004.3** : Le téléphone annonce « Bannière d'accueil · 16:9 », l'ordinateur utilise 1,35:1 (1,4:1 pour l'aperçu téléphone). Retenu : 1,35:1. Au téléphone, l'aperçu ne montre pas la vraie page du site : à aligner sur l'ordinateur.
- **005.1** : Manquent au téléphone : « Enregistrer », « Monter » et « Descendre », le retrait d'une ligne, l'aperçu en direct. À ajouter.
- **006.1** : Au téléphone, « Mettre en avant », l'historique et la suppression sont dans l'éditeur. L'ordre et « Dépublier » n'y sont pas : à ajouter.
- **006.4** : Le téléphone annonce « Image d'une actualité · 3:2 », l'ordinateur utilise 12:7. Retenu : 12:7.
- **010.3** : Le téléphone n'a pas l'onglet « Programmées » ni le partage : à ajouter.

### Non dessiné

À dessiner ou à abandonner avant de coder.

- **004.2** : Contrôle du mot en or et des 220 caractères dans l'autre langue que celle affichée : l'API DOIT vérifier les deux avant de publier. Version arabe incomplète.
- **005.1** : Nombre d'admis supérieur au total.
- **006.2** : Au téléphone : confirmation avant de remplacer une version de travail non publiée ; message après la restauration.
- **010.3** : Date et heure d'une actualité programmée dans la liste.
