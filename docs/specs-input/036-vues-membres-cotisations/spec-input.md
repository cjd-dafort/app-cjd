### SPEC 036 — Vues PC : Membres, cotisations et cartes

**Type** lot de vues du backoffice · **Branche** `036-vues-membres-cotisations` · **Priorité** P1 · **Dépend de** 011.2, 011.3

Mettre les vues PC de ce domaine en conformité avec la maquette du 27 décembre 2026 (version `1798353991-c599`) et avec les specs de vues de la spec fonctionnelle v1.9. Le contenu, les scénarios et les exigences de chaque vue sont dans son propre `spec-input.md` ; ils font partie de cette spec et ne sont pas recopiés ici.

### Vues du lot, dans l'ordre de réalisation

| Vue | Nom | Priorité | Nature | Entrées | Planches PC |
|---|---|---|---|---|---|
| 014.1 | « Registre des membres » | P1 | mise à jour | `docs/specs-input/014.1-registre-membres/` | BO-PC-Registre |
| 014.5 | « Cotisations » | P1 | nouvelle spec | `docs/specs-input/014.5-cotisations/` | BO-PC-Cotisations |
| 014.6 | « Encaisser une cotisation » | P1 | nouvelle spec | `docs/specs-input/014.6-encaisser/` | BO-PC-Encaissement |
| 014.2 | « Barème des cotisations » | P1 | mise à jour | `docs/specs-input/014.2-bareme/` | BO-PC-Bareme |
| 014.3 | « Relancer les retards » | P2 | mise à jour | `docs/specs-input/014.3-relance-whatsapp/` | BO-PC-Relance |
| 021.3 | « Cartes de membre » | P1 | nouvelle spec | `docs/specs-input/021.3-liste-cartes/` | BO-PC-Cartes |

### Ce qui change sur les planches PC depuis le 26 décembre

Relevé d'après les textes des planches ; les changements purement visuels sont à lire dans la planche.

- **014.1** : Recherche élargie : « Nom, téléphone ou n° CJD », avec ou sans espaces.
- **014.5** : « Précision (facultatif) » dans la confirmation commune ; pas d’autre texte changé.
- **014.6** : « Après paiement » : état obtenu (« À jour jusqu’en … », « Partiel · reste … », « En retard · reste … »).
- **014.2** : Menu : « Voir le site » et « Se déconnecter » ajoutés (lot 030) ; aucun autre texte changé.
- **014.3** : Menu : « Voir le site » et « Se déconnecter » ajoutés (lot 030) ; aucun autre texte changé.
- **021.3** : Recto et verso de la carte bilingues (attestation, vérification, contact) ; montant dû affiché pour une carte bloquée.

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

- **014.1** : Aucune : la recherche porte sur le nom, le numéro et le téléphone aux deux tailles, avec ou sans espaces.
- **014.6** : Le quatrième compte s'appelle « Banque » sur ordinateur et « Compte bancaire » au téléphone. Retenu : « Compte bancaire », comme dans la caisse.
- **014.2** : Le nombre de cotisants, l'attendu et l'effet manquent au téléphone : à ajouter.
- **021.3** : Le filtre « Bloquées » manque au téléphone : à ajouter.

### Non dessiné

À dessiner ou à abandonner avant de coder.

- **014.1** : Doublon de numéro de téléphone (annoncé par un texte dans la fiche du téléphone).
- **014.6** : Membre exempté.
- **014.2** : Changement de périodicité en cours d'exercice (point ouvert n° 21).
- **014.3** : Membre sans téléphone.
- **021.3** : Sélection contenant des cartes bloquées ou révoquées pour une planche : elles DOIVENT être ignorées.
