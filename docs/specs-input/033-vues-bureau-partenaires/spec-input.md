### SPEC 033 — Vues PC : Bureau et partenaires

**Type** lot de vues du backoffice · **Branche** `033-vues-bureau-partenaires` · **Priorité** P1 · **Dépend de** 011.2, 011.3

Mettre les vues PC de ce domaine en conformité avec la maquette du 27 décembre 2026 (version `1798353991-c599`) et avec les specs de vues de la spec fonctionnelle v1.9. Le contenu, les scénarios et les exigences de chaque vue sont dans son propre `spec-input.md` ; ils font partie de cette spec et ne sont pas recopiés ici.

### Vues du lot, dans l'ordre de réalisation

| Vue | Nom | Priorité | Nature | Entrées | Planches PC |
|---|---|---|---|---|---|
| 007.3 | « Bureau » | P1 | nouvelle spec | `docs/specs-input/007.3-liste-bureau/` | BO-PC-Bureau |
| 007.1 | « Membre du bureau » | P1 | mise à jour | `docs/specs-input/007.1-membre-bureau/` | BO-PC-Bureau-Membre |
| 007.2 | « Partenaires » | P1 | mise à jour | `docs/specs-input/007.2-partenaire/` | BO-PC-Bureau-Partenaire |
| 007.4 | « Anciens membres » | P2 | nouvelle spec | `docs/specs-input/007.4-anciens-membres/` | BO-PC-Anciens |
| 007.5 | « Recadrer un portrait » | P2 | nouvelle spec | `docs/specs-input/007.5-recadrer-portrait/` | BO-PC-Recadrage |
| 007.6 | « Textes Devenir partenaire » | P2 | nouvelle spec | `docs/specs-input/007.6-textes-devenir-partenaire/` | BO-PC-Bureau |

### Ce qui change sur les planches PC depuis le 26 décembre

Relevé d'après les textes des planches ; les changements purement visuels sont à lire dans la planche.

- **007.3** : Colonnes et fiche enrichies : années au bureau, fiche membre liée.
- **007.1** : Champs « Années au bureau » et « Fiche membre liée (facultatif) », liste tirée du registre.
- **007.2** : Même planche que le bureau : à relire en entier avec la section « Contenu de la vue ».
- **007.4** : « Années au bureau » saisies et affichées.
- **007.5** : Même planche que le bureau : à relire en entier avec la section « Contenu de la vue ».
- **007.6** : Même planche que le bureau : à relire en entier avec la section « Contenu de la vue ».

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

- **007.1** : « Fiche membre liée » est une liste du registre sur ordinateur, un champ de texte au téléphone. Retenu : la liste.
- **007.2** : « Visible sur le site » et la note de subvention existent aux deux tailles. Formats du logo : SVG ou PNG au téléphone ; JPG, PNG ou WebP sur ordinateur. Retenu : accepter les quatre.
- **007.4** : Les années se lisent aux deux tailles ; elles se saisissent seulement sur ordinateur. À ajouter au téléphone.
- **007.5** : Le téléphone n'a pas de mode portrait (seulement « Page d'accueil » et « Actualité ») : à dessiner.

### Non dessiné

À dessiner ou à abandonner avant de coder.

- Aucun.
