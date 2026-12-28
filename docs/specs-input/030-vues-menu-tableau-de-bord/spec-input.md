### SPEC 030 — Vues PC : Menu, tableau de bord et journal

**Type** lot de vues du backoffice · **Branche** `030-vues-menu-tableau-de-bord` · **Priorité** P1 · **Dépend de** 011.2 (journal)

Mettre les vues PC de ce domaine en conformité avec la maquette du 27 décembre 2026 (version `1798353991-c599`) et avec les specs de vues de la spec fonctionnelle v1.9. Le contenu, les scénarios et les exigences de chaque vue sont dans son propre `spec-input.md` ; ils font partie de cette spec et ne sont pas recopiés ici.

### Vues du lot, dans l'ordre de réalisation

| Vue | Nom | Priorité | Nature | Entrées | Planches PC |
|---|---|---|---|---|---|
| 011.5 | « Menu et navigation » | P1 | nouvelle spec | `docs/specs-input/011.5-menu-navigation/` | BoSidebar, BoSidebar-Reduit, BO-PC-Caisse-Reduit |
| 011.4 | « Tableau de bord » | P1 | nouvelle spec | `docs/specs-input/011.4-tableau-de-bord/` | BO-PC-Accueil |
| 011.1 | « Journal d'activité » | P2 | mise à jour | `docs/specs-input/011.1-journal-activite/` | BO-PC-Journal |

### Ce qui change sur les planches PC depuis le 26 décembre

Relevé d'après les textes des planches ; les changements purement visuels sont à lire dans la planche.

- **011.5** : « Voir le site » et « Se déconnecter » ajoutés en bas du menu, sur toutes les planches.
- **011.4** : Recherche globale « Rechercher une action, un membre… » avec résultats ; ligne « Publier 2 brouillons » (« Relire ») dans « À faire » ; « Nouvelle action ».
- **011.1** : Filtre de période revu ; « Précision (facultatif) » dans la confirmation commune.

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

- **011.4** : L'ordre et la liste « À faire » ne sont pas les mêmes. Retenu : ceux de l'ordinateur, à reprendre au téléphone.
- **011.1** : Période : 30 jours seulement au téléphone, trois choix sur ordinateur. Retenu : proposer les trois partout.

### Non dessiné

À dessiner ou à abandonner avant de coder.

- **011.4** : Rien à faire ; tableau de bord d'un éditeur et d'un trésorier.
