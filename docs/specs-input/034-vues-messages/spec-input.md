### SPEC 034 — Vues PC : Messages

**Type** lot de vues du backoffice · **Branche** `034-vues-messages` · **Priorité** P1 · **Dépend de** 011.2, 011.3

Mettre les vues PC de ce domaine en conformité avec la maquette du 27 décembre 2026 (version `1798353991-c599`) et avec les specs de vues de la spec fonctionnelle v1.9. Le contenu, les scénarios et les exigences de chaque vue sont dans son propre `spec-input.md` ; ils font partie de cette spec et ne sont pas recopiés ici.

### Vues du lot, dans l'ordre de réalisation

| Vue | Nom | Priorité | Nature | Entrées | Planches PC |
|---|---|---|---|---|---|
| 009.1 | « Messages » | P1 | nouvelle spec | `docs/specs-input/009.1-liste-messages/` | BO-PC-Messages |
| 009.2 | « Détail d'un message » | P1 | nouvelle spec | `docs/specs-input/009.2-detail-message/` | BO-PC-Messages |

### Ce qui change sur les planches PC depuis le 26 décembre

Relevé d'après les textes des planches ; les changements purement visuels sont à lire dans la planche.

- **009.1** : Sous-titre : « … · copie envoyée à {e-mail du club} ».
- **009.2** : « Précision (facultatif) » dans la confirmation commune ; pas d’autre texte changé.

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

- **009.1** : Le téléphone n'a pas l'onglet « À traiter » : à ajouter. Export : CSV au téléphone, Excel et PDF sur ordinateur. Retenu : Excel et PDF.
- **009.2** : « Appeler » n'existe qu'au téléphone, « Répondre par e-mail » que sur ordinateur. Retenu : montrer les moyens qui correspondent au contact laissé. Au téléphone, « Enregistrer la note » manque : à ajouter.

### Non dessiné

À dessiner ou à abandonner avant de coder.

- **009.1** : Passage de « Non lu » à « À traiter » à l'ouverture d'un message. Retenu : oui, le nombre du menu baisse. Liste vide avant le premier message. Le profil *Institution publique* du formulaire (SPEC 009) manque dans le filtre : à ajouter.
