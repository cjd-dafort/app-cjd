### SPEC 037 — Vues PC : Rapports, subventions et transparence

**Type** lot de vues du backoffice · **Branche** `037-vues-rapports` · **Priorité** P2 · **Dépend de** 011.2, 011.3

Mettre les vues PC de ce domaine en conformité avec la maquette du 27 décembre 2026 (version `1798353991-c599`) et avec les specs de vues de la spec fonctionnelle v1.9. Le contenu, les scénarios et les exigences de chaque vue sont dans son propre `spec-input.md` ; ils font partie de cette spec et ne sont pas recopiés ici.

### Vues du lot, dans l'ordre de réalisation

| Vue | Nom | Priorité | Nature | Entrées | Planches PC |
|---|---|---|---|---|---|
| 015.4 | « Rapports : synthèse » | P2 | nouvelle spec | `docs/specs-input/015.4-rapports-synthese/` | BO-PC-Rapports |
| 015.5 | « Nouvelle subvention » | P1 | nouvelle spec | `docs/specs-input/015.5-nouvelle-subvention/` | BO-PC-Subvention-Form |
| 015.1 | « Fiche d'une subvention » | P1 | mise à jour | `docs/specs-input/015.1-subvention/` | BO-PC-Subvention |
| 015.2 | « Publier la transparence » | P2 | mise à jour | `docs/specs-input/015.2-publier-transparence/` | BO-PC-Transparence |

### Ce qui change sur les planches PC depuis le 26 décembre

Relevé d'après les textes des planches ; les changements purement visuels sont à lire dans la planche.

- **015.4** : Commentaire du graphique complété ; « Précision (facultatif) » dans la confirmation commune.
- **015.5** : Menu : « Voir le site » et « Se déconnecter » ajoutés (lot 030) ; aucun autre texte changé.
- **015.1** : Écran redessiné dans la coque PC ; sélection des opérations à rattacher (point ouvert n° 30).
- **015.2** : Menu : « Voir le site » et « Se déconnecter » ajoutés (lot 030) ; aucun autre texte changé.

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

- **015.5** : « Nom du bailleur » n'est pas dessiné au téléphone : à ajouter.
- **015.2** : La phrase de résultat n'est modifiable que sur ordinateur. Retenu : modifiable partout.

### Non dessiné

À dessiner ou à abandonner avant de coder.

- **015.4** : Chiffres modifiés depuis la publication ; dépenses encore à valider ; exercice sans opération.
- **015.1** : Au téléphone : liste pour choisir les opérations à rattacher ; avertissement de dépassement, annoncé par un texte. Aux deux tailles : rattacher une recette, détacher une dépense.
- **015.2** : Phrase de résultat en arabe : à ajouter, car le bilan est publié dans les deux langues. Exercice en cours : la maquette l'interdit.
